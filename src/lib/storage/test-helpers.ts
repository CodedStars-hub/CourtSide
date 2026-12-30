import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Preferences } from "@/lib/types";
import type { Revision } from "./revision";
import { ChangedElsewhereError, type PreferencesStore } from "./types";

/** Used by tests only. Every field differs from its default. */
export const samplePreferences: Preferences = {
  joinedPrograms: ["gsoc-27", "swoc-7"],
  programOverrides: { "swoc-7": { "acme/app#1": "include", "acme/app#2": "exclude" } },
  snoozes: {
    "acme/app#3": { until: "2027-01-05T00:00:00Z" },
    "acme/app#4": { untilChangeSince: "2027-01-01T09:30:00Z" },
  },
  notMyTurn: { "acme/app#5": "2027-01-02T10:00:00Z" },
  savedViews: [
    { name: "Waiting a week", query: "waiting=7" },
    { name: "Everything", query: "" },
  ],
  followUpDays: { "acme/app": 5 },
  followUpsSent: { "acme/app#6": 2 },
  lastVisitAt: "2027-01-03T08:00:00Z",
  tourDone: true,
};

/** An empty in-memory database with the real migrations applied. */
export async function createTestDatabase() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "drizzle" });
  return { client, db };
}

interface MemoryStore extends PreferencesStore {
  saved: Preferences | null;
  revision: Revision;
  failing: boolean;
  saveCount: number;
}

/** A store in memory. Set `failing` to make every call reject. */
export function memoryStore(saved: Preferences | null = null): MemoryStore {
  function check() {
    if (store.failing) throw new Error("The store failed");
  }
  const store: MemoryStore = {
    saved,
    revision: saved ? "first" : null,
    failing: false,
    saveCount: 0,
    async load() {
      check();
      return { preferences: store.saved, revision: store.revision };
    },
    async save(preferences, revision, replaces) {
      check();
      if (!replaces.includes(store.revision)) {
        throw new ChangedElsewhereError({ preferences: store.saved, revision: store.revision });
      }
      store.saveCount += 1;
      store.saved = preferences;
      store.revision = revision;
    },
    async clear() {
      check();
      store.saved = null;
      store.revision = null;
    },
  };
  return store;
}
