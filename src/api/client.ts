/** The only module that talks to the server. Screens never call fetch directly. */
import type { Attachment } from '@shared/attachment';
import type { Complaint, ComplaintInput, ComplaintPage } from '@shared/complaint';

import { ApiError } from '@/api/api-error';
import { BASE_URL } from '@/api/base-url';
import { createId } from '@/platform/id';
import { storage } from '@/platform/storage';

const REPORTER_KEY = 'bolonagrik.reporter';

export { ApiError };

function reporterId(): string {
  let id = storage.persistent.get(REPORTER_KEY);
  if (!id) {
    id = createId();
    storage.persistent.set(REPORTER_KEY, id);
  }
  return id;
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      ...init,
      signal: controller.signal,
      headers: { 'X-Reporter-Id': reporterId(), ...init.headers },
    });
  } catch {
    throw new ApiError(0, 'The server could not be reached. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  throw new ApiError(
    response.status,
    body?.error?.message ?? `The request failed (${response.status}).`,
    body?.error?.details,
  );
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init);
  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(response.status, 'The server sent an unreadable reply.');
  }
}

export const api = {
  /** Safe to retry: the same clientRequestId never creates a second ticket. */
  /** The second argument is for photos kept on a phone; the web form sends its photo inside the input. */
  submit: (input: ComplaintInput, _photos?: Attachment[]) =>
    json<Complaint>('/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),

  list: (cursor?: string) =>
    json<ComplaintPage>(`/complaints?limit=10${cursor ? `&cursor=${cursor}` : ''}`),

  get: (ticketId: string) => json<Complaint>(`/complaints/${encodeURIComponent(ticketId)}`),

  /** Fetched with the reporter header, so it is returned as a data URL. */
  async evidence(ticketId: string): Promise<string> {
    const response = await request(`/complaints/${encodeURIComponent(ticketId)}/evidence`);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new ApiError(0, 'The photo could not be read.'));
      reader.readAsDataURL(blob);
    });
  },
};
