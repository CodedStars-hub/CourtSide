import type { WorkData, WorkItem } from "@/lib/types";
import type { WorkResult } from "./events";
import { SAVED_VERSION, type SavedWork } from "./saved-work";
import type { WorkStore } from "./store";

/** Invented data for tests. */

export const ME = "octo-student";
export const T1 = "2027-01-20T10:00:00.000Z";
export const T2 = "2027-01-20T12:00:00.000Z";

export function workData(items: WorkItem[], extra: Partial<WorkData> = {}): WorkData {
  return {
    me: { login: ME, avatarUrl: null },
    items,
    fetchedAt: T1,
    warnings: [],
    followUpDays: {},
    ...extra,
  };
}

export function savedWork(items: WorkItem[], extra: Partial<SavedWork> = {}): SavedWork {
  return {
    version: SAVED_VERSION,
    login: ME,
    data: workData(items),
    syncedAt: T1,
    fullSyncAt: T1,
    ...extra,
  };
}

export function changes(items: WorkItem[], extra: Partial<WorkResult> = {}): WorkResult {
  return { mode: "changes", data: workData(items, { fetchedAt: T2 }), ...extra };
}

/** Works like the browser's storage, but in memory. */
export function memoryStore(first: SavedWork | null = null) {
  const people = new Map<string, SavedWork>(first ? [[first.login, first]] : []);
  let clears = 0;
  const store: WorkStore = {
    read: async (login) => ({ saved: people.get(login) ?? null, clears }),
    write: async (saved, seen) => {
      if (seen !== clears) return "cleared";
      people.set(saved.login, saved);
      return "saved";
    },
    deleteOthers: async (login) => {
      for (const key of people.keys()) if (key !== login) people.delete(key);
    },
    clear: async () => {
      people.clear();
      clears++;
    },
  };
  return { store, people };
}

/** Storage that is blocked or full. */
export const brokenStore: WorkStore = {
  read: async () => ({ saved: null, clears: null }),
  write: async () => "failed",
  deleteOthers: async () => {},
  clear: async () => {},
};
