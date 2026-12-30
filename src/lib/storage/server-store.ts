import { parsePreferences } from "./schema";
import {
  ChangedElsewhereError,
  DifferentAccountError,
  LOGIN_HEADER,
  type PreferencesStore,
  type SavedPreferences,
} from "./types";

const API_PATH = "/api/preferences";

/** Browsers refuse `keepalive` requests with a body over 64 KB. */
const KEEPALIVE_LIMIT = 60_000;

interface ResponseBody {
  error?: string;
  preferences?: unknown;
  revision?: string | null;
}

function toSaved(body: ResponseBody): SavedPreferences {
  if (!body.preferences || !body.revision) return { preferences: null, revision: null };
  return { preferences: parsePreferences(body.preferences), revision: body.revision };
}

/** Keeps preferences in the database, through our own API. `login` is who this page is for. */
export function serverStore(login: string): PreferencesStore {
  async function request(init: RequestInit): Promise<ResponseBody> {
    const response = await fetch(API_PATH, {
      cache: "no-store",
      ...init,
      headers: { "Content-Type": "application/json", [LOGIN_HEADER]: login },
    });
    if (response.ok) return response.json();

    if (response.status === 409) {
      const body: ResponseBody = await response.json();
      if (body.error === "different-account") throw new DifferentAccountError();
      if (body.error === "changed-elsewhere") throw new ChangedElsewhereError(toSaved(body));
    }
    throw new Error(`Preferences request failed (${response.status})`);
  }

  return {
    async load() {
      return toSaved(await request({ method: "GET" }));
    },

    async save(preferences, revision, replaces) {
      const body = JSON.stringify({ revision, replaces, preferences });
      await request({
        method: "PUT",
        body,
        // Lets the request finish even if the page is closed.
        keepalive: new TextEncoder().encode(body).length < KEEPALIVE_LIMIT,
      });
    },

    async clear() {
      await request({ method: "DELETE" });
    },
  };
}
