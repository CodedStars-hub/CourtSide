import { describe, expect, it } from "vitest";
import { prunePreferences } from "./prune";
import { defaultPreferences, MAX_ENTRIES, preferencesSchema } from "./schema";
import { samplePreferences } from "./test-helpers";

const NOW = "2027-01-04T12:00:00Z";

/** `count` entries, one minute apart, with the newest first. */
function newestFirst<T>(count: number, toValue: (date: string) => T): Record<string, T> {
  const start = Date.parse("2027-02-01T00:00:00Z");
  return Object.fromEntries(
    Array.from({ length: count }, (_, n) => [
      `acme/app#${n}`,
      toValue(new Date(start - n * 60_000).toISOString()),
    ]),
  );
}

describe("prunePreferences", () => {
  it("changes nothing when there is nothing to drop", () => {
    expect(prunePreferences(samplePreferences, NOW)).toEqual(samplePreferences);
  });

  it("drops snoozes whose time has passed, in any time zone", () => {
    const snoozes = {
      past: { until: "2027-01-04T11:59:59Z" },
      now: { until: NOW },
      pastInIndia: { until: "2027-01-04T17:00:00+05:30" },
      future: { until: "2027-01-04T12:00:01Z" },
      untilChange: { untilChangeSince: "2026-01-01T00:00:00Z" },
    };
    const result = prunePreferences({ ...defaultPreferences, snoozes }, NOW);
    expect(Object.keys(result.snoozes).sort()).toEqual(["future", "untilChange"]);
  });

  it("keeps the latest dates when there are too many", () => {
    const tooMany = {
      ...defaultPreferences,
      snoozes: newestFirst(MAX_ENTRIES.snoozes + 1, (until) => ({ until })),
      notMyTurn: newestFirst(MAX_ENTRIES.notMyTurn + 1, (date) => date),
    };
    const result = prunePreferences(tooMany, NOW);
    for (const kept of [result.snoozes, result.notMyTurn]) {
      expect(Object.keys(kept)).toHaveLength(2000);
      expect(kept).toHaveProperty(["acme/app#0"]);
      expect(kept).not.toHaveProperty(["acme/app#2000"]);
    }
    expect(preferencesSchema.safeParse(result).success).toBe(true);
  });

  it("keeps the follow-ups added last", () => {
    const followUpsSent = Object.fromEntries(
      Array.from({ length: MAX_ENTRIES.followUpsSent + 1 }, (_, n) => [`acme/app#${n}`, 1]),
    );
    const kept = prunePreferences({ ...defaultPreferences, followUpsSent }, NOW).followUpsSent;
    expect(Object.keys(kept)).toHaveLength(2000);
    expect(kept).toHaveProperty(["acme/app#2000"]);
    expect(kept).not.toHaveProperty(["acme/app#0"]);
  });
});
