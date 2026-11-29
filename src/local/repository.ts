/**
 * Complaints saved on the phone itself. Nothing here sends anything anywhere.
 * It talks to a four-method database, so the same code is tested in Node.
 */
import { PHOTO_LIMITS } from '../../shared/attachment.ts';
import type { Attachment } from '../../shared/attachment.ts';
import { DEPARTMENTS } from '../../shared/complaint.ts';
import type { Complaint, ComplaintPage } from '../../shared/complaint.ts';
import { validateComplaintInput } from '../../shared/validation.ts';

export interface SqlDatabase {
  exec(sql: string): Promise<void>;
  run(sql: string, params: (string | number)[]): Promise<void>;
  first<T>(sql: string, params: (string | number)[]): Promise<T | null>;
  all<T>(sql: string, params: (string | number)[]): Promise<T[]>;
}

export interface LocalDependencies {
  randomBytes: (count: number) => Uint8Array;
  hash: (text: string) => Promise<string>;
  now?: () => Date;
  /** Size of a stored photo file, or null when it is not there. Without it, photos are refused. */
  photoSize?: (fileName: string) => number | null;
}

/** Carries the same status numbers the server uses, so screens treat both alike. */
export class LocalStoreError extends Error {
  status: number;
  details: Record<string, string> | undefined;

  constructor(status: number, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const SCHEMA_VERSION = 2;
export const PAGE_SIZE = 10;
export const LOCAL_REFERENCE = /^LOCAL-\d{8}-[0-9A-HJKMNP-TV-Z]{6}$/;

/** No I, L, O or U, so a reference can be read aloud. 32 letters: no byte bias. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Version 1 held complaints only. Version 2 adds a table of photos and changes nothing that
 * exists, so reports saved by an earlier app stay as they were.
 */
const MIGRATE = `
BEGIN;
CREATE TABLE IF NOT EXISTS local_complaints (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  local_ref         TEXT NOT NULL UNIQUE,
  client_request_id TEXT NOT NULL UNIQUE,
  payload_hash      TEXT NOT NULL,
  created_at        TEXT NOT NULL,
  record_json       TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS local_photos (
  id        TEXT PRIMARY KEY,
  local_ref TEXT NOT NULL REFERENCES local_complaints (local_ref),
  position  INTEGER NOT NULL,
  file_name TEXT NOT NULL UNIQUE,
  width     INTEGER NOT NULL,
  height    INTEGER NOT NULL,
  bytes     INTEGER NOT NULL,
  source    TEXT NOT NULL,
  added_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS local_photos_ref ON local_photos (local_ref);
PRAGMA user_version = ${SCHEMA_VERSION};
COMMIT;`;

const PHOTO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PhotoRow {
  id: string;
  file_name: string;
  width: number;
  height: number;
  bytes: number;
  source: Attachment['source'];
  added_at: string;
}

const whole = (value: unknown, max: number) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;

/** Accepts only well-formed records and, for a new report, only files that are really there. */
function checkPhotos(
  input: unknown,
  size: LocalDependencies['photoSize'],
  mustExist: boolean,
): Attachment[] {
  const refuse = (reason: string): never => {
    throw new LocalStoreError(422, 'A photo could not be saved.', { photos: reason });
  };
  if (!Array.isArray(input)) return refuse('invalid');
  if (input.length === 0) return [];
  if (!size) return refuse('unsupported');
  if (input.length > PHOTO_LIMITS.count) return refuse('too-many');
  const photos = input.map((item): Attachment => {
    const p = item as Partial<Attachment> | null;
    if (
      !p ||
      typeof p.id !== 'string' ||
      !PHOTO_ID.test(p.id) ||
      p.fileName !== `${p.id}.jpg` ||
      !whole(p.width, 20_000) ||
      !whole(p.height, 20_000) ||
      !whole(p.bytes, PHOTO_LIMITS.bytes) ||
      (p.source !== 'camera' && p.source !== 'library') ||
      typeof p.addedAt !== 'string' ||
      Number.isNaN(Date.parse(p.addedAt))
    ) {
      return refuse('invalid');
    }
    if (mustExist && size(p.fileName) !== p.bytes) return refuse('missing');
    const { id, fileName, width, height, bytes, source, addedAt } = p as Attachment;
    return { id, fileName, width, height, bytes, source, addedAt };
  });
  if (new Set(photos.map((p) => p.id)).size !== photos.length) return refuse('invalid');
  return photos;
}

interface Row {
  seq: number;
  local_ref: string;
  payload_hash: string;
  created_at: string;
  record_json: string;
}

const toComplaint = (row: Row, photos: Attachment[]): Complaint => ({
  ...JSON.parse(row.record_json),
  ticketId: row.local_ref,
  createdAt: row.created_at,
  status: 'recorded',
  hasEvidence: photos.length > 0,
  photos,
});

export function createLocalRepository(db: SqlDatabase, dependencies: LocalDependencies) {
  const { randomBytes, hash, now = () => new Date(), photoSize } = dependencies;
  let opening: Promise<void> | null = null;
  let writing: Promise<unknown> = Promise.resolve();

  /** One write at a time, so that two saves never share a transaction. */
  function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
    const next = writing.then(work, work);
    writing = next.catch(() => {});
    return next;
  }

  async function migrate() {
    await db.exec('PRAGMA journal_mode = WAL');
    const row = await db.first<{ user_version: number }>('PRAGMA user_version', []);
    const version = row?.user_version ?? 0;
    // Never touch a database written by a newer app.
    if (version > SCHEMA_VERSION) throw new LocalStoreError(0, 'This data is from a newer app.');
    if (version < SCHEMA_VERSION) await db.exec(MIGRATE);
  }

  /** Opens once; a failed attempt may be tried again. */
  function ready() {
    opening ??= migrate().catch((error) => {
      opening = null;
      throw error;
    });
    return opening;
  }

  function reference(date: Date) {
    // The date follows India Standard Time, like the server's ticket numbers.
    const day = new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10).replaceAll('-', '');
    const suffix = Array.from(randomBytes(6), (byte) => ALPHABET[byte % ALPHABET.length]).join('');
    return `LOCAL-${day}-${suffix}`;
  }

