import type { WorkData } from "@/lib/types";
import type { Failure, Progress } from "./events";
import { newest, type SavedWork } from "./saved-work";
import { syncWork, type SyncOutcome, type SyncTools } from "./sync-work";
import type { joinTabs, TabMessage } from "./tabs";

const SYNC_EVERY_MS = 2 * 60_000;
const MIN_GAP_MS = 15_000;
/** GitHub can take a few seconds to show what was just done there. */
const SECOND_LOOK_MS = 20_000;
/** Gives a sign-out in another tab time to finish. */
const AFTER_CLEAR_MS = 3_000;
const HOUR_MS = 60 * 60_000;

export interface SyncState {
  /** The last good data. Kept when a sync fails. */
  data: WorkData | null;
  failure: Failure | null;
  /** True during the first sync and after refresh(), not for quiet ones. */
  isLoading: boolean;
  /** Only while the very first read runs. */
  progress: Progress | null;
}

export const FIRST_STATE: SyncState = {
  data: null,
  failure: null,
  isLoading: true,
  progress: null,
};

export interface SyncerOptions {
  login: string;
  tools: SyncTools & { joinTabs: typeof joinTabs };
  onChange: (state: SyncState) => void;
  onOtherAccount: (login: string) => void;
  /** After each sync from GitHub that worked for this account. */
  onSynced?: () => void;
}

/** Decides when to sync, and tells the screens what to show. Knows nothing about React. */
export class Syncer {
  private state = FIRST_STATE;
  private saved: SavedWork | null = null;
  private running: AbortController | null = null;
  private lastSyncAt = 0;
  private retryAt = 0;
  private isStopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private tabs: ReturnType<typeof joinTabs>;

  constructor(private options: SyncerOptions) {
    this.tabs = options.tools.joinTabs((message) => this.onMessage(message));
  }

  /** Shows the saved work at once, then syncs. */
  async start(): Promise<void> {
    const { login, tools } = this.options;
    await this.showStored();
    if (this.isStopped) return;
    await Promise.all([this.sync(), tools.store.deleteOthers(login)]);
  }

  stop(): void {
    this.isStopped = true;
    this.running?.abort();
    clearTimeout(this.timer);
    this.tabs.close();
  }

  /** The person asked for it, so it always runs. */
  refresh(): void {
    this.update({ isLoading: true });
    void this.sync();
  }

  /** Call when the tab is shown again. */
  returned(): void {
    if (this.age() >= MIN_GAP_MS) this.syncQuietly();
    this.later(SECOND_LOOK_MS, () => this.syncQuietly());
  }

  /** Call when the tab is hidden. */
  left(): void {
    clearTimeout(this.timer);
  }

  /** Call often while the tab is visible. */
  tick(): void {
    if (this.age() >= SYNC_EVERY_MS) this.syncQuietly();
  }

  private age(): number {
    return this.options.tools.clock() - this.lastSyncAt;
  }

  private later(ms: number, work: () => void): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(work, ms);
  }

  private syncQuietly(): void {
    const wait = this.retryAt - this.options.tools.clock();
    // GitHub's limits last an hour at most. A longer wait means this computer's clock is wrong.
    if (wait > 0 && wait <= HOUR_MS) return;
    void this.sync();
  }

  private async sync(): Promise<void> {
    if (this.running || this.isStopped) return;
    const mine = new AbortController();
    this.running = mine;
    const outcome = await syncWork(this.options.login, this.saved, this.options.tools, {
      signal: mine.signal,
      onProgress: (progress) => {
        if (this.running === mine && !this.state.data) this.update({ progress });
      },
    });
    // Stopped, or replaced after a sign-out in another tab.
    if (this.running !== mine || this.isStopped) return;
    this.running = null;
    this.lastSyncAt = this.options.tools.clock();
    this.finish(outcome);
  }

  private finish(outcome: SyncOutcome): void {
    const done = { isLoading: false, progress: null };
    switch (outcome.kind) {
      case "synced":
        this.show(outcome.saved);
        this.update(done);
        if (outcome.isShared) return;
        this.options.onSynced?.();
        this.tabs.tell("saved");
        return;
      case "failed":
        this.retryAt = Date.parse(outcome.failure.retryAt ?? "") || 0;
        this.update({ ...done, failure: outcome.failure });
        return;
      case "other-account":
        this.options.onOtherAccount(outcome.login);
        // Seen only if starting again did not help.
        this.update({ ...done, failure: { ok: false, error: "signed-out" } });
        return;
      case "stopped":
        this.update(done);
    }
  }

  private onMessage(message: TabMessage): void {
    if (message === "saved") {
      void this.showStored().then((isNew) => {
        if (isNew) this.lastSyncAt = this.options.tools.clock();
      });
      return;
    }
    this.running?.abort();
    this.running = null;
    this.saved = null;
    this.update(FIRST_STATE);
    // Still signed in means only the saved copy was deleted, so read it again.
    this.later(AFTER_CLEAR_MS, () => void this.sync());
  }

  /** True if storage had something newer than what this tab shows. */
  private async showStored(): Promise<boolean> {
    const { saved } = await this.options.tools.store.read(this.options.login);
    if (!saved || this.isStopped || newest(this.saved, saved) === this.saved) return false;
    this.show(saved);
    return true;
  }

  private show(saved: SavedWork): void {
    this.saved = saved;
    this.retryAt = 0;
    this.update({ data: saved.data, failure: null, progress: null });
  }

  private update(change: Partial<SyncState>): void {
    if (this.isStopped) return;
    this.state = { ...this.state, ...change };
    this.options.onChange(this.state);
  }
}
