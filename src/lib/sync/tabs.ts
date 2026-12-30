/** How tabs of this app work together. Both parts are optional in older browsers. */

const NAME = "courtside-sync";

/** "saved": there is a newer copy to show. "cleared": someone signed out. */
export type TabMessage = "saved" | "cleared";

export interface Tabs {
  /** Reaches every other tab, but not this one. */
  tell(message: TabMessage): void;
  close(): void;
}

export function joinTabs(onMessage: (message: TabMessage) => void): Tabs {
  if (typeof BroadcastChannel === "undefined") return { tell() {}, close() {} };
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = (event: MessageEvent<TabMessage>) => onMessage(event.data);
  return {
    tell: (message) => channel.postMessage(message),
    close: () => channel.close(),
  };
}

/** Runs `work` when no other tab is syncing. Rejects if `signal` stops the waiting. */
export async function withSyncLock<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return work();
  // The browser frees the lock by itself when a tab closes.
  return navigator.locks.request(NAME, { signal }, work);
}
