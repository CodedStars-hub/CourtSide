import { expect, test } from "vitest";
import { comment, daysAgo, makeIssue, makePr, maintainerComment, ME } from "@/fixtures/builders";
import { findReason } from "../test-helpers";

const warning = comment(
  "stale[bot]",
  "This has been marked as stale because it has not had recent activity. It will be closed if no further activity occurs.",
  daysAgo(0.5),
);

test("fires when a stale bot will close my item", () => {
  expect(findReason("stale-warning", makePr({ comments: [warning] }))).toMatchObject({
    lane: "do-now",
    label: "Reply",
    url: warning.url,
  });
  expect(findReason("stale-warning", makeIssue({ comments: [warning] }))).toBeDefined();
});

test("stays quiet for other bot messages, for people, and for items that are not mine", () => {
  const coverage = comment("coverage[bot]", "Coverage went up. Report is not stale.", daysAgo(0.5));
  const byPerson = comment("sam", warning.body, daysAgo(0.5));
  expect(findReason("stale-warning", makePr({ comments: [coverage, byPerson] }))).toBeUndefined();
  const notMine = makeIssue({ assignees: [], myRoles: ["commenter"], comments: [warning] });
  expect(findReason("stale-warning", notMine)).toBeUndefined();
});

test("clears when I reply", () => {
  const reply = comment(ME, "Still working on it.", daysAgo(0.2));
  expect(findReason("stale-warning", makePr({ comments: [warning, reply] }))).toBeUndefined();
});

test("clears when a maintainer comments, but not when another bot does", () => {
  const keep = maintainerComment("Keeping this open.", daysAgo(0.2));
  expect(findReason("stale-warning", makePr({ comments: [warning, keep] }))).toBeUndefined();
  const bot = comment("coverage[bot]", "Coverage: 90%", daysAgo(0.2));
  expect(findReason("stale-warning", makePr({ comments: [warning, bot] }))).toBeDefined();
});
