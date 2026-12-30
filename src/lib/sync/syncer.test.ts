import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makePr } from "@/fixtures/builders";
import type { Failure } from "./events";
import type { requestWork, WorkAnswer } from "./request-work";
import type { SavedWork } from "./saved-work";
import type { WorkStore } from "./store";
import { Syncer, type SyncState } from "./syncer";
import type { TabMessage } from "./tabs";
import { brokenStore, changes, ME, memoryStore, savedWork, workData } from "./test-helpers";

const down: Failure = { ok: false, error: "github-down" };
const START = Date.parse("2027-01-20T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ now: START });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Lets everything that is ready run, without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** GitHub's answer right now, with one open item. */
const answerNow = (extra: Partial<WorkAnswer> = {}): WorkAnswer =>
  ({
    ok: true,
    ...changes([makePr()]),
    mode: "full",
    data: workData([makePr()], { fetchedAt: new Date(Date.now()).toISOString() }),
    ...extra,
  }) as WorkAnswer;

/** One browser: tabs share its storage, lock and messages. */
function browser(store: WorkStore) {
  const listeners = new Set<(message: TabMessage) => void>();
  let lock: Promise<unknown> = Promise.resolve();
  const tell = (message: TabMessage, from?: (message: TabMessage) => void) => {
    for (const listener of listeners) {
      if (listener !== from) queueMicrotask(() => listener(message));
    }
  };

  function openTab(request: typeof requestWork, login = ME) {
    const states: SyncState[] = [];
    const onOtherAccount = vi.fn();
    const syncer = new Syncer({
      login,
      onChange: (state) => states.push(state),
      onOtherAccount,
      tools: {
        store,
        request,
        clock: Date.now,
        withLock: async (signal, work) => {
          const turn = lock.then(() => {
            signal.throwIfAborted();
            return work();
          });
          lock = turn.catch(() => {});
          return turn;
        },
        joinTabs: (listener) => {
          listeners.add(listener);
          return {
            tell: (message) => tell(message, listener),
            close: () => listeners.delete(listener),
          };
        },
      },
    });
    return { syncer, states, onOtherAccount, now: () => states.at(-1)! };
  }
  return { openTab, tell };
}

const asks = (answer: () => WorkAnswer | Promise<WorkAnswer> = answerNow) =>
  vi.fn<typeof requestWork>(async () => answer());

test("shows saved work before any answer, then asks for changes", async () => {
  const saved = savedWork([makePr({ title: "Saved" })]);
  const request = asks(() => new Promise(() => {}));
  const tab = browser(memoryStore(saved).store).openTab(request);
  void tab.syncer.start();
  await settle();
  expect(tab.now()).toMatchObject({ data: saved.data, isLoading: true, progress: null });
  expect(request.mock.calls[0][0]).toBe(saved.syncedAt);
});

test("tells the counts only during the first read", async () => {
  const request = vi.fn<typeof requestWork>(async (_since, { onProgress }) => {
    onProgress({ open: 3, finished: 9 });
    return answerNow();
  });
  const { store } = memoryStore();
  const tab = browser(store).openTab(request);
  await tab.syncer.start();
  expect(tab.states.map((state) => state.progress)).toContainEqual({ open: 3, finished: 9 });
  expect(tab.now()).toMatchObject({ progress: null, isLoading: false, failure: null });

  const seen = tab.states.length;
  tab.syncer.refresh();
  await settle();
  expect(request).toHaveBeenCalledTimes(2);
  expect(tab.states.slice(seen).every((state) => state.progress === null)).toBe(true);
});

test("a failed sync changes nothing saved, and the next one starts from the same time", async () => {
  const saved = savedWork([makePr()]);
  const { store, people } = memoryStore(saved);
  const request = asks(() => down);
  const tab = browser(store).openTab(request);
  await tab.syncer.start();
  expect(tab.now()).toMatchObject({ data: saved.data, failure: down, isLoading: false });
  expect(people.get(ME)).toBe(saved);
  tab.syncer.refresh();
  await settle();
  expect(request.mock.calls.map(([since]) => since)).toEqual([saved.syncedAt, saved.syncedAt]);
});

test("works from memory when storage is blocked", async () => {
  const request = asks();
  const tab = browser(brokenStore).openTab(request);
  await tab.syncer.start();
  const first = tab.now().data!;
  expect(first.items).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1_000);
  tab.syncer.refresh();
  await settle();
  expect(request.mock.calls[1][0]).toBe(first.fetchedAt);
});

