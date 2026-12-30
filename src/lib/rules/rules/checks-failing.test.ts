import { expect, test } from "vitest";
import { check, daysAgo, makePr } from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const withCheck = (...args: Parameters<typeof check>) => makePr({}, { checks: [check(...args)] });

test("fires when a check fails only on my PR", () => {
  const completedAt = daysAgo(0.5);
  const pr = withCheck("lint", "failing", { completedAt });
  expect(findReason("checks-failing", pr)).toMatchObject({
    lane: "do-now",
    label: "Fix",
    text: 'The "lint" check is failing.',
    since: completedAt,
  });
});

test("links to the checks tab when the check has no page", () => {
  const pr = withCheck("lint", "failing", { url: null });
  expect(findReason("checks-failing", pr)?.url).toBe(`${pr.url}/checks`);
});

test("stays quiet when the same check fails on the default branch", () => {
  const verdict = evaluate(
    withCheck("lint", "failing", { failsOnDefaultBranch: true }),
    testContext(),
  );
  expect(verdict).toMatchObject({ state: "their-turn", isChecking: false });
});

test("does not guess when the default branch is unknown", () => {
  const verdict = evaluate(
    withCheck("lint", "failing", { failsOnDefaultBranch: null }),
    testContext(),
  );
  expect(verdict).toMatchObject({ state: "their-turn", isChecking: true });
});

test("clears when it passes or runs again", () => {
  expect(findReason("checks-failing", withCheck("lint", "passing"))).toBeUndefined();
  expect(findReason("checks-failing", withCheck("lint", "pending"))).toBeUndefined();
});
