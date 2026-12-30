import type { WorkData } from "@/lib/types";
import { toGithubError, type GithubError } from "./errors";

const FRESH_MS = 2 * 60 * 1000;
/** Even the Refresh button cannot ask GitHub more often than this. */
const REFRESH_EVERY_MS = 15 * 1000;
/** After this, a person's data is deleted from memory, even if nobody visits. */
const KEEP_MS = 30 * 60 * 1000;
const MAX_USERS = 200;

interface Entry {
  data: WorkData | null;
  /** When `data` was fetched. Decides when it is deleted. */
  dataAt: number;
  /** The last failure, until a load works again. */
  error: GithubError | null;
  /** When the last load finished, whether it worked or not. */
  loadedAt: number;
  /** Set while loading, so two tabs share one load. */
  loading: Promise<WorkData> | null;
}

/**
 * Remembers each person's work in this server's memory. It is lost on restart,
 * which is fine: GitHub always has the truth. Several servers may each load
 * once, which is also fine.
 */
export class WorkCache {
  private entries = new Map<number, Entry>();

  constructor(private clock: () => number = Date.now) {}

  /** How many people are remembered. */
  get size(): number {
    return this.entries.size;
  }

  /** `load` gets the last good data. Throws a GithubError only if there is none to show. */
  async get(
    userId: number,
    load: (previous: WorkData | null) => Promise<WorkData>,
    refresh = false,
  ): Promise<WorkData> {
    this.deleteExpired();
    const entry = this.entryFor(userId);
    if (entry.loading) return entry.loading;
    if (this.canReuse(entry, refresh)) return this.answer(entry);

    entry.loading = this.load(userId, entry, load);
    try {
      return await entry.loading;
    } finally {
      entry.loading = null;
    }
  }

  /** Someone who signed in again after a rename must not see data under the old login. */
  forgetIfRenamed(userId: number, login: string): void {
    const data = this.entries.get(userId)?.data;
    if (data && data.me.login !== login) this.forget(userId);
  }

  forget(userId: number): void {
    this.entries.delete(userId);
  }

  private entryFor(userId: number): Entry {
    const entry = this.entries.get(userId) ?? {
      data: null,
      dataAt: 0,
      error: null,
      loadedAt: 0,
      loading: null,
    };
    // Adding it again moves it to the end, so the first one is the least used.
    this.entries.delete(userId);
    this.entries.set(userId, entry);
    if (this.entries.size > MAX_USERS) this.entries.delete(this.entries.keys().next().value!);
    return entry;
  }

  private deleteExpired(): void {
    const now = this.clock();
    for (const [userId, entry] of this.entries) {
      if (now - entry.dataAt >= KEEP_MS) entry.data = null;
      if (!entry.data && !entry.loading && now - entry.loadedAt >= KEEP_MS) this.forget(userId);
    }
  }

  private canReuse(entry: Entry, refresh: boolean): boolean {
    if (!entry.data && !entry.error) return false;
    const now = this.clock();
    if (entry.error?.retryAt && now < Date.parse(entry.error.retryAt)) return true;
    // After a failure or with gaps, try again sooner than usual.
    const hasProblem = entry.error !== null || (entry.data?.warnings.length ?? 0) > 0;
    return now - entry.loadedAt < (refresh || hasProblem ? REFRESH_EVERY_MS : FRESH_MS);
  }

  private async load(
    userId: number,
    entry: Entry,
    load: (previous: WorkData | null) => Promise<WorkData>,
  ): Promise<WorkData> {
    const previous = entry.data;
    try {
      const data = await load(previous);
      // Data with gaps can contain parts of the previous data, so it must be
      // deleted when those would have been.
      const hasOldParts = previous !== null && data.warnings.length > 0;
      if (!hasOldParts) entry.dataAt = this.clock();
      entry.data = data;
      entry.error = null;
      // The extra second makes sure the data has expired when the timer runs.
      // unref: a waiting timer must not keep the server from stopping.
      setTimeout(() => this.deleteExpired(), KEEP_MS + 1_000).unref();
    } catch (error) {
      entry.error = toGithubError(error);
      if (entry.error.kind === "unauthorized") {
        this.forget(userId);
        throw entry.error;
      }
    }
    entry.loadedAt = this.clock();
    return this.answer(entry);
  }

  private answer({ data, error }: Entry): WorkData {
    if (!error && data) return data;
    if (!data) throw error;
    return {
      ...data,
      warnings: [
        ...data.warnings,
        error?.kind === "rate-limited"
          ? "GitHub asked us to slow down, so this is what we loaded earlier."
          : "GitHub did not answer, so this is what we loaded earlier.",
      ],
    };
  }
}
