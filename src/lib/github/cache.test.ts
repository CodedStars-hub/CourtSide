import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { WorkData } from "@/lib/types";
import { WorkCache } from "./cache";
import { GithubError } from "./errors";

const MINUTE = 60_000;
let cache: WorkCache;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-20T12:00:00Z") });
  cache = new WorkCache();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Moves the clock without running timers, as if the server was asleep. */
const passTime = (ms: number) => vi.setSystemTime(Date.now() + ms);

const data = (warnings: string[] = []): WorkData => ({
  me: { login: "octo-student", avatarUrl: null },
  items: [],
  fetchedAt: "2027-01-20T12:00:00Z",
  warnings,
  followUpDays: {},
});
const loader = (warnings?: string[]) => vi.fn(async () => data(warnings));
const failing = (...error: ConstructorParameters<typeof GithubError>) =>
  vi.fn(async (): Promise<WorkData> => {
    throw new GithubError(...error);
  });

test("requests at the same time share one load", async () => {
  const load = loader();
  const [a, b] = await Promise.all([cache.get(1, load), cache.get(1, load, true)]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(a).toBe(b);
});

test("data is fresh for 2 minutes, and people are kept apart", async () => {
  const load = loader();
  await cache.get(1, load);
  passTime(2 * MINUTE - 1);
  await cache.get(1, load);
  expect(load).toHaveBeenCalledTimes(1);
  passTime(1);
  await cache.get(1, load);
  expect(load).toHaveBeenCalledTimes(2);
  await cache.get(2, load);
  expect(load).toHaveBeenCalledTimes(3);
});

test("refresh skips the cache, but not more than every 15 seconds", async () => {
  const load = loader();
  await cache.get(1, load);
  passTime(14_000);
  await cache.get(1, load, true);
  expect(load).toHaveBeenCalledTimes(1);
  passTime(2_000);
  await cache.get(1, load, true);
  expect(load).toHaveBeenCalledTimes(2);
});

test("does not ask again before a rate limit ends", async () => {
  const limited = failing("rate-limited", new Date(Date.now() + MINUTE).toISOString());
  await expect(cache.get(1, limited)).rejects.toMatchObject({ kind: "rate-limited" });
  passTime(MINUTE / 2);
  await expect(cache.get(1, limited, true)).rejects.toMatchObject({ kind: "rate-limited" });
  expect(limited).toHaveBeenCalledTimes(1);
  passTime(MINUTE / 2);
  expect(await cache.get(1, loader())).toEqual(data());
});

test("a refused sign-in forgets the data", async () => {
  await cache.get(1, loader());
  passTime(3 * MINUTE);
  await expect(cache.get(1, failing("unauthorized"))).rejects.toMatchObject({
    kind: "unauthorized",
  });
  expect(cache.size).toBe(0);
});

describe("old data", () => {
  test("is shown with a warning when GitHub fails, for up to 30 minutes", async () => {
    await cache.get(1, loader());
    passTime(29 * MINUTE);
    expect((await cache.get(1, failing("unavailable"))).warnings).toHaveLength(1);
    // Failing does not make it last longer.
    passTime(MINUTE);
    await expect(cache.get(1, failing("unavailable"))).rejects.toMatchObject({
      kind: "unavailable",
    });
    expect((await cache.get(2, loader())).warnings).toEqual([]);
  });

  test("goes when anyone visits", async () => {
    await cache.get(1, loader());
    passTime(30 * MINUTE);
    await cache.get(2, loader());
    expect(cache.size).toBe(1);
  });

  test("goes even when nobody visits", async () => {
    await cache.get(1, loader());
    vi.advanceTimersByTime(29 * MINUTE);
    expect(cache.size).toBe(1);
    vi.advanceTimersByTime(MINUTE + 1_000);
    expect(cache.size).toBe(0);
  });

  test("does not last longer by filling gaps in newer data", async () => {
    await cache.get(1, loader());
    passTime(20 * MINUTE);
    await cache.get(1, loader(["Something is missing."]));
    passTime(10 * MINUTE);
    const load = vi.fn(async (previous: WorkData | null) => previous ?? data());
    await cache.get(1, load);
    expect(load).toHaveBeenCalledWith(null);
  });
});
