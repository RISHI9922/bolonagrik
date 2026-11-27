/** Small HTTP helpers: JSON bodies, security headers and rate limiting. */
import type { IncomingMessage, ServerResponse } from 'node:http';

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), geolocation=(self), camera=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export class HttpError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

/** The client went away before sending its whole request. There is nobody to answer. */
export class ClientGone extends Error {}

/** After refusing a body, this much more is discarded so the reply can still be read. */
const DISCARD_LIMIT_BYTES = 8_000_000;
const DISCARD_LIMIT_MS = 2000;

/**
 * Answers a request whose body will not be used, then closes the connection. The reply is sent
 * at once; a bounded amount of the remaining body is discarded before hanging up.
 */
export function refuseBody(req: IncomingMessage, res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    Connection: 'close',
  });
  res.write(payload);
  let discarded = 0;
  const finish = () => {
    clearTimeout(timer);
    res.end();
    if (!req.complete) req.destroy();
  };
  const timer = setTimeout(finish, DISCARD_LIMIT_MS);
  req.on('data', (chunk: Buffer) => {
    discarded += chunk.length;
    if (discarded > DISCARD_LIMIT_BYTES) finish();
  });
  req.once('end', finish);
  req.once('close', () => clearTimeout(timer));
  req.resume();
}

function readBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const tooLarge = () => new HttpError(413, 'too_large', 'The request is too large.');
    if (Number(req.headers['content-length']) > maxBytes) return reject(tooLarge());
    const chunks: Buffer[] = [];
    let size = 0;
    const stop = () => req.off('data', take).off('end', done).off('error', gone).off('close', gone);
    const take = (chunk: Buffer) => {
      size += chunk.length;
      if (size <= maxBytes) return void chunks.push(chunk);
      stop();
      req.pause();
      reject(tooLarge());
    };
    const done = () => {
      stop();
      resolve(Buffer.concat(chunks));
    };
    const gone = () => {
      stop();
      reject(new ClientGone());
    };
    req.on('data', take).on('end', done).on('error', gone).on('close', gone);
  });
}

export async function readJson(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  const mediaType = req.headers['content-type']?.split(';')[0]!.trim().toLowerCase();
  if (mediaType !== 'application/json') {
    throw new HttpError(415, 'unsupported_media_type', 'Send application/json.');
  }
  const body = await readBody(req, maxBytes);
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_json', 'The request body is not valid JSON.');
  }
}

const MAX_WINDOWS = 10_000;

/** Fixed-window limiter. In memory, so it resets on restart and is per instance. */
export function createRateLimiter(limit: number, windowMs: number, now = Date.now) {
  const windows = new Map<string, { count: number; resetAt: number }>();

  /** Frees room without forgetting who is currently blocked, unless everyone is. */
  function evict(time: number) {
    const target = MAX_WINDOWS * 0.9;
    for (const [key, entry] of windows) if (entry.resetAt <= time) windows.delete(key);
    for (const [key, entry] of windows) {
      if (windows.size <= target) return;
      if (entry.count <= limit) windows.delete(key);
    }
    for (const key of windows.keys()) {
      if (windows.size <= target) return;
      windows.delete(key);
    }
  }

  return {
    /** Returns 0 when allowed, otherwise the seconds to wait. */
    check(key: string): number {
      const time = now();
      let entry = windows.get(key);
      if (!entry || entry.resetAt <= time) {
        if (windows.size >= MAX_WINDOWS) evict(time);
        entry = { count: 0, resetAt: time + windowMs };
        windows.set(key, entry);
      }
      entry.count += 1;
      return entry.count <= limit ? 0 : Math.ceil((entry.resetAt - time) / 1000);
    },
  };
}
