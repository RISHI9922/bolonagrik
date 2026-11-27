/**
 * One regression test per confirmed defect. IDs refer to the 27 November 2026 audit.
 * These do not make the app authenticated or authorised: a reporter ID is still a bearer secret.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { Server } from 'node:http';
import { connect, createServer as createTcpServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';

import { createId } from '../../src/platform/id.ts';
import { createApp } from '../app.ts';
import type { AppOptions } from '../app.ts';
import { createRateLimiter } from '../http.ts';
import { openRepository } from '../repository.ts';

const root = join(import.meta.dirname, '..', '..');
const dir = mkdtempSync(join(tmpdir(), 'bolonagrik-hardening-'));
const staticDir = join(dir, 'dist');
mkdirSync(staticDir);
writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>shell</title>');
// A failing assertion skips app.stop(), so everything opened is also closed here.
const cleanups: (() => unknown)[] = [];
after(async () => {
  for (const cleanup of cleanups) await cleanup();
  rmSync(dir, { recursive: true, force: true });
});

const complaint = (overrides: Record<string, unknown> = {}) => ({
  clientRequestId: randomUUID(),
  interfaceLanguage: 'en',
  recognitionLocale: null,
  detectedLanguage: null,
  inputMethod: 'typed',
  originalTranscript: null,
  confirmedTranscript: 'Garbage near the school',
  description: 'Garbage near the school',
  category: 'garbage',
  severity: 'medium',
  suggestedCategory: 'garbage',
  suggestedSeverity: 'medium',
  location: { addressText: 'Ward 12', landmark: '', coordinates: null },
  evidence: null,
  consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
  ...overrides,
});

type Extra = Partial<Omit<AppOptions, 'repository' | 'staticDir'>> & {
  storage?: { maxBytes?: number; minFreeBytes?: number };
};

async function start({ storage, ...options }: Extra = {}) {
  const file = join(dir, `${randomUUID()}.db`);
  const repository = openRepository(file, undefined, storage);
  const logs: string[] = [];
  const server: Server = createApp({
    repository, staticDir, submitLimit: 1000, log: (line) => logs.push(line), ...options,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;
  let running = true;
  const stop = async () => {
    if (!running) return;
    running = false;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    repository.close();
  };
  cleanups.push(stop);
  return {
    file, repository, server, port, base, logs,
    post: (body: unknown, reporter: string = randomUUID(), type = 'application/json') =>
      fetch(`${base}/api/complaints`, {
        method: 'POST',
        headers: { 'Content-Type': type, 'X-Reporter-Id': reporter },
        body: JSON.stringify(body),
      }),
    get: (path: string, reporter: string = randomUUID()) =>
      fetch(`${base}${path}`, { headers: { 'X-Reporter-Id': reporter } }),
    stop,
  };
}

/** Sends bytes exactly as written and resolves with what comes back. */
function raw(port: number, head: string, body: Buffer | null = null, waitMs = 2000) {
  return new Promise<string>((resolve) => {
    let received = '';
    const socket = connect(port, '127.0.0.1', () => {
      socket.write(head);
      if (body) socket.write(body);
    });
    const done = () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(received);
    };
    const timer = setTimeout(done, waitMs);
    socket.on('data', (chunk) => {
      received += chunk.toString('latin1');
      if (received.includes('\r\n\r\n') && received.includes('}')) done();
    });
    socket.on('error', done);
    socket.on('close', done);
  });
}

// --- Image fixtures ----------------------------------------------------------

const segment = (marker: number, data: Buffer | string) => {
  const bytes = Buffer.from(data);
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(bytes.length + 2, 2);
  return Buffer.concat([head, bytes]);
};

/** Structurally complete JPEG with metadata in every place a camera or attacker might put it. */
const jpeg = () =>
  Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    segment(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0'),
    segment(0xe1, 'Exif\0\0SECRET-GPS'),
    segment(0xe1, 'http://ns.adobe.com/xap/1.0/\0SECRET-XMP'),
    segment(0xed, 'Photoshop 3.0\0SECRET-IPTC'),
    segment(0xfe, 'SECRET-COMMENT'),
    segment(0xdb, Buffer.alloc(65, 1)),
    segment(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0])),
    segment(0xc4, Buffer.alloc(19, 0)),
    segment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]),
    Buffer.from([0xff, 0xd9]),
    Buffer.from('SECRET-TRAILER'),
  ]);

