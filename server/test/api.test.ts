import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../app.ts';
import { TICKET_PATTERN, newTicketId, openRepository } from '../repository.ts';

const dir = mkdtempSync(join(tmpdir(), 'bolonagrik-'));
const database = join(dir, 'test.db');
const staticDir = join(dir, 'dist');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

mkdirSync(staticDir);
writeFileSync(join(staticDir, 'index.html'), '<!doctype html><title>shell</title>');
writeFileSync(join(dir, 'secret.txt'), 'outside the static root');

const complaint = (overrides: Record<string, unknown> = {}) => ({
  clientRequestId: randomUUID(),
  interfaceLanguage: 'en',
  recognitionLocale: 'hi-IN',
  detectedLanguage: null,
  inputMethod: 'speech',
  originalTranscript: 'स्कूल के पास कचरा है',
  confirmedTranscript: 'सरकारी स्कूल के पास कचरा है',
  description: 'सरकारी स्कूल के पास कचरा है',
  category: 'garbage',
  severity: 'medium',
  suggestedCategory: 'garbage',
  suggestedSeverity: 'medium',
  location: { addressText: 'Ward 12', landmark: 'सरकारी स्कूल के पास', coordinates: null },
  evidence: null,
  consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
  ...overrides,
});

let repository = openRepository(database);
let server: Server;
let base = '';
const logs: string[] = [];

