import { expect, test } from "vitest";
import { makePr } from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

test("fires in Do soon", () => {
  const pr = makePr({}, { mergeable: "conflict" });
  expect(findReason("merge-conflict", pr)).toMatchObject({
    lane: "do-soon",
    label: "Fix",
    url: `${pr.url}/conflicts`,
  });
});

test("moves to Do now when the PR is approved", () => {
  const pr = makePr({}, { mergeable: "conflict", reviewDecision: "approved" });
  expect(evaluate(pr, testContext()).lane).toBe("do-now");
});

test("does not guess while GitHub is still working it out", () => {
  const verdict = evaluate(makePr({}, { mergeable: "unknown" }), testContext());
  expect(verdict).toMatchObject({ state: "their-turn", isChecking: true, reasons: [] });
});

test("clears when the conflict is gone", () => {
  expect(findReason("merge-conflict", makePr({}, { mergeable: "yes" }))).toBeUndefined();
});
