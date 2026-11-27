/** The HTTP application: a small JSON API plus the static web build. */
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Evidence } from '../shared/complaint.ts';
import { UUID_PATTERN, matchesImageSignature, validateComplaintInput } from '../shared/validation.ts';
import {
  ClientGone,
  HttpError,
  SECURITY_HEADERS,
  createRateLimiter,
  readJson,
  refuseBody,
  sendJson,
} from './http.ts';
import { sanitizeImage } from './media.ts';
import { StorageFullError, TICKET_PATTERN } from './repository.ts';
import type { Repository } from './repository.ts';
import { serveStatic } from './static.ts';

export interface AppOptions {
  repository: Repository;
  staticDir: string;
  /** Complaint submissions allowed per client address per minute. */
  submitLimit: number;
  /** Other API requests allowed per client address per minute. The health check is not counted. */
  readLimit?: number;
  /** Only for local development, where Expo serves the app from another port. */
  corsOrigin?: string;
  log?: (line: string) => void;
}

const MAX_BODY_BYTES = 2_200_000;
/**
 * A high ceiling that protects memory. A low one would let a few hundred idle connections lock
 * everyone out; limiting them per person needs a proxy in front.
 */
const MAX_CONNECTIONS = 1024;
const HEADERS_TIMEOUT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 30_000;
/** How often Node looks for requests that have run out of time. Its default is 30 seconds. */
const TIMEOUT_CHECK_MS = 5000;

/** Paths only, without ticket numbers and never long: transcripts, places and IDs stay out. */
const loggable = (pathname: string) =>
  pathname.replace(/BN-\d{8}-[0-9A-Z]{6}/gi, ':ticket').slice(0, 120);

/**
 * There are no accounts. Each browser holds a random ID that only lets it read
 * back its own complaints. This separates reviewers; it is not authentication.
 */
function reporterId(req: IncomingMessage): string {
  const value = req.headers['x-reporter-id'];
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new HttpError(400, 'missing_reporter', 'The X-Reporter-Id header must be a UUID.');
  }
  return value.toLowerCase();
}

/** Refuses a photo that is not what it claims to be, and stores only the cleaned picture. */
function checkedEvidence(evidence: Evidence | null): Evidence | null {
  if (!evidence) return null;
  const refuse = (reason: string) =>
    new HttpError(422, 'invalid_complaint', 'Some details need correcting.', { evidence: reason });
  const bytes = Buffer.from(evidence.base64, 'base64');
  if (!matchesImageSignature(bytes, evidence.mimeType)) {
    throw refuse('The file is not the image type it claims to be.');
  }
  const cleaned = sanitizeImage(bytes, evidence.mimeType);
  if (!cleaned) throw refuse('The photo file is damaged or incomplete.');
  return { mimeType: evidence.mimeType, base64: cleaned.toString('base64') };
}