async function listen(submitLimit = 1000) {
  server = createApp({ repository, staticDir, submitLimit, log: (line) => logs.push(line) });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const close = () => new Promise((resolve) => server.close(resolve));

function post(body: unknown, reporter: string, headers: Record<string, string> = {}) {
  return fetch(`${base}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Reporter-Id': reporter, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const get = (path: string, reporter?: string) =>
  fetch(`${base}${path}`, { headers: reporter ? { 'X-Reporter-Id': reporter } : {} });

describe('complaint API', () => {
  before(() => listen());
  after(async () => {
    await close();
    repository.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('reports health without credentials', async () => {
    const response = await get('/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', database: true, writable: true });
  });

  it('saves a complaint and returns a unique ticket', async () => {
    const reporter = randomUUID();
    const response = await post(complaint(), reporter);
    assert.equal(response.status, 201);
    const saved = await response.json();
    assert.match(saved.ticketId, TICKET_PATTERN);
    assert.equal(saved.status, 'recorded');
    assert.equal(saved.department, 'Sanitation / solid waste management');
    assert.equal(saved.originalTranscript, 'स्कूल के पास कचरा है');
    assert.equal(saved.confirmedTranscript, 'सरकारी स्कूल के पास कचरा है');
    assert.ok(!('consent' in saved) && !('clientRequestId' in saved));

    const second = await (await post(complaint(), reporter)).json();
    assert.notEqual(second.ticketId, saved.ticketId);
    const read = await get(`/api/complaints/${saved.ticketId}`, reporter);
    assert.deepEqual(await read.json(), saved);
  });

  it('does not create a second ticket when a request is retried', async () => {
    const reporter = randomUUID();
    const body = complaint();
    const first = await post(body, reporter);
    const retry = await post(body, reporter);
    assert.equal(first.status, 201);
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).ticketId, (await first.json()).ticketId);
    const page = await (await get('/api/complaints', reporter)).json();
    assert.equal(page.items.length, 1);
  });

  it('rejects a reused request ID carrying different content', async () => {
    const reporter = randomUUID();
    const body = complaint();
    const saved = await (await post(body, reporter)).json();
    const changed = await post({ ...body, severity: 'high' }, reporter);
    assert.equal(changed.status, 409);
    assert.equal((await changed.json()).error.details.ticketId, saved.ticketId);
  });

  it('hides complaints from other browsers', async () => {
    const owner = randomUUID();
    const saved = await (await post(complaint(), owner)).json();
    const stranger = randomUUID();
    assert.equal((await get(`/api/complaints/${saved.ticketId}`, stranger)).status, 404);
    const page = await (await get('/api/complaints', stranger)).json();
    assert.deepEqual(page.items, []);
    assert.equal((await get('/api/complaints')).status, 400);
  });

  it('paginates newest first without gaps or repeats', async () => {
    const reporter = randomUUID();
    const created: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      created.unshift((await (await post(complaint(), reporter)).json()).ticketId);
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = `?limit=2${cursor ? `&cursor=${cursor}` : ''}`;
      const page = await (await get(`/api/complaints${query}`, reporter)).json();
      seen.push(...page.items.map((item: { ticketId: string }) => item.ticketId));
      cursor = page.nextCursor;
    } while (cursor);
    assert.deepEqual(seen, created);
    assert.equal((await get('/api/complaints?limit=500', reporter)).status, 400);
    assert.equal((await get('/api/complaints?cursor=abc', reporter)).status, 400);
  });

  const invalid: [string, Record<string, unknown>, string][] = [
    ['missing consent', { consent: {} }, 'consent'],
    ['empty transcript', { confirmedTranscript: ' ' }, 'confirmedTranscript'],
    ['long description', { description: 'a'.repeat(2001) }, 'description'],
    ['unknown category', { category: 'parks' }, 'category'],
    ['speech without original', { originalTranscript: null }, 'originalTranscript'],
    ['no location', { location: { addressText: '', landmark: ' ' } }, 'location'],
    [
      'impossible coordinates',
      {
        location: {
          coordinates: { latitude: 120, longitude: 0, accuracyMeters: 1, capturedAt: new Date() },
        },
      },
      'location.coordinates',
    ],
    ['bad evidence type', { evidence: { mimeType: 'image/svg+xml', base64: PNG } }, 'evidence.mimeType'],
    ['disguised evidence', { evidence: { mimeType: 'image/jpeg', base64: PNG } }, 'evidence'],
  ];
  for (const [name, change, field] of invalid) {
    it(`rejects ${name}`, async () => {
      const response = await post(complaint(change), randomUUID());
      assert.equal(response.status, 422);
      assert.ok(field in (await response.json()).error.details);
    });
  }

  it('rejects malformed and oversized requests', async () => {
    const reporter = randomUUID();
    assert.equal((await post('{', reporter)).status, 400);
    assert.equal((await post('[]', reporter)).status, 422);
    assert.equal((await post(complaint(), 'not-a-uuid')).status, 400);
    assert.equal((await post(complaint(), reporter, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await post('x'.repeat(2_300_000), reporter)).status, 413);
  });

  it('stores SQL and markup as plain text', async () => {
    const reporter = randomUUID();
    const text = "'); DROP TABLE complaints; -- <script>alert(1)</script>";
    const saved = await (await post(complaint({ description: text }), reporter)).json();
    assert.equal(saved.description, text);
    assert.equal((await get('/api/health')).status, 200);
  });

  it('stores a photo and returns it only to its owner', async () => {
    const reporter = randomUUID();
    const body = complaint({ evidence: { mimeType: 'image/png', base64: PNG } });
    const saved = await (await post(body, reporter)).json();
    assert.equal(saved.hasEvidence, true);
    const photo = await get(`/api/complaints/${saved.ticketId}/evidence`, reporter);
    assert.equal(photo.headers.get('content-type'), 'image/png');
    assert.equal(Buffer.from(await photo.arrayBuffer()).toString('base64'), PNG);
    const other = await get(`/api/complaints/${saved.ticketId}/evidence`, randomUUID());
    assert.equal(other.status, 404);
  });

  it('serves the app shell with security headers and blocks traversal', async () => {
    const page = await get('/complaints/BN-20260101-ABCDEF');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /shell/);
    assert.match(page.headers.get('content-security-policy')!, /default-src 'self'/);
    assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
    for (const path of ['/..%2Fsecret.txt', '/%2e%2e%2fsecret.txt', '/missing.js']) {
      const response = await get(path);
      assert.equal(response.status, 404, path);
      assert.doesNotMatch(await response.text(), /outside the static root/);
    }
    assert.equal((await get('/api/unknown')).status, 404);
  });

  it('never writes complaint text or reporter IDs to the log', async () => {
    const reporter = randomUUID();
    await post(complaint({ description: 'PRIVATE-WORDS here' }), reporter);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const output = logs.join('\n');
    assert.match(output, /POST \/api\/complaints 201/);
    assert.ok(!output.includes('PRIVATE-WORDS') && !output.includes(reporter));
  });

  it('keeps tickets after a restart', async () => {
    const reporter = randomUUID();
    const saved = await (await post(complaint(), reporter)).json();
    await close();
    repository.close();
    repository = openRepository(database);
    await listen();
    const read = await get(`/api/complaints/${saved.ticketId}`, reporter);
    assert.equal(read.status, 200);
  });

  it('limits how fast complaints can be submitted', async () => {
    await close();
    await listen(2);
    const reporter = randomUUID();
    assert.equal((await post(complaint(), reporter)).status, 201);
    assert.equal((await post(complaint(), reporter)).status, 201);
    const blocked = await post(complaint(), reporter);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  });
});

describe('ticket IDs', () => {
  it('uses the Indian calendar date', () => {
    // 20:00 UTC on 26 November is already 27 November in India.
    assert.match(newTicketId(new Date('2026-11-26T20:00:00Z')), /^BN-20261127-/);
  });
  it('rarely repeats in a large sample', () => {
    const now = new Date();
    const ids = new Set(Array.from({ length: 5000 }, () => newTicketId(now)));
    // Six random characters give about a 1.2% chance of one repeat among 5,000, which the
    // server handles by drawing again. Three repeats would be about one run in four million.
    assert.ok(ids.size >= 4998, `${5000 - ids.size} repeats`);
  });
});
