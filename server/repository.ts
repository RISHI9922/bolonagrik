/** All SQL lives here. Every query is parameterised and scoped to one reporter. */
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync, statfsSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { DEPARTMENTS } from '../shared/complaint.ts';
import type { Complaint, ComplaintInput, ComplaintPage, EvidenceType } from '../shared/complaint.ts';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS complaints (
  seq                INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id          TEXT NOT NULL UNIQUE,
  reporter_hash      TEXT NOT NULL,
  client_request_id  TEXT NOT NULL,
  payload_hash       TEXT NOT NULL,
  created_at         TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('recorded')),
  record_json        TEXT NOT NULL,
  evidence_type      TEXT,
  evidence           BLOB,
  UNIQUE (reporter_hash, client_request_id)
);
CREATE INDEX IF NOT EXISTS complaints_by_reporter ON complaints (reporter_hash, seq DESC);
`;

/** Crockford-style alphabet: no I, L, O or U, so IDs can be read aloud. */
const ID_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const TICKET_PATTERN = /^BN-\d{8}-[0-9A-HJKMNP-TV-Z]{6}$/;

export function newTicketId(date: Date): string {
  // Date part follows India Standard Time, where the users are.
  const day = new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10).replaceAll('-', '');
  const suffix = Array.from({ length: 6 }, () => ID_ALPHABET[randomInt(ID_ALPHABET.length)]).join('');
  return `BN-${day}-${suffix}`;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export type CreateResult =
  | { outcome: 'created' | 'replayed'; complaint: Complaint }
  | { outcome: 'conflict'; ticketId: string };

interface Row {
  seq: number;
  ticket_id: string;
  created_at: string;
  status: 'recorded';
  record_json: string;
  evidence_type: string | null;
  payload_hash: string;
}

const COLUMNS = 'seq, ticket_id, created_at, status, record_json, evidence_type, payload_hash';

function toComplaint(row: Row): Complaint {
  const { consent: _kept, ...record } = JSON.parse(row.record_json);
  return {
    ...record,
    ticketId: row.ticket_id,
    createdAt: row.created_at,
    status: row.status,
    hasEvidence: row.evidence_type !== null,
  };
}

export interface StorageLimits {
  /** Largest size the database may grow to. */
  maxBytes?: number;
  /** Free disk space that must remain for new reports to be accepted. */
  minFreeBytes?: number;
}

/** A report could not be stored because there is no room. Saved reports remain readable. */
export class StorageFullError extends Error {
  constructor() {
    super('No storage space for new reports.');
    this.name = 'StorageFullError';
  }
}

const SQLITE_FULL = 13;
/** Room for a text report and its index entries. */
const SMALL_REPORT_BYTES = 16_384;
/** How long health stays degraded after a report was refused for lack of room. */
const REFUSAL_MEMORY_MS = 60_000;

export function openRepository(
  file: string,
  now: () => Date = () => new Date(),
  { maxBytes = 512 * 1024 * 1024, minFreeBytes = 64 * 1024 * 1024 }: StorageLimits = {},
) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 3000;');
  db.exec(SCHEMA);

  const findByRequest = db.prepare(
    `SELECT ${COLUMNS} FROM complaints WHERE reporter_hash = ? AND client_request_id = ?`,
  );
  const findByTicket = db.prepare(
    `SELECT ${COLUMNS} FROM complaints WHERE reporter_hash = ? AND ticket_id = ?`,
  );
  const findEvidence = db.prepare(
    'SELECT evidence_type, evidence FROM complaints WHERE reporter_hash = ? AND ticket_id = ?',
  );
  const listPage = db.prepare(
    `SELECT ${COLUMNS} FROM complaints WHERE reporter_hash = ? AND seq < ? ORDER BY seq DESC LIMIT ?`,
  );
  const insert = db.prepare(
    `INSERT INTO complaints (ticket_id, reporter_hash, client_request_id, payload_hash,
       created_at, status, record_json, evidence_type, evidence)
     VALUES (?, ?, ?, ?, ?, 'recorded', ?, ?, ?)`,
  );

  const pageCount = db.prepare('PRAGMA page_count');
  const pageSize = db.prepare('PRAGMA page_size').get()!.page_size as number;
  let refusedAt = -Infinity;

  function hasRoom(bytes: number): boolean {
    if ((pageCount.get()!.page_count as number) * pageSize + bytes > maxBytes) return false;
    if (file === ':memory:') return true;
    const disk = statfsSync(dirname(file));
    // A write passes through the log as well as the database, so allow for it twice.
    return disk.bavail * disk.bsize >= minFreeBytes + 2 * bytes;
  }

  function refuse(): never {
    refusedAt = Date.now();
    throw new StorageFullError();
  }

  const ping = () => db.prepare('SELECT 1 AS ok').get()?.ok === 1;

  return {
    create(reporterId: string, input: ComplaintInput): CreateResult {
      const reporter = sha256(reporterId);
      const payloadHash = sha256(JSON.stringify(input));
      const { clientRequestId, evidence, consent, ...fields } = input;

      const existing = findByRequest.get(reporter, clientRequestId) as unknown as Row | undefined;
      if (existing) {
        return existing.payload_hash === payloadHash
          ? { outcome: 'replayed', complaint: toComplaint(existing) }
          : { outcome: 'conflict', ticketId: existing.ticket_id };
      }

      const created = now();
      // What the citizen confirmed, kept with the report. It is not returned by the API.
      const record = JSON.stringify({
        ...fields,
        department: DEPARTMENTS[fields.category],
        consent: { ...consent, receivedAt: created.toISOString() },
      });
      const photo = evidence ? Buffer.from(evidence.base64, 'base64') : null;
      if (!hasRoom(SMALL_REPORT_BYTES + Buffer.byteLength(record) + (photo?.length ?? 0))) refuse();
      for (let attempt = 0; ; attempt += 1) {
        const ticketId = newTicketId(created);
        try {
          insert.run(
            ticketId,
            reporter,
            clientRequestId,
            payloadHash,
            created.toISOString(),
            record,
            evidence?.mimeType ?? null,
            photo,
          );
          return { outcome: 'created', complaint: this.get(reporterId, ticketId)! };
        } catch (error) {
          if ((error as { errcode?: number }).errcode === SQLITE_FULL) refuse();
          // Retry only the (very unlikely) ticket ID collision.
          if (attempt >= 4 || !String(error).includes('complaints.ticket_id')) throw error;
        }
      }
    },

    get(reporterId: string, ticketId: string): Complaint | null {
      const row = findByTicket.get(sha256(reporterId), ticketId) as unknown as Row | undefined;
      return row ? toComplaint(row) : null;
    },

    list(reporterId: string, limit: number, cursor: number | null): ComplaintPage {
      const rows = listPage.all(
        sha256(reporterId),
        cursor ?? Number.MAX_SAFE_INTEGER,
        limit + 1,
      ) as unknown as Row[];
      const page = rows.slice(0, limit);
      return {
        items: page.map(toComplaint),
        nextCursor: rows.length > limit ? String(page.at(-1)!.seq) : null,
      };
    },

    evidence(reporterId: string, ticketId: string) {
      const row = findEvidence.get(sha256(reporterId), ticketId) as
        | { evidence_type: EvidenceType | null; evidence: Uint8Array | null }
        | undefined;
      return row?.evidence_type && row.evidence
        ? { mimeType: row.evidence_type, bytes: row.evidence }
        : null;
    },

    ping,

    /** Readable and able to accept another report are reported separately. */
    health(): { database: boolean; writable: boolean } {
      const database = ping();
      const recentlyRefused = Date.now() - refusedAt < REFUSAL_MEMORY_MS;
      return { database, writable: database && !recentlyRefused && hasRoom(SMALL_REPORT_BYTES) };
    },

    close() {
      db.close();
    },
  };
}

export type Repository = ReturnType<typeof openRepository>;