export function createApp(options: AppOptions) {
  const { repository, log = () => {} } = options;
  const submissions = createRateLimiter(options.submitLimit, 60_000);
  const reads = createRateLimiter(options.readLimit ?? 600, 60_000);

  function limit(limiter: typeof reads, req: IncomingMessage, res: ServerResponse, what: string) {
    const wait = limiter.check(req.socket.remoteAddress ?? 'unknown');
    if (wait > 0) {
      res.setHeader('Retry-After', String(wait));
      throw new HttpError(429, 'rate_limited', `Too many ${what}. Try again in ${wait} seconds.`);
    }
  }

  async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
    const { pathname } = url;

    if (pathname === '/api/health' && req.method === 'GET') {
      const { database, writable } = repository.health();
      const healthy = database && writable;
      return sendJson(res, healthy ? 200 : 503, { status: healthy ? 'ok' : 'degraded', database, writable });
    }

    const submitting = pathname === '/api/complaints' && req.method === 'POST';
    // Counted before anything else is read, so malformed requests are limited too.
    if (submitting) limit(submissions, req, res, 'submissions');
    else limit(reads, req, res, 'requests');

    if (submitting) {
      const reporter = reporterId(req);
      const result = validateComplaintInput(await readJson(req, MAX_BODY_BYTES));
      if (!result.ok) {
        throw new HttpError(422, 'invalid_complaint', 'Some details need correcting.', result.errors);
      }
      const saved = repository.create(reporter, {
        ...result.value,
        evidence: checkedEvidence(result.value.evidence),
      });
      if (saved.outcome === 'conflict') {
        throw new HttpError(
          409,
          'already_submitted',
          `This report was already saved as ${saved.ticketId}.`,
          { ticketId: saved.ticketId },
        );
      }
      return sendJson(res, saved.outcome === 'created' ? 201 : 200, saved.complaint);
    }

    if (pathname === '/api/complaints' && req.method === 'GET') {
      const limit = Math.trunc(Number(url.searchParams.get('limit') ?? 20));
      const cursor = url.searchParams.get('cursor');
      if (!(limit >= 1 && limit <= 50) || (cursor !== null && !/^\d{1,15}$/.test(cursor))) {
        throw new HttpError(400, 'invalid_query', 'Use limit 1-50 and a cursor from a previous page.');
      }
      const page = repository.list(reporterId(req), limit, cursor === null ? null : Number(cursor));
      return sendJson(res, 200, page);
    }

    const match = pathname.match(/^\/api\/complaints\/([^/]+)(\/evidence)?$/);
    if (match && req.method === 'GET') {
      const reporter = reporterId(req);
      const [, ticketId = '', wantsEvidence] = match;
      if (TICKET_PATTERN.test(ticketId)) {
        if (wantsEvidence) {
          const photo = repository.evidence(reporter, ticketId);
          if (photo) {
            res.writeHead(200, {
              'Content-Type': photo.mimeType,
              'Content-Length': photo.bytes.byteLength,
              'Cache-Control': 'no-store',
            });
            return res.end(photo.bytes);
          }
        } else {
          const complaint = repository.get(reporter, ticketId);
          if (complaint) return sendJson(res, 200, complaint);
        }
      }
      throw new HttpError(404, 'not_found', 'No such complaint on this device.');
    }

    throw new HttpError(404, 'not_found', 'Unknown API route.');
  }

  const server = createServer({ connectionsCheckingInterval: TIMEOUT_CHECK_MS }, async (req, res) => {
    const started = Date.now();
    let pathname = '/';
    res.on('finish', () => {
      // Paths only: transcripts, locations and reporter IDs are never logged.
      if (pathname !== '/api/health') {
        log(`${req.method} ${loggable(pathname)} ${res.statusCode} ${Date.now() - started}ms`);
      }
    });
    try {
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
      const target = req.url ?? '/';
      if (target.startsWith('//') || !URL.canParse(target, 'http://localhost')) {
        throw new HttpError(400, 'bad_request', 'The request address is not valid.');
      }
      const url = new URL(target, 'http://localhost');
      pathname = url.pathname;

      if (options.corsOrigin && req.headers.origin === options.corsOrigin) {
        res.setHeader('Access-Control-Allow-Origin', options.corsOrigin);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Reporter-Id');
        res.setHeader('Vary', 'Origin');
        if (req.method === 'OPTIONS') return void res.writeHead(204).end();
      }

      if (pathname === '/api' || pathname.startsWith('/api/')) {
        await api(req, res, url);
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStatic(options.staticDir, pathname, req, res);
      } else {
        throw new HttpError(405, 'method_not_allowed', 'Method not allowed.');
      }
    } catch (error) {
      if (res.headersSent || error instanceof ClientGone) return void res.destroy();
      if (error instanceof StorageFullError) {
        log(`storage full: a report was refused`);
        return sendJson(res, 507, {
          error: { code: 'storage_full', message: 'The server has no room for new reports.' },
        });
      }
      if (error instanceof HttpError) {
        const body = { error: { code: error.code, message: error.message, details: error.details } };
        // An unread body would otherwise be read to the end before the connection could be reused.
        if (req.complete) sendJson(res, error.status, body);
        else refuseBody(req, res, error.status, body);
      } else {
        log(`error ${loggable(pathname)}: ${error instanceof Error ? error.message : 'unknown'}`);
        sendJson(res, 500, {
          error: { code: 'internal', message: 'The server could not complete the request.' },
        });
      }
    }
  });
  server.maxConnections = MAX_CONNECTIONS;
  server.headersTimeout = HEADERS_TIMEOUT_MS;
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  return server;
}
