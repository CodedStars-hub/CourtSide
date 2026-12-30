import type { Preferences } from "@/lib/types";
import type { Revision } from "./revision";

/** What a store holds. Both are null when nothing is saved, or it was deleted. */
export interface SavedPreferences {
  preferences: Preferences | null;
  revision: Revision;
}

/** Somewhere to keep one person's preferences. Every method rejects if it fails. */
export interface PreferencesStore {
  load(): Promise<SavedPreferences>;
  /**
   * Saves only if the stored revision is one of `replaces`. Otherwise it changes
   * nothing and rejects with ChangedElsewhereError. See revision.ts.
   */
  save(preferences: Preferences, revision: string, replaces: Revision[]): Promise<void>;
  clear(): Promise<void>;
}

/** Another window or device saved or deleted something we had not seen. */
export class ChangedElsewhereError extends Error {
  constructor(readonly current: SavedPreferences) {
    super("The preferences were changed elsewhere");
  }
}

/** Another tab signed in as someone else, so this page belongs to the wrong person. */
export class DifferentAccountError extends Error {
  constructor() {
    super("A different account is signed in");
  }
}

/** Every request to /api/preferences says whose page it comes from. */
export const LOGIN_HEADER = "X-Courtside-Login";
