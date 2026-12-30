import type { WorkData, WorkResponse } from "@/lib/types";

/** What /api/work sends while it reads GitHub: one JSON object per line. */

export interface Progress {
  open: number;
  finished: number;
}

/** What GitHub did not answer, so the browser keeps what it saved earlier. */
export interface Gaps {
  /** Open work can be missing from the list. */
  open: boolean;
  /** Merged and closed work can be missing from the list. */
  finished: boolean;
  /** Issues named only in a pull request's text ("Fixes #12") can be missing. */
  links: boolean;
}

export interface WorkResult {
  /** "changes": all open work, but only the finished work that changed. */
  mode: "full" | "changes";
  data: WorkData;
  /** Left out when nothing is missing. */
  gaps?: Gaps;
}

export type Failure = Extract<WorkResponse, { ok: false }>;

export type SyncEvent =
  | ({ type: "progress" } & Progress)
  | ({ type: "result" } & WorkResult)
  | { type: "error"; error: Failure["error"]; retryAt?: string };
