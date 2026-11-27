/**
 * Android storage, in SQLite's key-value store. The language and the unfinished
 * report both survive closing the app.
 */
import Storage from 'expo-sqlite/kv-store';

import type { KeyValueStore } from './storage';

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
  };
}

function persistentStore(): KeyValueStore {
  // A storage failure must not stop reporting; memory covers the current run.
  const fallback = memoryStore();
  return {
    get(key) {
      try {
        return Storage.getItemSync(key) ?? fallback.get(key);
      } catch {
        return fallback.get(key);
      }
    },
    set(key, value) {
      fallback.set(key, value);
      try {
        Storage.setItemSync(key, value);
      } catch (error) {
        console.warn('Could not save a setting on this phone.', error);
      }
    },
    remove(key) {
      fallback.remove(key);
      try {
        Storage.removeItemSync(key);
      } catch (error) {
        console.warn('Could not remove a setting on this phone.', error);
      }
    },
  };
}

const persistent = persistentStore();

export const storage = { persistent, session: persistent };
