/** All SQL lives here. Every query is parameterised and scoped to one reporter. */
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync } from 'node:fs';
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
  return {
    ...JSON.parse(row.record_json),
    ticketId: row.ticket_id,
    createdAt: row.created_at,
    status: row.status,
    hasEvidence: row.evidence_type !== null,
  };
}

export function openRepository(file: string, now: () => Date = () => new Date()) {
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

  return {
    create(reporterId: string, input: ComplaintInput): CreateResult {
      const reporter = sha256(reporterId);
      const payloadHash = sha256(JSON.stringify(input));
      const { clientRequestId, evidence, consent: _consent, ...fields } = input;

      const existing = findByRequest.get(reporter, clientRequestId) as unknown as Row | undefined;
      if (existing) {
        return existing.payload_hash === payloadHash
          ? { outcome: 'replayed', complaint: toComplaint(existing) }
          : { outcome: 'conflict', ticketId: existing.ticket_id };
      }

      const record = JSON.stringify({ ...fields, department: DEPARTMENTS[fields.category] });
      const created = now();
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
            evidence ? Buffer.from(evidence.base64, 'base64') : null,
          );
          return { outcome: 'created', complaint: this.get(reporterId, ticketId)! };
        } catch (error) {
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

    ping(): boolean {
      return db.prepare('SELECT 1 AS ok').get()?.ok === 1;
    },

    close() {
      db.close();
    },
  };
}

export type Repository = ReturnType<typeof openRepository>;