const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, check]);
};
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const IHDR = chunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0]));
const IDAT = chunk('IDAT', deflateSync(Buffer.from([0, 0])));
const IEND = chunk('IEND', Buffer.alloc(0));
const png = () =>
  Buffer.concat([
    PNG_HEAD, IHDR, chunk('tEXt', Buffer.from('Comment\0SECRET-TEXT')),
    chunk('eXIf', Buffer.from('SECRET-EXIF')), IDAT, IEND, Buffer.from('SECRET-TRAILER'),
  ]);

const riffChunk = (type: string, data: Buffer) => {
  const head = Buffer.alloc(8);
  head.write(type, 'latin1');
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, Buffer.alloc(data.length % 2)]);
};
const webp = () => {
  const body = Buffer.concat([
    Buffer.from('WEBP'),
    riffChunk('VP8X', Buffer.from([0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
    riffChunk('VP8 ', Buffer.from([1, 2, 3, 4, 5])),
    riffChunk('EXIF', Buffer.from('SECRET-EXIF')),
    riffChunk('XMP ', Buffer.from('SECRET-XMP')),
  ]);
  return Buffer.concat([riffChunk('RIFF', body), Buffer.from('SECRET-TRAILER')]);
};

const photo = (mimeType: string, bytes: Buffer) =>
  complaint({ evidence: { mimeType, base64: bytes.toString('base64') } });

// --- Tests -------------------------------------------------------------------

describe('health and storage (S-07, S-06)', () => {
  it('S-07: reports degraded when new reports cannot be stored', async () => {
    const app = await start({ storage: { minFreeBytes: Number.MAX_SAFE_INTEGER } });
    const health = await app.get('/api/health');
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), { status: 'degraded', database: true, writable: false });
    const refused = await app.post(complaint());
    assert.equal(refused.status, 507);
    assert.equal((await refused.json()).error.code, 'storage_full');
    await app.stop();
  });

  it('S-06: stops accepting reports at the storage limit but keeps serving saved ones', async () => {
    const app = await start({ storage: { maxBytes: 200_000 } });
    const reporter = randomUUID();
    const large = Buffer.concat([PNG_HEAD, IHDR, chunk('IDAT', Buffer.alloc(60_000, 7)), IEND]);
    const first = photo('image/png', large);
    const saved = await (await app.post(first, reporter)).json();
    let status = 201;
    for (let i = 0; i < 10 && status === 201; i += 1) {
      status = (await app.post(photo('image/png', large), reporter)).status;
    }
    assert.equal(status, 507);
    assert.equal((await app.get(`/api/complaints/${saved.ticketId}`, reporter)).status, 200);
    // A retry of something already saved must still succeed.
    assert.equal((await app.post(first, reporter)).status, 200);
    assert.equal((await app.get('/api/health')).status, 503);
    assert.ok((await app.get('/api/complaints', reporter)).ok);
    await app.stop();
  });
});

describe('photos (S-08)', () => {
  for (const [name, mimeType, build] of [
    ['JPEG', 'image/jpeg', jpeg], ['PNG', 'image/png', png], ['WebP', 'image/webp', webp],
  ] as const) {
    it(`removes metadata and trailing data from ${name} sent directly to the API`, async () => {
      const app = await start();
      const reporter = randomUUID();
      const body = photo(mimeType, build());
      const response = await app.post(body, reporter);
      assert.equal(response.status, 201);
      const { ticketId } = await response.json();
      const stored = Buffer.from(
        await (await app.get(`/api/complaints/${ticketId}/evidence`, reporter)).arrayBuffer(),
      );
      assert.ok(!stored.includes('SECRET'), 'metadata survived');
      assert.ok(stored.length < build().length);
      if (name === 'JPEG') {
        assert.ok(stored.includes('JFIF'));
        assert.deepEqual([...stored.subarray(-2)], [0xff, 0xd9]);
        assert.ok(stored.includes(Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56])));
      }
      if (name === 'PNG') assert.deepEqual(stored, Buffer.concat([PNG_HEAD, IHDR, IDAT, IEND]));
      if (name === 'WebP') {
        assert.equal(stored.readUInt32LE(4), stored.length - 8);
        assert.equal(stored[20]! & 0x0c, 0, 'metadata flags still set');
      }
      assert.equal((await app.post(body, reporter)).status, 200, 'retry changed identity');
      await app.stop();
    });
  }

  const broken: [string, string, Buffer][] = [
    ['JPEG header followed by text', 'image/jpeg', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('<script>')])],
    ['truncated JPEG', 'image/jpeg', jpeg().subarray(0, 60)],
    ['PNG without image data', 'image/png', Buffer.concat([PNG_HEAD, IHDR, IEND])],
    ['truncated PNG', 'image/png', png().subarray(0, 40)],
    ['WebP without a picture', 'image/webp', riffChunk('RIFF', Buffer.from('WEBP'))],
  ];
  for (const [name, mimeType, bytes] of broken) {
    it(`rejects a ${name}`, async () => {
      const app = await start();
      const response = await app.post(photo(mimeType, bytes));
      assert.equal(response.status, 422);
      assert.ok('evidence' in (await response.json()).error.details);
      await app.stop();
    });
  }
});