test("deletes the saved work of other people at the start", async () => {
  const other: SavedWork = { ...savedWork([]), login: "someone-else" };
  const { store, people } = memoryStore(other);
  await browser(store).openTab(asks()).syncer.start();
  expect([...people.keys()]).toEqual([ME]);
});

test("another account's work is neither shown nor saved", async () => {
  const { store, people } = memoryStore();
  const me = { login: "someone-else", avatarUrl: null };
  const tab = browser(store).openTab(asks(() => answerNow({ data: workData([], { me }) })));
  await tab.syncer.start();
  expect(tab.onOtherAccount).toHaveBeenCalledWith("someone-else");
  expect(tab.now()).toMatchObject({ data: null, failure: { error: "signed-out" } });
  expect(people.size).toBe(0);
});

describe("two tabs", () => {
  test("share one sync", async () => {
    const request = asks();
    const { openTab } = browser(memoryStore().store);
    const [a, b] = [openTab(request), openTab(request)];
    await Promise.all([a.syncer.start(), b.syncer.start()]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(b.now()).toMatchObject({ data: a.now().data, isLoading: false });
  });

  test("the second one takes over when the first one is closed halfway", async () => {
    const { openTab } = browser(memoryStore().store);
    const hanging = vi.fn<typeof requestWork>(
      (_since, { signal }) =>
        new Promise((resolve) => signal.addEventListener("abort", () => resolve(down))),
    );
    const request = asks();
    const [a, b] = [openTab(hanging), openTab(request)];
    void a.syncer.start();
    void b.syncer.start();
    await settle();
    expect(request).not.toHaveBeenCalled();
    a.syncer.stop();
    await settle();
    expect(b.now().data).not.toBeNull();
  });

  test("a later sync reaches the other tab", async () => {
    const { openTab } = browser(memoryStore().store);
    const request = asks();
    const [a, b] = [openTab(request), openTab(request)];
    await Promise.all([a.syncer.start(), b.syncer.start()]);
    await vi.advanceTimersByTimeAsync(60_000);
    a.syncer.refresh();
    await settle();
    expect(b.now().data).toEqual(a.now().data);
    // So the other tab has no reason to ask again soon.
    b.syncer.returned();
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
  });

  test("signing out empties every tab and stops a running sync from saving", async () => {
    const { store, people } = memoryStore(savedWork([makePr()]));
    let answer: (work: WorkAnswer) => void = () => {};
    const request = asks(() => new Promise((resolve) => (answer = resolve)));
    const { openTab, tell } = browser(store);
    const tab = openTab(request);
    void tab.syncer.start();
    await settle();
    await store.clear();
    answer(answerNow()); // Arrives before the message does.
    await settle();
    expect(people.size).toBe(0);
    tell("cleared");
    await settle();
    expect(tab.now().data).toBeNull();
    // Later it asks again: the server then says whether someone is still signed in.
    request.mockImplementation(async () => ({ ok: false, error: "signed-out" }));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(tab.now()).toMatchObject({ data: null, failure: { error: "signed-out" } });
  });
});

describe("when it syncs", () => {
  async function opened(answer?: () => WorkAnswer) {
    const request = asks(answer);
    const tab = browser(memoryStore().store).openTab(request);
    await tab.syncer.start();
    request.mockClear();
    return { ...tab, request };
  }

  test("on return after 15 seconds, and once more after 20", async () => {
    const { syncer, request } = await opened();
    await vi.advanceTimersByTimeAsync(14_000);
    syncer.returned();
    await settle();
    expect(request).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(request).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(15_000);
    syncer.returned();
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    syncer.left();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(request).toHaveBeenCalledTimes(2);
  });

  test("every 2 minutes", async () => {
    const { syncer, request } = await opened();
    await vi.advanceTimersByTimeAsync(119_000);
    syncer.tick();
    expect(request).toHaveBeenCalledTimes(0);
    await vi.advanceTimersByTimeAsync(1_000);
    syncer.tick();
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });

  test("not before a rate limit ends, unless the person asks", async () => {
    const retryAt = new Date(START + 30 * 60_000).toISOString();
    const { syncer, request } = await opened(() => ({ ok: false, error: "rate-limited", retryAt }));
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    syncer.tick();
    syncer.returned();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(request).toHaveBeenCalledTimes(0);
    syncer.refresh();
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });

  test("never after it was stopped", async () => {
    const { syncer, request } = await opened();
    syncer.returned();
    syncer.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    syncer.refresh();
    expect(request).toHaveBeenCalledTimes(0);
  });
});
