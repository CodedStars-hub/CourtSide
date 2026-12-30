import { parsePreferences } from "./schema";
import { ChangedElsewhereError, type PreferencesStore, type SavedPreferences } from "./types";

/** Contains a space, so it can never be the same as a real GitHub login. */
export const DEMO_SCOPE = "demo mode";

/** Raise the version if the saved shape changes in a way that cannot be read. */
const KEY_PREFIX = "courtside:preferences:v1:";

export const browserKey = (scope: string) => KEY_PREFIX + scope.toLowerCase();

/** Reading `localStorage` throws when the browser blocks storage. */
function getStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key: string): SavedPreferences {
  try {
    const saved = JSON.parse(getStorage()?.getItem(key) ?? "null");
    if (typeof saved?.revision === "string") {
      return { revision: saved.revision, preferences: parsePreferences(saved.preferences) };
    }
  } catch {
    // Blocked or damaged: the same as nothing saved.
  }
  return { revision: null, preferences: null };
}

/** Keeps preferences in this browser. `scope` is a GitHub login or DEMO_SCOPE. */
export function browserStore(scope: string): PreferencesStore {
  const key = browserKey(scope);

  return {
    async load() {
      return read(key);
    },

    // There is no `await` here, so this still works while the page is closing.
    async save(preferences, revision, replaces) {
      const storage = getStorage();
      if (!storage) throw new Error("Browser storage is not available");
      const current = read(key);
      if (!replaces.includes(current.revision)) throw new ChangedElsewhereError(current);
      storage.setItem(key, JSON.stringify({ revision, preferences })); // Throws when full.
    },

    async clear() {
      getStorage()?.removeItem(key);
    },
  };
}
