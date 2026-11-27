/**
 * Complaints saved on the phone itself. Nothing here sends anything anywhere.
 * It talks to a four-method database, so the same code is tested in Node.
 */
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

export const SCHEMA_VERSION = 1;
export const PAGE_SIZE = 10;
export const LOCAL_REFERENCE = /^LOCAL-\d{8}-[0-9A-HJKMNP-TV-Z]{6}$/;

/** No I, L, O or U, so a reference can be read aloud. 32 letters: no byte bias. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const CREATE = `
BEGIN;
CREATE TABLE IF NOT EXISTS local_complaints (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  local_ref         TEXT NOT NULL UNIQUE,
  client_request_id TEXT NOT NULL UNIQUE,
  payload_hash      TEXT NOT NULL,
  created_at        TEXT NOT NULL,
  record_json       TEXT NOT NULL
);
PRAGMA user_version = ${SCHEMA_VERSION};
COMMIT;`;

interface Row {
  seq: number;
  local_ref: string;
  payload_hash: string;
  created_at: string;
  record_json: string;
}

const toComplaint = (row: Row): Complaint => ({
  ...JSON.parse(row.record_json),
  ticketId: row.local_ref,
  createdAt: row.created_at,
  status: 'recorded',
  hasEvidence: false,
});

export function createLocalRepository(db: SqlDatabase, dependencies: LocalDependencies) {
  const { randomBytes, hash, now = () => new Date() } = dependencies;
  let opening: Promise<void> | null = null;

  async function migrate() {
    await db.exec('PRAGMA journal_mode = WAL');
    const row = await db.first<{ user_version: number }>('PRAGMA user_version', []);
    const version = row?.user_version ?? 0;
    // Never touch a database written by a newer app.
    if (version > SCHEMA_VERSION) throw new LocalStoreError(0, 'This data is from a newer app.');
    if (version === 0) await db.exec(CREATE);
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

  async function get(id: string): Promise<Complaint> {
    await ready();
    const row = await db.first<Row>('SELECT * FROM local_complaints WHERE local_ref = ?', [id]);
    if (!row) throw new LocalStoreError(404, 'No such complaint on this device.');
    return toComplaint(row);
  }

  async function submit(input: unknown): Promise<Complaint> {
    await ready();
    const result = validateComplaintInput(input);
    if (!result.ok) {
      throw new LocalStoreError(422, 'Some details need correcting.', result.errors);
    }
    // A photo is refused rather than dropped without telling anyone.
    if (result.value.evidence) {
      throw new LocalStoreError(422, 'Photos cannot be saved on this phone yet.');
    }
    const { clientRequestId, evidence: _evidence, consent: _consent, ...fields } = result.value;
    const payload = await hash(JSON.stringify(result.value));

    const replay = (row: Row) => {
      if (row.payload_hash === payload) return toComplaint(row);
      throw new LocalStoreError(409, 'This report was already saved.', { ticketId: row.local_ref });
    };
    const existing = await byRequest(clientRequestId);
    if (existing) return replay(existing);

    const record = JSON.stringify({ ...fields, department: DEPARTMENTS[fields.category] });
    const created = now();
    for (let attempt = 0; ; attempt += 1) {
      const id = reference(created);
      try {
        await db.run(
          `INSERT INTO local_complaints
             (local_ref, client_request_id, payload_hash, created_at, record_json)
           VALUES (?, ?, ?, ?, ?)`,
          [id, clientRequestId, payload, created.toISOString(), record],
        );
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
    return {
      items: page.map(toComplaint),
      nextCursor: rows.length > PAGE_SIZE ? String(page[page.length - 1]!.seq) : null,
    };
  }

  return { submit, list, get };
}