  const byRequest = (id: string) =>
    db.first<Row>('SELECT * FROM local_complaints WHERE client_request_id = ?', [id]);

  async function photosOf(ref: string): Promise<Attachment[]> {
    const rows = await db.all<PhotoRow>(
      'SELECT * FROM local_photos WHERE local_ref = ? ORDER BY position',
      [ref],
    );
    return rows.map((p) => ({
      id: p.id,
      fileName: p.file_name,
      width: p.width,
      height: p.height,
      bytes: p.bytes,
      source: p.source,
      addedAt: p.added_at,
    }));
  }

  const complete = async (row: Row) => toComplaint(row, await photosOf(row.local_ref));

  async function get(id: string): Promise<Complaint> {
    await ready();
    const row = await db.first<Row>('SELECT * FROM local_complaints WHERE local_ref = ?', [id]);
    if (!row) throw new LocalStoreError(404, 'No such complaint on this device.');
    return complete(row);
  }

  async function submit(input: unknown, attached: unknown = []): Promise<Complaint> {
    await ready();
    return oneAtATime(() => save(input, attached));
  }

  async function save(input: unknown, attached: unknown): Promise<Complaint> {
    const result = validateComplaintInput(input);
    if (!result.ok) {
      throw new LocalStoreError(422, 'Some details need correcting.', result.errors);
    }
    // The web form's inline photo is refused rather than dropped without telling anyone.
    if (result.value.evidence) {
      throw new LocalStoreError(422, 'Photos on a phone are attached as files.');
    }
    const { clientRequestId, evidence: _evidence, consent: _consent, ...fields } = result.value;
    const already = await byRequest(clientRequestId);
    // A repeat of a saved report is answered even if its files have since gone.
    const photos = checkPhotos(attached, photoSize, !already);
    return write(clientRequestId, fields, result.value, photos);
  }

  async function write(
    clientRequestId: string,
    fields: { category: Complaint['category'] },
    value: object,
    photos: Attachment[],
  ): Promise<Complaint> {
    // Without photos the fingerprint is the same as the earlier app's, so its reports still match.
    const payload = await hash(JSON.stringify(photos.length ? { ...value, photos } : value));

    const replay = (row: Row) => {
      if (row.payload_hash === payload) return complete(row);
      throw new LocalStoreError(409, 'This report was already saved.', { ticketId: row.local_ref });
    };
    const existing = await byRequest(clientRequestId);
    if (existing) return replay(existing);

    const record = JSON.stringify({ ...fields, department: DEPARTMENTS[fields.category] });
    const created = now();
    for (let attempt = 0; ; attempt += 1) {
      const id = reference(created);
      try {
        // The complaint and its photos are saved together or not at all.
        await db.exec('BEGIN IMMEDIATE');
        try {
          await db.run(
            `INSERT INTO local_complaints
               (local_ref, client_request_id, payload_hash, created_at, record_json)
             VALUES (?, ?, ?, ?, ?)`,
            [id, clientRequestId, payload, created.toISOString(), record],
          );
          for (const [position, p] of photos.entries()) {
            await db.run(
              `INSERT INTO local_photos
                 (id, local_ref, position, file_name, width, height, bytes, source, added_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [p.id, id, position, p.fileName, p.width, p.height, p.bytes, p.source, p.addedAt],
            );
          }
          await db.exec('COMMIT');
        } catch (error) {
          await db.exec('ROLLBACK').catch(() => {});
          throw error;
        }
        // Success is reported only for a row that can be read back.
        return await get(id);
      } catch (error) {
        // Two taps can arrive together; the second finds the first one's row.
        const raced = await byRequest(clientRequestId);
        if (raced) return replay(raced);
        if (attempt >= 4) throw error;
      }
    }
  }

  async function list(cursor?: string): Promise<ComplaintPage> {
    await ready();
    const before = cursor === undefined ? Number.MAX_SAFE_INTEGER : Number(cursor);
    if (!Number.isSafeInteger(before) || before < 1) {
      throw new LocalStoreError(422, 'That page does not exist.');
    }
    const rows = await db.all<Row>(
      'SELECT * FROM local_complaints WHERE seq < ? ORDER BY seq DESC LIMIT ?',
      [before, PAGE_SIZE + 1],
    );
    const page = rows.slice(0, PAGE_SIZE);
    const items: Complaint[] = [];
    for (const row of page) items.push(await complete(row));
    return {
      items,
      nextCursor: rows.length > PAGE_SIZE ? String(page[page.length - 1]!.seq) : null,
    };
  }

  /** File names that saved complaints refer to. Those files must never be removed. */
  async function photoNames(): Promise<string[]> {
    await ready();
    const rows = await db.all<{ file_name: string }>('SELECT file_name FROM local_photos', []);
    return rows.map((row) => row.file_name);
  }

  return { submit, list, get, photoNames };
}