describe('consent (S-09)', () => {
  it('keeps a record of the confirmations without returning it from the API', async () => {
    const app = await start();
    const reporter = randomUUID();
    const saved = await (await app.post(complaint(), reporter)).json();
    assert.ok(!('consent' in saved));
    assert.ok(!('consent' in (await (await app.get('/api/complaints', reporter)).json()).items[0]));
    const db = new DatabaseSync(app.file, { readOnly: true });
    const row = db.prepare('SELECT record_json, created_at FROM complaints').get() as {
      record_json: string; created_at: string;
    };
    db.close();
    assert.deepEqual(JSON.parse(row.record_json).consent, {
      transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true,
      receivedAt: row.created_at,
    });
    await app.stop();
  });
});

describe('rate limits (S-04, S-05)', () => {
  it('S-04: limits reads, but never the health check', async () => {
    const app = await start({ readLimit: 3 });
    const statuses = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await app.get('/api/complaints')).status);
    assert.deepEqual(statuses, [200, 200, 200, 429]);
    assert.ok(Number((await app.get('/api/complaints')).headers.get('retry-after')) > 0);
    assert.equal((await app.get('/api/health')).status, 200);
    await app.stop();
  });

  it('S-04: counts submissions that carry no valid reporter ID', async () => {
    const app = await start({ submitLimit: 2 });
    await app.post(complaint(), 'bad');
    await app.post(complaint(), 'bad');
    assert.equal((await app.post(complaint())).status, 429);
    await app.stop();
  });

  it('S-05: many new addresses do not unblock a blocked one', () => {
    const limiter = createRateLimiter(1, 60_000, () => 0);
    limiter.check('blocked');
    assert.ok(limiter.check('blocked') > 0);
    for (let i = 0; i < 10_500; i += 1) limiter.check(`other-${i}`);
    assert.ok(limiter.check('blocked') > 0);
  });
});

