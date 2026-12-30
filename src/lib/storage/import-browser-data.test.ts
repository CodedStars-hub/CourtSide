import { describe, expect, it } from "vitest";
import { loadOrImport } from "./import-browser-data";
import { defaultPreferences } from "./schema";
import { memoryStore, samplePreferences } from "./test-helpers";

describe("loadOrImport", () => {
  it("moves browser data to an empty server", async () => {
    const server = memoryStore();
    const browser = memoryStore(samplePreferences);
    const result = await loadOrImport(server, browser);
    expect(result).toEqual({ preferences: samplePreferences, revision: server.revision });
    expect(server.saved).toEqual(samplePreferences);
    expect(browser.saved).toBeNull();
  });

  it("prefers what the server has, and removes the old browser copy", async () => {
    const server = memoryStore(defaultPreferences);
    const browser = memoryStore(samplePreferences);
    expect((await loadOrImport(server, browser)).preferences).toEqual(defaultPreferences);
    expect(server.saveCount).toBe(0);
    expect(browser.saved).toBeNull();
  });

  it("keeps the browser copy when the save fails", async () => {
    const server = memoryStore();
    server.save = async () => {
      throw new Error("save failed");
    };
    const browser = memoryStore(samplePreferences);
    await expect(loadOrImport(server, browser)).rejects.toThrow();
    expect(browser.saved).toEqual(samplePreferences);
  });

  it("uses the other tab's result when both move the data at once", async () => {
    const server = memoryStore();
    const browser = memoryStore(samplePreferences);
    const results = await Promise.all([
      loadOrImport(server, browser),
      loadOrImport(server, browser),
    ]);
    expect(server.saveCount).toBe(1);
    expect(results[0]).toEqual(results[1]);
  });

  it("returns nothing when nothing is saved anywhere", async () => {
    const server = memoryStore();
    expect(await loadOrImport(server, memoryStore())).toEqual({
      preferences: null,
      revision: null,
    });
    expect(server.saveCount).toBe(0);
  });
});
