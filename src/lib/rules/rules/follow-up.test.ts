import { expect, test } from "vitest";
import {
  comment,
  daysAgo,
  makeIssue,
  makePr,
  maintainerComment,
  ME,
  person,
} from "@/fixtures/builders";
import type { PullRequestDetails } from "@/lib/types";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const waiting = (
  days: number,
  input: Parameters<typeof makePr>[0] = {},
  pr: Partial<PullRequestDetails> = {},
) =>
  makePr(
    { createdAt: daysAgo(days), updatedAt: daysAgo(days), ...input },
    { lastPushAt: daysAgo(days), reviewRequestedAt: daysAgo(days), ...pr },
  );

test("fires at exactly 7 days, not before", () => {
  expect(findReason("follow-up", waiting(6.99))).toBeUndefined();
  expect(findReason("follow-up", waiting(7))).toMatchObject({
    lane: "do-soon",
    label: "Follow up",
    since: daysAgo(7),
  });
  expect(findReason("follow-up", waiting(7))?.text).toContain("@maya-maintains");
});

test("uses the waiting time of the repo", () => {
  const followUpDays = { "example/app": 3 };
  const pr = waiting(3, { repo: "Example/App" });
  expect(findReason("follow-up", pr, { followUpDays })).toBeDefined();
  expect(findReason("follow-up", pr)).toBeUndefined();
});

test("is marked stale at exactly 14 days without activity from a person", () => {
  expect(evaluate(waiting(13.99), testContext()).isStale).toBe(false);
  const bot = comment("coverage[bot]", "Coverage: 90%", daysAgo(1));
  const verdict = evaluate(waiting(14, { comments: [bot] }), testContext());
  expect(verdict.isStale).toBe(true);
  expect(verdict.reasons[0].text).toContain("finish it or close it");
});

test("stays quiet when I have a task, data is missing, or nobody else has to act", () => {
  const conflict = evaluate(waiting(9, {}, { mergeable: "conflict" }), testContext());
  expect(conflict.reasons.map((reason) => reason.rule)).toEqual(["merge-conflict"]);
  expect(findReason("follow-up", waiting(9, { detail: "partial" }))).toBeUndefined();
  expect(findReason("follow-up", waiting(9, {}, { mergeable: "unknown" }))).toBeUndefined();
  const ownRepo = waiting(9, { repo: `${ME}/app` }, { requestedReviewers: [] });
  expect(findReason("follow-up", ownRepo)).toBeUndefined();
  const someoneIsOnIt = makeIssue(
    { author: person(ME), myRoles: ["author"], assignees: [person("sam")], createdAt: daysAgo(9) },
    { assignedToMeAt: null },
  );
  expect(findReason("follow-up", someoneIsOnIt)).toBeUndefined();
});

test("clears for another week when I remind them or they answer", () => {
  const reminder = comment(ME, "Any news on this?", daysAgo(1));
  expect(findReason("follow-up", waiting(9, { comments: [reminder] }))).toBeUndefined();
  const answer = maintainerComment("Thanks, I will review this week.", daysAgo(1));
  const verdict = evaluate(waiting(9, { comments: [answer] }), testContext());
  expect(verdict).toMatchObject({ state: "their-turn", since: answer.createdAt });
});
