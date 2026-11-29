/**
 * The Android app's on-phone storage, run here against Node's SQLite. This checks
 * the logic, not expo-sqlite on a real phone.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { createLocalRepository, LOCAL_REFERENCE, PAGE_SIZE } from '../../src/local/repository.ts';
import type { SqlDatabase } from '../../src/local/repository.ts';
import { TICKET_PATTERN } from '../repository.ts';

function adapter(db: DatabaseSync): SqlDatabase {
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params) => void db.prepare(sql).run(...params),
    first: async <T>(sql: string, params: (string | number)[]) =>
      (db.prepare(sql).get(...params) as T) ?? null,
    all: async <T>(sql: string, params: (string | number)[]) => db.prepare(sql).all(...params) as T[],
  };
}

const dependencies = {
  randomBytes: (count: number) => new Uint8Array(randomBytes(count)),
  hash: async (text: string) => createHash('sha256').update(text).digest('hex'),
  now: () => new Date('2026-11-27T20:00:00Z'),
};
const open = (db = new DatabaseSync(':memory:')) => createLocalRepository(adapter(db), dependencies);

const input = (overrides: Record<string, unknown> = {}) => ({
  clientRequestId: crypto.randomUUID(),
  interfaceLanguage: 'en',
  recognitionLocale: null,
  detectedLanguage: null,
  inputMethod: 'typed',
  originalTranscript: null,
  confirmedTranscript: 'Big pothole near City Hospital',
  description: 'Big pothole near City Hospital',
  category: 'roads',
  severity: 'high',
  suggestedCategory: 'roads',
  suggestedSeverity: 'high',
  location: { addressText: 'Ward 12', landmark: '', coordinates: null },
  evidence: null,
  consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
  ...overrides,
});

const status = (expected: number) => (error: { status?: number }) => error.status === expected;

describe('on-phone complaint storage', () => {
  it('saves a complaint and reads it back with a local reference', async () => {
    const store = open();
    const saved = await store.submit(input());
    assert.match(saved.ticketId, LOCAL_REFERENCE);
    // Never in the form a server ticket takes.
    assert.doesNotMatch(saved.ticketId, TICKET_PATTERN);
    // 20:00 UTC is already the next day in India.
    assert.ok(saved.ticketId.startsWith('LOCAL-20261128-'));
    assert.equal(saved.department, 'Roads / public works');
    assert.deepEqual(await store.get(saved.ticketId), saved);
    assert.equal('consent' in saved, false);
  });

  it('keeps one record when the same report is saved twice, even at once', async () => {
    const store = open();
    const report = input();
    const [first, second] = await Promise.all([store.submit(report), store.submit(report)]);
    const third = await store.submit(report);
    assert.equal(first.ticketId, second.ticketId);
    assert.equal(first.ticketId, third.ticketId);
    assert.equal((await store.list()).items.length, 1);
  });

  it('refuses changed content under an old request ID', async () => {
    const store = open();
    const report = input();
    const saved = await store.submit(report);
    await assert.rejects(
      store.submit({ ...report, description: 'Something else entirely' }),
      (error: { status: number; details: { ticketId: string } }) =>
        error.status === 409 && error.details.ticketId === saved.ticketId,
    );
  });

  it('refuses invalid input and photos, and saves nothing', async () => {
    const store = open();
    await assert.rejects(store.submit(input({ confirmedTranscript: 'no' })), status(422));
    await assert.rejects(store.submit(input({ consent: {} })), status(422));
    const png = { mimeType: 'image/png', base64: 'iVBORw0KGgo=' };
    await assert.rejects(store.submit(input({ evidence: png })), status(422));
    assert.equal((await store.list()).items.length, 0);
  });

  it('lists newest first in pages and reports unknown references', async () => {
    const store = open();
    for (let n = 0; n < PAGE_SIZE + 3; n += 1) {
      await store.submit(input({ description: `Report number ${n}` }));
    }
    const first = await store.list();
    const second = await store.list(first.nextCursor!);
    assert.equal(first.items.length, PAGE_SIZE);
    assert.equal(second.items.length, 3);
    assert.equal(second.nextCursor, null);
    assert.equal(first.items[0]!.description, `Report number ${PAGE_SIZE + 2}`);
    assert.equal(second.items.at(-1)!.description, 'Report number 0');
    await assert.rejects(store.get('LOCAL-20261128-000000'), status(404));
    await assert.rejects(store.list('abc'), status(422));
  });

  it('keeps records after the database is closed and opened again', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'bn-local-'));
    try {
      const file = join(folder, 'app.db');
      const before = new DatabaseSync(file);
      const saved = await open(before).submit(input());
      before.close();
      const after = new DatabaseSync(file);
      assert.equal((await open(after).get(saved.ticketId)).ticketId, saved.ticketId);
      assert.equal(after.prepare('PRAGMA user_version').get()!.user_version, 2);
      after.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('does not touch data written by a newer version', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA user_version = 9');
    await assert.rejects(open(db).list(), /newer app/);
    assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n, 0);
  });
});
