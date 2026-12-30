import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Preferences } from "@/lib/types";
import { createPreferencesSync } from "./preferences-sync";
import type { Revision } from "./revision";
import { defaultPreferences } from "./schema";
import { memoryStore, samplePreferences } from "./test-helpers";
import { DifferentAccountError, type PreferencesStore, type SavedPreferences } from "./types";

const join = (id: string) => (p: Preferences) => ({
  ...p,
  joinedPrograms: [...p.joinedPrograms, id],
});
const VISIT = "2027-01-04T08:00:00Z";
const visit = (p: Preferences) => ({ ...p, lastVisitAt: VISIT });

/** Before every date in samplePreferences, so its snoozes stay. */
const now = () => "2027-01-01T00:00:00Z";

/** One window that has finished loading. */
async function openWindow(store: PreferencesStore) {
  const sync = createPreferencesSync({ store, now });
  await sync.start();
  return sync;
}

/** Passes calls on to a real memory store, but only when the test says so. */
function slowStore(inner = memoryStore(defaultPreferences)) {
  const saves: { value: Preferences; arrive: () => Promise<void>; fail: () => void }[] = [];
  const store: PreferencesStore = {
    load: inner.load,
    clear: vi.fn(inner.clear),
    save: (value: Preferences, revision: string, replaces: Revision[]) =>
      new Promise<void>((resolve, reject) => {
        saves.push({
          value,
          arrive: () => inner.save(value, revision, replaces).then(resolve, reject),
          fail: () => reject(new Error("save failed")),
        });
      }),
  };
  return { store, saves, inner };
}

const wait = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("loading", () => {
  it("starts with the fallback, then shows what was saved", async () => {
    const sync = createPreferencesSync({ store: memoryStore(samplePreferences) });
    expect(sync.getState()).toEqual({ preferences: defaultPreferences, ready: false, error: null });
    await sync.start();
    expect(sync.getState()).toEqual({ preferences: samplePreferences, ready: true, error: null });
  });

  it("loads once even if started twice", async () => {
    const firstLoad = vi.fn(async () => ({ preferences: null, revision: null }));
    const sync = createPreferencesSync({ store: memoryStore(), firstLoad });
    await Promise.all([sync.start(), sync.start()]);
    expect(firstLoad).toHaveBeenCalledTimes(1);
  });

  it("keeps changes made before the load finished", async () => {
    const store = memoryStore({ ...samplePreferences, joinedPrograms: ["a"] });
    const sync = createPreferencesSync({ store, now });
    sync.update(join("b"));
    expect(sync.getState().preferences.joinedPrograms).toEqual(["b"]);
    await wait();
    expect(store.saved).toEqual({ ...samplePreferences, joinedPrograms: ["a", "b"] });
  });

  it("never overwrites saved data after a failed load", async () => {
    const store = memoryStore(samplePreferences);
    store.failing = true;
    const sync = await openWindow(store);
    expect(sync.getState()).toMatchObject({ ready: true, error: expect.any(String) });
    sync.update(join("new"));
    await wait();
    sync.flush();
    expect(store.saved).toEqual(samplePreferences);

    store.failing = false;
    await sync.refresh();
    await wait();
    expect(store.saved).toEqual(join("new")(samplePreferences));
    expect(sync.getState().error).toBeNull();
  });
});

