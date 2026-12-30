import type { Failure, Progress } from "./events";
import { mergeWork } from "./merge";
import type { requestWork } from "./request-work";
import { newest, nextSince, type SavedWork } from "./saved-work";
import type { WorkStore } from "./store";
import type { withSyncLock } from "./tabs";

/** What a sync needs from the browser. Replaced in tests. */
export interface SyncTools {
  store: WorkStore;
  request: typeof requestWork;
  withLock: typeof withSyncLock;
  clock: () => number;
}

export type SyncOutcome =
  /** `isShared`: another tab read it, so there is nothing to tell. */
  | { kind: "synced"; saved: SavedWork; isShared: boolean }
  | { kind: "failed"; failure: Failure }
  /** The sign-in cookie now belongs to someone else. */
  | { kind: "other-account"; login: string }
  /** Stopped halfway, or the saved work was cleared. Nothing was saved. */
  | { kind: "stopped" };

/**
 * One sync: read what changed, merge it into the last complete copy, save that.
 * Until the last step nothing saved changes, so a failure costs nothing.
 */
export async function syncWork(
  login: string,
  /** What this tab shows. Used when storage does not work. */
  known: SavedWork | null,
  { store, request, withLock, clock }: SyncTools,
  options: { signal: AbortSignal; onProgress: (progress: Progress) => void },
): Promise<SyncOutcome> {
  const { signal } = options;
  try {
    const beforeWaiting = await store.read(login);
    return await withLock(signal, async (): Promise<SyncOutcome> => {
      const { saved: stored, clears } = await store.read(login);
      // Another tab finished a sync while this one waited, so its copy is new enough.
      if (stored && stored.data.fetchedAt !== beforeWaiting.saved?.data.fetchedAt) {
        return { kind: "synced", saved: stored, isShared: true };
      }

      const base = newest(stored, known);
      const answer = await request(nextSince(base, clock()), options);
      if (signal.aborted) return { kind: "stopped" };
      if (!answer.ok) return { kind: "failed", failure: answer };
      if (answer.data.me.login !== login) {
        return { kind: "other-account", login: answer.data.me.login };
      }

      const saved = mergeWork(base, answer);
      const written = await store.write(saved, clears);
      if (written === "cleared" || signal.aborted) return { kind: "stopped" };
      return { kind: "synced", saved, isShared: false };
    });
  } catch {
    // Only waiting for the lock can throw, when it is stopped or not allowed.
    if (signal.aborted) return { kind: "stopped" };
    return { kind: "failed", failure: { ok: false, error: "github-down" } };
  }
}
