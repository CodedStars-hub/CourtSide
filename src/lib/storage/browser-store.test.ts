import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browserStore, DEMO_SCOPE } from "./browser-store";
import { defaultPreferences } from "./schema";
import { samplePreferences } from "./test-helpers";
import { ChangedElsewhereError } from "./types";

const nothing = { preferences: null, revision: null };
const sample = { preferences: samplePreferences, revision: "r1" };

function fakeStorage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

let storage: ReturnType<typeof fakeStorage>;

beforeEach(() => {
  storage = fakeStorage();
  vi.stubGlobal("localStorage", storage);
});
afterEach(() => vi.unstubAllGlobals());

describe("browserStore", () => {
  it("saves, loads and clears", async () => {
    const store = browserStore("sam");
    expect(await store.load()).toEqual(nothing);
    await store.save(samplePreferences, "r1", [null]);
    expect(await store.load()).toEqual(sample);
    await store.clear();
    expect(await store.load()).toEqual(nothing);
    expect(storage.values.size).toBe(0);
  });

  it("keeps users and the demo apart, ignoring case in logins", async () => {
    await browserStore("Sam").save(samplePreferences, "r1", [null]);
    expect(await browserStore("sam").load()).toEqual(sample);
    expect(await browserStore("alex").load()).toEqual(nothing);
    expect(await browserStore(DEMO_SCOPE).load()).toEqual(nothing);
  });

  it("refuses to replace a copy that another window saved or deleted", async () => {
    const store = browserStore("sam");
    await store.save(samplePreferences, "r1", [null]);
    const late = store.save(defaultPreferences, "r2", [null]);
    await expect(late).rejects.toThrow(ChangedElsewhereError);
    await expect(late).rejects.toMatchObject({ current: sample });
    expect(await store.load()).toEqual(sample);

    await store.clear();
    await expect(store.save(defaultPreferences, "r2", ["r1"])).rejects.toMatchObject({
      current: nothing,
    });
    expect(await store.load()).toEqual(nothing);
  });

  it("treats damaged data as nothing saved", async () => {
    await browserStore("sam").save(samplePreferences, "r1", [null]);
    for (const key of storage.values.keys()) storage.values.set(key, "{not json");
    expect(await browserStore("sam").load()).toEqual(nothing);
  });

  it("reports a full storage as a failed save", async () => {
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    await expect(browserStore("sam").save(samplePreferences, "r1", [null])).rejects.toThrow();
  });

  it("works when the browser blocks storage", async () => {
    vi.unstubAllGlobals();
    const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError");
      },
    });
    try {
      const store = browserStore("sam");
      expect(await store.load()).toEqual(nothing);
      await expect(store.save(samplePreferences, "r1", [null])).rejects.toThrow();
      await expect(store.clear()).resolves.toBeUndefined();
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
      else Reflect.deleteProperty(globalThis, "localStorage");
    }
  });
});