describe("saving", () => {
  it("shows a change at once and saves several changes together", async () => {
    const store = memoryStore();
    const sync = await openWindow(store);
    sync.update(join("a"));
    sync.update(join("b"));
    expect(sync.getState().preferences.joinedPrograms).toEqual(["a", "b"]);
    expect(store.saveCount).toBe(0);
    await wait();
    expect(store.saveCount).toBe(1);
    expect(store.saved?.joinedPrograms).toEqual(["a", "b"]);
  });

  it("does not save when a change changes nothing", async () => {
    const store = memoryStore();
    const sync = await openWindow(store);
    sync.update((p) => p);
    await wait();
    expect(store.saveCount).toBe(0);
  });

  it("leaves out snoozes that are over", async () => {
    const store = memoryStore(samplePreferences);
    const sync = createPreferencesSync({ store, now: () => "2027-01-06T00:00:00Z" });
    await sync.start();
    sync.update(join("a"));
    await wait();
    expect(Object.keys(store.saved?.snoozes ?? {})).toEqual(["acme/app#4"]);
  });

  it("waits for the save in progress, then saves the latest", async () => {
    const { store, saves, inner } = slowStore();
    const sync = await openWindow(store);
    for (const id of ["a", "b", "c"]) {
      sync.update(join(id));
      await wait();
    }
    expect(saves).toHaveLength(1);
    await saves[0].arrive();
    await wait();
    expect(saves).toHaveLength(2);
    await saves[1].arrive();
    expect(inner.saved?.joinedPrograms).toEqual(["a", "b", "c"]);
  });

  it("saves waiting changes even when the save before them failed", async () => {
    const { store, saves } = slowStore();
    const sync = await openWindow(store);
    sync.update(join("a"));
    await wait();
    sync.update(join("b"));
    await wait();
    saves[0].fail();
    await wait();
    expect(saves[1].value.joinedPrograms).toEqual(["a", "b"]);
  });

  it.each([
    ["in order", [0, 1]],
    ["in the wrong order", [1, 0]],
  ])("keeps the last change when two saves arrive %s", async (_name, order) => {
    const { store, saves, inner } = slowStore();
    const sync = await openWindow(store);
    sync.update(join("a"));
    sync.flush();
    sync.update(join("b"));
    sync.flush(); // Does not wait, because the page may be closing.
    expect(saves).toHaveLength(2);
    for (const index of order) await saves[index].arrive();
    await wait();
    expect(inner.saved?.joinedPrograms).toEqual(["a", "b"]);
    expect(sync.getState()).toMatchObject({ error: null, preferences: inner.saved });

    sync.update(join("c"));
    await wait();
    await saves[2].arrive();
    expect(inner.saved?.joinedPrograms).toEqual(["a", "b", "c"]);
  });

  it("does not repeat a change whose save worked but whose answer was lost", async () => {
    const { store, saves, inner } = slowStore();
    const sync = await openWindow(store);
    sync.update(join("a"));
    sync.flush();
    const first = saves[0];
    first.fail(); // This window sees an error...
    await first.arrive(); // ...but the store did save it.
    await wait();
    expect(sync.getState().error).toEqual(expect.any(String));

    void sync.refresh();
    await saves[1].arrive();
    await wait();
    expect(inner.saved?.joinedPrograms).toEqual(["a"]);
    expect(sync.getState().error).toBeNull();
  });

  it("reports a failed save and tries again on return", async () => {
    const store = memoryStore();
    const sync = await openWindow(store);
    store.failing = true;
    sync.update(join("a"));
    await wait();
    expect(sync.getState().error).toEqual(expect.any(String));
    store.failing = false;
    await sync.refresh();
    await wait();
    expect(store.saved?.joinedPrograms).toEqual(["a"]);
    expect(sync.getState().error).toBeNull();
  });
});

describe("two windows", () => {
  it("keeps the changes of both", async () => {
    const store = memoryStore(samplePreferences);
    const first = await openWindow(store);
    const second = await openWindow(store);
    first.update(join("from-first"));
    second.update(join("from-second"));
    second.update((p) => ({ ...p, followUpDays: {} }));
    await wait();
    expect(store.saved).toEqual({
      ...samplePreferences,
      joinedPrograms: [...samplePreferences.joinedPrograms, "from-first", "from-second"],
      followUpDays: {},
    });
    await first.refresh();
    expect(first.getState().preferences).toEqual(second.getState().preferences);
  });

  it("does not bring back data that was deleted in the other window", async () => {
    const store = memoryStore(samplePreferences);
    const first = await openWindow(store);
    const second = await openWindow(store);
    await first.clearAll();
    second.update(visit);
    await wait();
    expect(store.saved).toEqual({ ...defaultPreferences, lastVisitAt: VISIT });
  });

  it("stops retrying after a few conflicts, and keeps the change for later", async () => {
    const store = memoryStore(samplePreferences);
    const sync = await openWindow(store);
    const realSave = store.save;
    let attempts = 0;
    store.save = async (...args) => {
      attempts += 1;
      store.revision = `other-${attempts}`; // Someone else always saves first.
      return realSave(...args);
    };
    sync.update(join("a"));
    await wait();
    expect(attempts).toBe(4);
    expect(sync.getState().error).toEqual(expect.any(String));

    store.save = realSave;
    await sync.refresh();
    await wait();
    expect(store.saved).toEqual(join("a")(samplePreferences));
    expect(sync.getState().error).toBeNull();
  });
});

