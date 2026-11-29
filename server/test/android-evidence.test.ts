/**
 * The phone app's location and photo handling, with stand-ins for the camera, picker, files and GPS.
 * These check the app's decisions. They do not check a real phone.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { PHOTO_LIMITS } from '../../shared/attachment.ts';
import type { Attachment } from '../../shared/attachment.ts';
import { addPhoto, prepareImage, unreferenced } from '../../src/attachments/photo-logic.ts';
import type { PhotoDependencies, PickedImage } from '../../src/attachments/photo-logic.ts';
import { createLocalRepository, SCHEMA_VERSION } from '../../src/local/repository.ts';
import type { SqlDatabase } from '../../src/local/repository.ts';
import { findAddress, formatAddress, readPosition } from '../../src/platform/location-logic.ts';
import type { LocationProvider } from '../../src/platform/location-logic.ts';
import { applyDetectedLocation } from '../../src/state/location-draft.ts';

// --- Location ---------------------------------------------------------------

const reading = { coords: { latitude: 25.5941, longitude: 85.1376, accuracy: 18 }, timestamp: Date.parse('2026-11-29T08:00:00Z') };
const gps = (changes: Partial<LocationProvider> = {}): LocationProvider => ({
  servicesEnabled: async () => true,
  requestPermission: async () => ({ granted: true, canAskAgain: true }),
  currentPosition: async () => reading,
  reverseGeocode: async () => [{ formattedAddress: '12 Station Road, Patna' }],
  ...changes,
});
const never = <T>() => new Promise<T>(() => {});
const refuse = (code: string) => async (): Promise<never> => {
  throw Object.assign(new Error(code), { code });
};

describe('phone location', () => {
  it('returns exactly what the phone reported', async () => {
    assert.deepEqual(await readPosition(gps()), {
      ok: true,
      coordinates: { latitude: 25.5941, longitude: 85.1376, accuracyMeters: 18, capturedAt: '2026-11-29T08:00:00.000Z' },
    });
  });

  it('tells a refusal apart from a permanent block, and reads nothing', async () => {
    let reads = 0;
    const count = async () => ((reads += 1), reading);
    for (const [canAskAgain, error] of [[true, 'denied'], [false, 'blocked']] as const) {
      const provider = gps({ requestPermission: async () => ({ granted: false, canAskAgain }), currentPosition: count });
      assert.deepEqual(await readPosition(provider), { ok: false, error });
    }
    assert.equal(reads, 0);
  });

  it('reports location switched off, including a declined settings question', async () => {
    assert.deepEqual(await readPosition(gps({ servicesEnabled: async () => false })), { ok: false, error: 'disabled' });
    const declined = gps({ currentPosition: refuse('ERR_LOCATION_SETTINGS_UNSATISFIED') });
    assert.deepEqual(await readPosition(declined), { ok: false, error: 'disabled' });
  });

  it('gives up after the time limit', async () => {
    assert.deepEqual(await readPosition(gps({ currentPosition: never }), 20), { ok: false, error: 'timeout' });
  });

  it('never invents a position', async () => {
    const bad = [
      { ...reading, coords: { ...reading.coords, accuracy: null } },
      { ...reading, coords: { ...reading.coords, latitude: Number.NaN } },
      { ...reading, coords: { ...reading.coords, longitude: 500 } },
    ];
    for (const value of bad) {
      assert.deepEqual(await readPosition(gps({ currentPosition: async () => value })), { ok: false, error: 'unavailable' });
    }
    assert.deepEqual(await readPosition(gps({ currentPosition: refuse('ERR_LOCATION_UNAVAILABLE') })), { ok: false, error: 'unavailable' });
  });

  it('joins only the address parts the phone returned, or none', async () => {
    assert.equal(formatAddress({ streetNumber: '12', street: 'Station Road', city: 'Patna', region: 'Bihar', name: '12' }), '12, 12 Station Road, Patna, Bihar');
    assert.equal(formatAddress({ name: 'Patna', city: 'Patna' }), 'Patna');
    assert.equal(formatAddress({}), null);
    assert.equal(formatAddress(undefined), null);
    const point = { latitude: 1, longitude: 2 };
    assert.equal(await findAddress(gps(), point), '12 Station Road, Patna');
    assert.equal(await findAddress(gps({ reverseGeocode: async () => [] }), point), null);
    assert.equal(await findAddress(gps({ reverseGeocode: refuse('ERR_NO_GEOCODER') }), point), null);
    assert.equal(await findAddress(gps({ reverseGeocode: never }), point, 20), null);
  });

  it('fills an empty address, never overwrites typed words, and asks for confirmation again', () => {
    const coordinates = { latitude: 1, longitude: 2, accuracyMeters: 5, capturedAt: '2026-11-29T08:00:00.000Z' };
    const empty = { location: { addressText: '', landmark: 'near school', coordinates: null }, locationConfirmed: true, detectedAddress: null as string | null };
    const filled = applyDetectedLocation(empty, coordinates, 'Old Road');
    assert.equal(filled.location.addressText, 'Old Road');
    assert.equal(filled.location.landmark, 'near school');
    assert.equal(filled.locationConfirmed, false);
    // A new position removes the old detected address before the new one is known.
    const moving = applyDetectedLocation(filled, coordinates, null);
    assert.equal(moving.location.addressText, '');
    assert.equal(applyDetectedLocation(moving, coordinates, 'New Road').location.addressText, 'New Road');
    const typed = { ...filled, location: { ...filled.location, addressText: 'My own words' } };
    const kept = applyDetectedLocation(typed, coordinates, 'New Road');
    assert.equal(kept.location.addressText, 'My own words');
    assert.equal(kept.detectedAddress, 'New Road');
  });
});

// --- Photos -----------------------------------------------------------------

const picked: PickedImage = { uri: 'cache/in.png', width: 4000, height: 3000, fileSize: 5_000_000, mimeType: 'image/png' };

function camera(changes: Partial<PhotoDependencies> = {}, sizes: number[] = [900_000]) {
  const log = { kept: [] as string[], discarded: [] as string[], encoded: [] as { resize: unknown; quality: number }[] };
  const files = new Map<string, number>();
  const deps: PhotoDependencies = {
    cameraSupported: true,
    requestCamera: async () => 'granted',
    openCamera: async () => picked,
    openLibrary: async () => picked,
    async encode(_uri, resize, quality) {
      const uri = `cache/out${log.encoded.length}.jpg`;
      files.set(uri, sizes[log.encoded.length] ?? sizes.at(-1)!);
      log.encoded.push({ resize, quality });
      return { uri, width: 2048, height: 1536 };
    },
    sizeOf: (uri) => files.get(uri) ?? null,
    keep: async (_uri, name) => void log.kept.push(name),
    discard: (uri) => void log.discarded.push(uri),
    createId: () => '0b6f3c1e-9a2d-4f6b-8c3e-1d2a3b4c5d6e',
    now: () => new Date('2026-11-29T08:00:00Z'),
    ...changes,
  };
  return { deps, log };
}

describe('photo evidence', () => {
  it('shrinks the photo, saves it privately and removes temporary files', async () => {
    const { deps, log } = camera();
    const result = await addPhoto('camera', deps);
    assert.equal(result.status, 'added');
    assert.deepEqual(result.status === 'added' && result.attachment, {
      id: deps.createId(), fileName: `${deps.createId()}.jpg`, width: 2048, height: 1536, bytes: 900_000, source: 'camera', addedAt: '2026-11-29T08:00:00.000Z',
    });
    assert.deepEqual(log.encoded, [{ resize: { width: PHOTO_LIMITS.edge }, quality: 0.82 }]);
    assert.deepEqual(log.discarded, ['cache/in.png', 'cache/out0.jpg']);
  });

  it('keeps a small photo at its own size and resizes a tall one by height', async () => {
    const small = camera();
    await prepareImage({ ...picked, width: 800, height: 600 }, 'library', small.deps);
    assert.equal(small.log.encoded[0]!.resize, null);
    const tall = camera();
    await prepareImage({ ...picked, width: 3000, height: 4000 }, 'library', tall.deps);
    assert.deepEqual(tall.log.encoded[0]!.resize, { height: PHOTO_LIMITS.edge });
  });

  it('compresses further only when needed, and refuses what stays too large', async () => {
    const second = camera({}, [4_000_000, 2_000_000]);
    assert.equal((await addPhoto('library', second.deps)).status, 'added');
    assert.equal(second.log.encoded.length, 2);
    const never_ = camera({}, [4_000_000]);
    assert.deepEqual(await addPhoto('library', never_.deps), { status: 'error', error: 'too-large' });
    assert.equal(never_.log.encoded.length, 3);
    assert.equal(never_.log.kept.length, 0);
    assert.equal(never_.log.discarded.length, 4);
  });

  it('changes nothing when the camera or the picker is cancelled', async () => {
    for (const source of ['camera', 'library'] as const) {
      const { deps, log } = camera({ openCamera: async () => null, openLibrary: async () => null });
      assert.deepEqual(await addPhoto(source, deps), { status: 'cancelled' });
      assert.deepEqual([log.kept, log.encoded, log.discarded], [[], [], []]);
    }
  });

  it('explains a refused, blocked or unusable camera without opening it', async () => {
    let opened = 0;
    const openCamera = async () => ((opened += 1), picked);
    for (const [permission, error] of [['denied', 'camera-denied'], ['blocked', 'camera-blocked']] as const) {
      const { deps } = camera({ requestCamera: async () => permission, openCamera });
      assert.deepEqual(await addPhoto('camera', deps), { status: 'error', error });
    }
    const old = camera({ cameraSupported: false, openCamera });
    assert.deepEqual(await addPhoto('camera', old.deps), { status: 'error', error: 'camera-unavailable' });
    assert.equal(opened, 0);
    const broken = camera({ openCamera: refuse('ERR_CANNOT_OPEN') });
    assert.deepEqual(await addPhoto('camera', broken.deps), { status: 'error', error: 'camera-unavailable' });
  });

  it('uses the photo picker without asking for any permission', async () => {
    const { deps } = camera({ requestCamera: refuse('must not ask') });
    assert.equal((await addPhoto('library', deps)).status, 'added');
  });

  it('refuses videos, animations, oversized originals and unreadable images', async () => {
    const cases: [Partial<PickedImage>, string][] = [
      [{ mimeType: 'video/mp4' }, 'format'],
      [{ mimeType: 'image/gif' }, 'format'],
      [{ width: 0 }, 'format'],
      [{ fileSize: PHOTO_LIMITS.sourceBytes + 1 }, 'too-large'],
      [{ fileSize: null, uri: 'cache/gone.png' }, 'failed'],
    ];
    for (const [change, error] of cases) {
      const { deps, log } = camera();
      assert.deepEqual(await prepareImage({ ...picked, ...change }, 'library', deps), { status: 'error', error });
      assert.equal(log.kept.length, 0);
    }
    const broken = camera({ encode: refuse('decode') });
    assert.deepEqual(await addPhoto('library', broken.deps), { status: 'error', error: 'failed' });
    assert.deepEqual(broken.log.discarded, ['cache/in.png']);
  });

  it('only calls a file abandoned when nothing refers to it', () => {
    assert.deepEqual(unreferenced(['a.jpg', 'b.jpg', 'c.jpg'], ['a.jpg'], ['c.jpg']), ['b.jpg']);
  });
});

// --- Storage ----------------------------------------------------------------

function adapter(db: DatabaseSync): SqlDatabase {
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params) => void db.prepare(sql).run(...params),
    first: async <T>(sql: string, params: (string | number)[]) => (db.prepare(sql).get(...params) as T) ?? null,
    all: async <T>(sql: string, params: (string | number)[]) => db.prepare(sql).all(...params) as T[],
  };
}
const files = new Map<string, number>();
const open = (db: DatabaseSync) =>
  createLocalRepository(adapter(db), {
    randomBytes: (count) => new Uint8Array(randomBytes(count)),
    hash: async (text) => createHash('sha256').update(text).digest('hex'),
    photoSize: (name) => files.get(name) ?? null,
  });
const photo = (changes: Partial<Attachment> = {}): Attachment => {
  const id = randomUUID();
  const value: Attachment = { id, fileName: `${id}.jpg`, width: 2048, height: 1536, bytes: 1000, source: 'camera', addedAt: '2026-11-29T08:00:00.000Z', ...changes };
  files.set(value.fileName, value.bytes);
  return value;
};
const report = () => ({
  clientRequestId: randomUUID(), interfaceLanguage: 'en', recognitionLocale: 'en-IN', detectedLanguage: null, inputMethod: 'speech',
  originalTranscript: 'big pothole near hospital', confirmedTranscript: 'Big pothole near City Hospital', description: 'Big pothole near City Hospital',
  category: 'roads', severity: 'high', suggestedCategory: 'roads', suggestedSeverity: 'high',
  location: { addressText: 'Ward 12', landmark: '', coordinates: { latitude: 25.5, longitude: 85.1, accuracyMeters: 12, capturedAt: '2026-11-29T08:00:00.000Z' } },
  evidence: null, consent: { transcriptConfirmed: true, locationConfirmed: true, submitConfirmed: true },
});
const refused = (reason: string) => (error: { status?: number; details?: { photos?: string } }) => error.status === 422 && error.details?.photos === reason;

describe('photos saved with a complaint', () => {
  it('saves a voice report with its photos and position, and keeps them after a restart', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'bn-photo-'));
    try {
      const file = join(folder, 'app.db');
      const photos = [photo(), photo({ source: 'library' })];
      const before = new DatabaseSync(file);
      const saved = await open(before).submit(report(), photos);
      assert.equal(saved.hasEvidence, true);
      assert.deepEqual(saved.photos, photos);
      before.close();
      const after = open(new DatabaseSync(file));
      const read = await after.get(saved.ticketId);
      assert.deepEqual(read.photos, photos);
      assert.equal(read.location.coordinates?.accuracyMeters, 12);
      assert.deepEqual((await after.list()).items[0]!.photos, photos);
      assert.deepEqual((await after.photoNames()).sort(), photos.map((p) => p.fileName).sort());
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('saves once however often it is submitted, and refuses different photos under the same request', async () => {
    const db = new DatabaseSync(':memory:');
    const store = open(db);
    const input = report();
    const photos = [photo()];
    const all = await Promise.all([store.submit(input, photos), store.submit(input, photos), store.submit(input, photos)]);
    assert.equal(new Set(all.map((c) => c.ticketId)).size, 1);
    // A repeat is still answered if the file has since been lost.
    files.delete(photos[0]!.fileName);
    assert.equal((await store.submit(input, photos)).ticketId, all[0]!.ticketId);
    await assert.rejects(store.submit(input, [photo()]), (e: { status?: number }) => e.status === 409);
    await assert.rejects(store.submit(input, []), (e: { status?: number }) => e.status === 409);
    assert.equal(db.prepare('SELECT count(*) AS n FROM local_complaints').get()!.n, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM local_photos').get()!.n, 1);
  });

  it('saves nothing when a photo is missing, malformed or one too many', async () => {
    const db = new DatabaseSync(':memory:');
    const store = open(db);
    const gone = photo();
    files.delete(gone.fileName);
    await assert.rejects(store.submit(report(), [gone]), refused('missing'));
    await assert.rejects(store.submit(report(), [photo(), photo(), photo(), photo()]), refused('too-many'));
    await assert.rejects(store.submit(report(), [{ ...photo(), fileName: '../../secret.db' }]), refused('invalid'));
    await assert.rejects(store.submit(report(), [photo({ bytes: PHOTO_LIMITS.bytes + 1 })]), refused('invalid'));
    const twice = photo();
    await assert.rejects(store.submit(report(), [twice, twice]), refused('invalid'));
    await assert.rejects(store.submit(report(), 'photos'), refused('invalid'));
    assert.equal((await store.list()).items.length, 0);
  });

  it('saves a complaint and its photos together or not at all', async () => {
    const db = new DatabaseSync(':memory:');
    const store = open(db);
    const shared = photo();
    await store.submit(report(), [shared]);
    // The same file cannot belong to two reports, so the second save fails part-way through.
    await assert.rejects(store.submit(report(), [photo(), shared]));
    assert.equal((await store.list()).items.length, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM local_photos').get()!.n, 1);
    assert.equal((await store.submit(report())).hasEvidence, false);
  });

  it('upgrades the earlier app’s database without changing its reports', async () => {
    const db = new DatabaseSync(':memory:');
    // Exactly the table and version that version 1.1.0 created.
    db.exec(`CREATE TABLE local_complaints (seq INTEGER PRIMARY KEY AUTOINCREMENT, local_ref TEXT NOT NULL UNIQUE,
      client_request_id TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL, created_at TEXT NOT NULL, record_json TEXT NOT NULL);
      PRAGMA user_version = 1;`);
    const old = report();
    const { clientRequestId, evidence: _e, consent: _c, ...fields } = old;
    const hash = createHash('sha256').update(JSON.stringify(old)).digest('hex');
    db.prepare('INSERT INTO local_complaints (local_ref, client_request_id, payload_hash, created_at, record_json) VALUES (?, ?, ?, ?, ?)')
      .run('LOCAL-20261128-ABCDEF', clientRequestId, hash, '2026-11-28T08:00:00.000Z', JSON.stringify({ ...fields, department: 'Roads / public works' }));
    const before = db.prepare('SELECT * FROM local_complaints').all();

    const store = open(db);
    const read = await store.get('LOCAL-20261128-ABCDEF');
    assert.equal(read.description, old.description);
    assert.deepEqual(read.photos, []);
    assert.equal(read.hasEvidence, false);
    assert.deepEqual(db.prepare('SELECT * FROM local_complaints').all(), before);
    assert.equal(db.prepare('PRAGMA user_version').get()!.user_version, SCHEMA_VERSION);
    // A report saved before the update is still recognised if it is sent again.
    assert.equal((await store.submit(old)).ticketId, 'LOCAL-20261128-ABCDEF');
    assert.equal((await store.submit(report(), [photo()])).photos?.length, 1);
  });
});
