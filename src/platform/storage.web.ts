import type { KeyValueStore } from './storage';

/** Browser storage can throw (private mode, blocked site data), so every call is guarded. */
function webStore(area: () => Storage): KeyValueStore {
  const memory = new Map<string, string>();
  return {
    get(key) {
      try {
        return area().getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    set(key, value) {
      memory.set(key, value);
      try {
        area().setItem(key, value);
      } catch {
        // The in-memory copy keeps the current visit working.
      }
    },
    remove(key) {
      memory.delete(key);
      try {
        area().removeItem(key);
      } catch {
        // Nothing to remove if storage is unavailable.
      }
    },
  };
}

export const storage = {
  persistent: webStore(() => window.localStorage),
  session: webStore(() => window.sessionStorage),
};
