import { describe, expect, it } from "vitest";
import { defaultPreferences, parsePreferences, preferencesSchema } from "./schema";
import { samplePreferences } from "./test-helpers";

describe("parsePreferences", () => {
  it("keeps valid preferences unchanged", () => {
    expect(parsePreferences(samplePreferences)).toEqual(samplePreferences);
  });

  it.each([undefined, null, "text", 7, []])("returns the defaults for %j", (value) => {
    expect(parsePreferences(value)).toEqual(defaultPreferences);
  });

  it("replaces only the damaged fields", () => {
    const damaged = { ...samplePreferences, snoozes: "oops", lastVisitAt: "yesterday" };
    expect(parsePreferences(damaged)).toEqual({
      ...samplePreferences,
      snoozes: {},
      lastVisitAt: null,
    });
  });

  it("fills in fields that did not exist when the data was saved", () => {
    const saved = { followUpDays: { "acme/app": 5 } };
    expect(parsePreferences(saved)).toEqual({ ...defaultPreferences, ...saved });
  });

  it("does not share the empty lists between results", () => {
    parsePreferences({}).joinedPrograms.push("swoc-7");
    expect(parsePreferences({}).joinedPrograms).toEqual([]);
  });

  it("removes repeated programs", () => {
    expect(parsePreferences({ joinedPrograms: ["a", "b", "a"] }).joinedPrograms).toEqual([
      "a",
      "b",
    ]);
  });
});

describe("preferencesSchema", () => {
  const tooManySnoozes = Object.fromEntries(
    Array.from({ length: 2001 }, (_, n) => [`acme/app#${n}`, { until: "2027-01-05T00:00:00Z" }]),
  );

  it.each([
    ["a missing field", { joinedPrograms: undefined }],
    ["too many entries", { snoozes: tooManySnoozes }],
    ["a long name", { joinedPrograms: ["x".repeat(61)] }],
    ["an empty snooze", { snoozes: { "acme/app#1": {} } }],
    ["a zero character", { joinedPrograms: ["a\0b"] }],
    ["an unknown choice", { programOverrides: { swoc: { "acme/app#1": "maybe" } } }],
    ["zero follow-up days", { followUpDays: { "acme/app": 0 } }],
  ])("refuses %s", (_name, change) => {
    expect(preferencesSchema.safeParse({ ...samplePreferences, ...change }).success).toBe(false);
  });
});

it("a color that no longer exists does not lose the project's other choice", () => {
  const { projects } = parsePreferences({
    projects: { "acme/app": { color: "wine", kind: "personal" } },
  });
  expect(projects["acme/app"].kind).toBe("personal");
  expect(projects["acme/app"].color).toBeUndefined();
});
