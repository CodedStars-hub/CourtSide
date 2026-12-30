import { expect, test } from "vitest";
import { comment, daysAgo, makePr, maintainerComment, ME, thread } from "@/fixtures/builders";
import { findReason } from "../test-helpers";

const ask = maintainerComment("Can this be shorter?", daysAgo(2));
const find = (...threads: ReturnType<typeof thread>[]) =>
  findReason("unresolved-threads", makePr({}, { threads }));

test("fires when a maintainer spoke last, and links to that comment", () => {
  expect(find(thread([ask]))).toMatchObject({
    lane: "do-now",
    label: "Fix",
    text: '@maya-maintains asked: "Can this be shorter?"',
    url: ask.url,
  });
});

test("counts several threads and starts with the oldest", () => {
  const older = maintainerComment("Rename this.", daysAgo(3), "sam");
  const reason = find(thread([ask]), thread([older]));
  expect(reason?.text).toBe("2 review comments are waiting for you. The first is from @sam.");
  expect(reason?.url).toBe(older.url);
});

test("a bot reply does not change whose turn it is", () => {
  expect(find(thread([ask, comment("helper[bot]", "Noted.", daysAgo(1))]))).toBeDefined();
});

test("stays quiet for resolved, outdated, praise-only and outsiders' threads", () => {
  expect(find(thread([ask], { isResolved: true }))).toBeUndefined();
  expect(find(thread([ask], { isOutdated: true }))).toBeUndefined();
  expect(find(thread([maintainerComment("Nice! 👍", daysAgo(1))]))).toBeUndefined();
  expect(find(thread([comment("visitor", "Why?", daysAgo(1))]))).toBeUndefined();
});

test("an outdated thread counts again if they write after my push", () => {
  const after = maintainerComment("This is still too long.", daysAgo(0.5));
  expect(find(thread([ask, after], { isOutdated: true }))).toBeDefined();
});

test("clears when I reply", () => {
  expect(find(thread([ask, comment(ME, "Done.", daysAgo(1))]))).toBeUndefined();
});