describe("refresh", () => {
  it("picks up changes from another window", async () => {
    const store = memoryStore(defaultPreferences);
    const [first, second] = [await openWindow(store), await openWindow(store)];
    first.update(visit);
    await wait();
    await second.refresh();
    expect(second.getState().preferences.lastVisitAt).toBe(VISIT);
  });

  it("keeps both the refreshed copy and a change made while it was loading", async () => {
    const store = memoryStore(defaultPreferences);
    const sync = await openWindow(store);
    store.saved = samplePreferences;
    store.revision = "newer";
    const refreshing = sync.refresh();
    sync.update(join("new"));
    await refreshing;
    expect(sync.getState().preferences).toEqual(join("new")(samplePreferences));
    await wait();
    expect(store.saved).toEqual(join("new")(samplePreferences));
  });

  it("ignores a slow refresh once something newer was saved", async () => {
    const store = memoryStore(defaultPreferences);
    const sync = await openWindow(store);
    let answer: (saved: SavedPreferences) => void = () => {};
    store.load = () => new Promise((resolve) => (answer = resolve));
    const refreshing = sync.refresh();
    sync.update(visit);
    await wait();
    answer({ preferences: defaultPreferences, revision: "first" });
    await refreshing;
    expect(sync.getState().preferences.lastVisitAt).toBe(VISIT);
  });
});

describe("a different account", () => {
  const wrongAccount = async () => {
    throw new DifferentAccountError();
  };

  it("stops saving for good and asks for a reload", async () => {
    const store = memoryStore(samplePreferences);
    const sync = await openWindow(store);
    const save = vi.fn(wrongAccount);
    store.save = save;
    sync.update(join("a"));
    await wait();
    expect(sync.getState().error).toContain("reload");

    sync.update(join("b"));
    sync.flush();
    await sync.refresh();
    await wait();
    expect(save).toHaveBeenCalledTimes(1);
    expect(sync.getState().error).toContain("reload");
    await expect(sync.clearAll()).rejects.toThrow(DifferentAccountError);
    expect(store.saved).toEqual(samplePreferences);
  });

  it.each(["load", "clear"] as const)("also stops when %s finds out", async (method) => {
    const store = memoryStore(samplePreferences);
    const sync = await openWindow(store);
    store[method] = wrongAccount;
    if (method === "load") await sync.refresh();
    else await expect(sync.clearAll()).rejects.toThrow();
    sync.update(join("a"));
    await wait();
    expect(store.saveCount).toBe(0);
    expect(sync.getState().error).toContain("reload");
  });
});

describe("clearAll", () => {
  it("waits for a save in progress, so the data cannot come back", async () => {
    const { store, saves, inner } = slowStore(memoryStore(samplePreferences));
    const sync = await openWindow(store);
    sync.update(join("a"));
    sync.flush();
    const clearing = sync.clearAll();
    await wait();
    expect(store.clear).not.toHaveBeenCalled();
    await saves[0].arrive();
    await clearing;
    await wait();
    expect(inner.saved).toBeNull();
    expect(saves).toHaveLength(1);
    expect(sync.getState().preferences).toEqual(defaultPreferences);
  });

  it("can save again afterwards", async () => {
    const store = memoryStore(samplePreferences);
    const sync = await openWindow(store);
    await sync.clearAll();
    sync.update(visit);
    await wait();
    expect(store.saved).toEqual({ ...defaultPreferences, lastVisitAt: VISIT });
  });

  it("rejects and changes nothing when deleting fails", async () => {
    const store = memoryStore(samplePreferences);
    const sync = await openWindow(store);
    store.failing = true;
    await expect(sync.clearAll()).rejects.toThrow();
    expect(sync.getState().preferences).toEqual(samplePreferences);
    expect(sync.getState().error).toEqual(expect.any(String));
  });
});
