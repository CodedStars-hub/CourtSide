import { expect, test } from "vitest";
import { check, daysAgo, makeIssue, makePr, ME, person, review } from "@/fixtures/builders";
import type { RuleContext, WorkItem } from "@/lib/types";
import { followUpMessage, shouldMoveOn } from "./follow-up";
import { buildCards } from "./index";
import { testContext, testProgram } from "./test-helpers";

const old = { lastPushAt: daysAgo(9), reviewRequestedAt: daysAgo(9) };
const createdAt = daysAgo(9);

function messageFor(item: WorkItem, extra: Partial<RuleContext> = {}): string {
  const [card] = buildCards([item], testContext(extra));
  expect(card.verdict.label).toBe("Follow up");
  return followUpMessage(card);
}

test("asks for exactly what we are waiting for", () => {
  expect(messageFor(makePr({ createdAt }, old))).toMatch(/^Hi @maya-maintains, could you review/);

  const team = { ...old, requestedReviewers: ["a team"] };
  expect(messageFor(makePr({ createdAt }, team))).toMatch(/^Hi, could you review/);

  const approved = {
    ...old,
    reviewDecision: "approved" as const,
    reviews: [review("approved", daysAgo(8))],
  };
  expect(messageFor(makePr({ createdAt }, approved))).toContain("is approved. Could it be merged");

  const checks = [check("build", "needs-approval")];
  expect(messageFor(makePr({ createdAt }, { ...old, checks }))).toContain("approval to run");

  const issue = makeIssue(
    { author: person(ME), assignees: [], myRoles: ["author"], createdAt },
    { assignedToMeAt: null },
  );
  expect(messageFor(issue)).toContain("take a look at this issue");
});

test("asks for another review after I pushed", () => {
  const pr = makePr(
    {},
    { reviews: [review("changes-requested", daysAgo(2))], requestedReviewers: [] },
  );
  expect(messageFor(pr)).toBe(
    "Hi @maya-maintains, I have pushed the changes you asked for. Could you take another look when you have time? Thank you!",
  );
});

test("names the missing labels", () => {
  const pr = makePr({ state: "merged", mergedAt: daysAgo(1), labels: ["wot"] });
  expect(messageFor(pr, { programs: [testProgram()] })).toContain(
    "Could you please add a level label?",
  );
});

test("suggests moving on after two reminders", () => {
  expect([0, 1, 2, 3].map(shouldMoveOn)).toEqual([false, false, true, true]);
});
