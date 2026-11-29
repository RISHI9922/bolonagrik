/**
 * Android keeps complaints on the phone: no server, no computer and no cable.
 * Same four calls as the web client, so the screens do not change.
 */
import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';

import { createLocalRepository, LocalStoreError } from '@/local/repository';
import type { SqlDatabase } from '@/local/repository';
import { photoSize } from '@/platform/attachments';

import { ApiError } from './api-error';
import type { api as ServerApi } from './client';

export { ApiError };

function openDatabase(): SqlDatabase {
  let db: SQLite.SQLiteDatabase | null = null;
  // Opened on first use, so a storage fault shows as a message, not a crash.
  const open = () => (db ??= SQLite.openDatabaseSync('bolonagrik.db'));
  return {
    exec: async (sql) => open().execAsync(sql),
    run: async (sql, params) => {
      await open().runAsync(sql, params);
    },
    first: async (sql, params) => open().getFirstAsync(sql, params),
    all: async (sql, params) => open().getAllAsync(sql, params),
  };
}

const repository = createLocalRepository(openDatabase(), {
  randomBytes: (count) => Crypto.getRandomValues(new Uint8Array(count)),
  hash: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  photoSize,
});

/** File names of photos that belong to saved complaints. */
export const savedPhotoNames = () => repository.photoNames();

async function guarded<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof LocalStoreError) {
      throw new ApiError(error.status, error.message, error.details);
    }
    console.warn('Local storage failed.', error);
    throw new ApiError(0, 'This phone’s storage could not be read or written.');
  }
}

export const api: typeof ServerApi = {
  /** Safe to retry: the same clientRequestId never creates a second record. */
  submit: (input, photos) => guarded(() => repository.submit(input, photos)),
  list: (cursor) => guarded(() => repository.list(cursor)),
  get: (id) => guarded(() => repository.get(id)),
  evidence: () => Promise.reject(new ApiError(404, 'No photo is saved on this phone.')),
};