describe('request handling (S-20, S-21, S-22, S-25, S-26, S-11)', () => {
  it('S-20: answers 400 to an unusable request target', async () => {
    const app = await start();
    const status = await new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port: app.port, path: '//' }, (res) => {
        res.resume();
        resolve(res.statusCode!);
      }).on('error', reject).end();
    });
    assert.equal(status, 400);
    await app.stop();
  });

  const head = (extra: string) =>
    `POST /api/complaints HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nX-Reporter-Id: ${randomUUID()}\r\n${extra}\r\n\r\n`;

  it('S-21: refuses a declared oversized body without waiting for it', async () => {
    const app = await start();
    const reply = await raw(app.port, head('Content-Length: 100000000'), Buffer.from('{'));
    assert.match(reply, /^HTTP\/1\.1 413/);
    assert.match(reply, /connection: close/i);
    await app.stop();
  });

  it('S-21: stops reading an undeclared oversized body', async () => {
    const app = await start();
    const size = 9_000_000;
    const body = Buffer.concat([Buffer.from(`${size.toString(16)}\r\n`), Buffer.alloc(size, 'x')]);
    const reply = await raw(app.port, head('Transfer-Encoding: chunked'), body, 3000);
    assert.match(reply, /^HTTP\/1\.1 413/);
    await app.stop();
  });

  it('S-22: caps connections and slow headers', async () => {
    const app = await start();
    assert.ok(app.server.maxConnections > 0 && app.server.maxConnections <= 2048);
    assert.ok(app.server.headersTimeout > 0 && app.server.headersTimeout <= 15_000);
    await app.stop();
  });

  it('S-22: still answers while 500 requests are left half sent', async () => {
    const app = await start();
    const sockets = await Promise.all(
      Array.from({ length: 500 }, () => new Promise<ReturnType<typeof connect>>((resolve) => {
        const socket = connect(app.port, '127.0.0.1', () => {
          socket.write('POST /api/complaints HTTP/1.1\r\nHost: x\r\n');
          resolve(socket);
        });
        socket.on('error', () => resolve(socket));
      })),
    );
    try {
      assert.equal((await app.get('/api/health')).status, 200);
    } finally {
      sockets.forEach((socket) => socket.destroy());
    }
    await app.stop();
  });

  it('S-25: accepts only the JSON media type', async () => {
    const app = await start();
    assert.equal((await app.post(complaint(), randomUUID(), 'application/jsonxyz')).status, 415);
    assert.equal((await app.post(complaint(), randomUUID(), 'Application/JSON; charset=utf-8')).status, 201);
    await app.stop();
  });

  it('S-26: keeps ticket numbers and long paths out of the log', async () => {
    const app = await start();
    await app.get('/api/complaints/BN-20261127-ABCDEF');
    await app.get('/complaints/BN-20261127-ABCDEF');
    await app.get(`/api/${'a'.repeat(1000)}`);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const output = app.logs.join('\n');
    assert.ok(!output.includes('ABCDEF'), output);
    assert.match(output, /GET \/api\/complaints\/:ticket 404/);
    assert.ok(app.logs.every((line) => line.length < 250));
    await app.stop();
  });

  it('S-26: a client that disconnects is not logged as a server error', async () => {
    const app = await start();
    await raw(app.port, head('Content-Length: 500'), Buffer.from('{"a":'), 100);
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.ok(!app.logs.some((line) => line.startsWith('error')), app.logs.join('\n'));
    await app.stop();
  });

  it('S-11: marks responses as same-origin resources', async () => {
    const app = await start();
    const response = await app.get('/api/health');
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
    await app.stop();
  });
});

describe('shutdown (S-23)', () => {
  it('exits promptly while a slow upload is still open', async () => {
    const port = await new Promise<number>((resolve) => {
      const probe = createTcpServer().listen(0, '127.0.0.1', () => {
        const free = (probe.address() as AddressInfo).port;
        probe.close(() => resolve(free));
      });
    });
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/main.ts'], {
      cwd: root,
      env: { NODE_ENV: 'test', PATH: process.env.PATH, PORT: String(port), DATA_DIR: join(dir, 'shutdown'), STATIC_DIR: staticDir },
    });
    cleanups.push(() => child.kill('SIGKILL'));
    await new Promise<void>((resolve) => child.stdout.on('data', (d) => String(d).includes('listening') && resolve()));
    const socket = connect(port, '127.0.0.1');
    socket.on('error', () => {});
    await new Promise((resolve) => socket.once('connect', resolve));
    socket.write(
      `POST /api/complaints HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nX-Reporter-Id: ${randomUUID()}\r\nContent-Length: 500\r\n\r\n{`,
    );
    await new Promise((resolve) => setTimeout(resolve, 150));
    const started = Date.now();
    const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    const code = await Promise.race([exited, new Promise<'hung'>((r) => setTimeout(() => r('hung'), 8000))]);
    child.kill('SIGKILL');
    socket.destroy();
    assert.equal(code, 0, `still running after ${Date.now() - started} ms`);
  });
});

describe('identifiers, limits and version (C-01, O-04, O-07)', () => {
  it('C-01: never creates an ID from weak randomness', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      assert.throws(() => createId(), /secure random/i);
    } finally {
      Object.defineProperty(globalThis, 'crypto', original);
    }
    assert.match(createId(), /^[0-9a-f-]{36}$/);
  });

  it('O-04: the container has memory and process limits', () => {
    const compose = readFileSync(join(root, 'docker-compose.yml'), 'utf8');
    assert.match(compose, /^\s+mem_limit: \d+m$/m);
    assert.match(compose, /^\s+pids_limit: \d+$/m);
  });

  it('O-07: every file states the same version', () => {
    const read = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));
    const lock = read('package-lock.json');
    const version = read('app.json').expo.version;
    assert.deepEqual([read('package.json').version, lock.version, lock.packages[''].version], [version, version, version]);
  });
});
