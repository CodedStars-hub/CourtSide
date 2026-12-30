import { expect, test } from "vitest";
import { demoWork } from "@/fixtures/demo";
import { makePr } from "@/fixtures/builders";
import { newest, nextSince, parseSaved } from "./saved-work";
import { ME, savedWork, T1, T2, workData } from "./test-helpers";

const DAY = 24 * 60 * 60 * 1000;

test("accepts a good copy", () => {
  const saved = { ...savedWork([]), data: demoWork(T1) };
  expect(parseSaved(structuredClone(saved), ME)).toEqual(saved);
});

test.each([
  ["nothing", undefined],
  ["text", "{not json"],
  ["another version", { ...savedWork([]), version: 0 }],
  ["another person", { ...savedWork([]), login: "someone-else" }],
  ["a wrong date", { ...savedWork([]), syncedAt: "soon" }],
  ["no data", { ...savedWork([]), data: null }],
  ["no list", { ...savedWork([]), data: { ...workData([]), items: {} } }],
  ["a hole in the list", savedWork([makePr(), null as never])],
  ["an item without details", savedWork([{ ...makePr(), pr: null }])],
  ["an item without checks", savedWork([makePr({}, { checks: undefined })])],
])("treats %s as empty", (_name, value) => {
  expect(parseSaved(value, ME)).toBeNull();
});

test("continues from the last complete sync, and reads all again after 7 days", () => {
  const now = Date.parse(T1);
  const saved = savedWork([], { syncedAt: T2 });
  expect(nextSince(null, now)).toBeNull();
  expect(nextSince(saved, now + 7 * DAY)).toBe(T2);
  expect(nextSince(saved, now + 7 * DAY + 1)).toBeNull();
  expect(nextSince({ ...saved, fullSyncAt: null }, now)).toBeNull();
});

test("picks the newer copy", () => {
  const old = savedWork([]);
  const fresh = { ...old, data: workData([], { fetchedAt: T2 }) };
  expect(newest(old, fresh)).toBe(fresh);
  expect(newest(fresh, old)).toBe(fresh);
  expect(newest(null, old)).toBe(old);
  expect(newest(null, null)).toBeNull();
});
