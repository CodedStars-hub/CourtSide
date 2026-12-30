import { expect, test } from "vitest";
import { daysAgo, linkTo, makeIssue, makePr } from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const assigned = (days: number, extra = {}) =>
  makeIssue({}, { assignedToMeAt: daysAgo(days), ...extra });

test("fires at exactly 5 days, not before", () => {
  expect(findReason("start-assigned", assigned(4.99))).toBeUndefined();
  expect(findReason("start-assigned", assigned(5))).toMatchObject({
    lane: "do-soon",
    label: "Start",
    since: daysAgo(5),
  });
});

test("stays quiet after I am unassigned", () => {
  const issue = makeIssue({ assignees: [] }, { assignedToMeAt: daysAgo(9) });
  expect(evaluate(issue, testContext())).toMatchObject({ lane: "none", reasons: [] });
});

test("does not guess when the assignment date is unknown", () => {
  const verdict = evaluate(makeIssue({}, { assignedToMeAt: null }), testContext());
  expect(verdict).toMatchObject({ isChecking: true, reasons: [] });
});

test("clears when a PR is linked, but a closed PR does not count", () => {
  const pr = linkTo(makePr({ number: 2 }));
  expect(findReason("start-assigned", assigned(9, { linkedPullRequests: [pr] }))).toBeUndefined();
  const closed = { ...pr, state: "closed" };
  expect(findReason("start-assigned", assigned(9, { linkedPullRequests: [closed] }))).toBeDefined();
});
