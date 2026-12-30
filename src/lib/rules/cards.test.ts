import { expect, test } from "vitest";
import {
  check,
  daysAgo,
  linkTo,
  makeIssue,
  makePr,
  maintainerComment,
  person,
} from "@/fixtures/builders";
import type { Card } from "@/lib/types";
import { buildCards } from "./index";
import { testContext } from "./test-helpers";

const ids = (cards: Card[]) => cards.map((card) => card.id);

test("a PR and the open issue it closes share one card and one checklist", () => {
  const question = maintainerComment("Which version is this for?", daysAgo(0.5));
  // Assigned 9 days ago, and GitHub does not list the PR on the issue yet.
  const issue = makeIssue({ number: 4, comments: [question] }, { assignedToMeAt: daysAgo(9) });
  const pr = makePr(
    { number: 6 },
    { closesIssues: [linkTo(issue)], checks: [check("test", "failing")] },
  );
  const cards = buildCards([issue, pr], testContext());
  expect(ids(cards)).toEqual(["example/app#6"]);
  expect(cards[0].related.map((item) => item.id)).toEqual(["example/app#4"]);
  expect(cards[0].verdict.reasons.map((reason) => reason.rule)).toEqual([
    "maintainer-question",
    "checks-failing",
  ]);
});

test("an issue closed by two PRs appears on one card only", () => {
  const issue = makeIssue({ number: 4 });
  const closesIssues = [linkTo(issue)];
  const cards = buildCards(
    [issue, makePr({ number: 6 }, { closesIssues }), makePr({ number: 7 }, { closesIssues })],
    testContext(),
  );
  expect(cards).toHaveLength(2);
  expect(cards.flatMap((card) => card.related)).toHaveLength(1);
});

test("someone else's PR does not absorb my issue", () => {
  const issue = makeIssue({ number: 4 });
  const theirs = makePr(
    { number: 6, author: person("sam"), myRoles: ["commenter"] },
    { closesIssues: [linkTo(issue)] },
  );
  expect(buildCards([issue, theirs], testContext())).toHaveLength(2);
});

test("a reminder is dropped while the issue on the same card needs me", () => {
  const question = maintainerComment("Which version?", daysAgo(1));
  const issue = makeIssue({ number: 4, comments: [question] }, { assignedToMeAt: daysAgo(9) });
  const old = daysAgo(9);
  const pr = makePr(
    { number: 6, createdAt: old },
    { closesIssues: [linkTo(issue)], lastPushAt: old, reviewRequestedAt: old },
  );
  const [card] = buildCards([pr, issue], testContext());
  expect(card.verdict.reasons.map((reason) => reason.rule)).toEqual(["maintainer-question"]);
});

test("closed and merged items are finished cards, newest first", () => {
  const merged = makePr({ number: 1, state: "merged", mergedAt: daysAgo(5) });
  const closed = makeIssue({ number: 2, state: "closed", closedAt: daysAgo(1) });
  const cards = buildCards([merged, closed], testContext());
  expect(ids(cards)).toEqual(["example/app#2", "example/app#1"]);
  for (const card of cards) {
    expect(card.verdict).toMatchObject({ state: "finished", lane: "none", reasons: [] });
  }
});

test("sorts by rule, then closest to merging, then longest wait", () => {
  const failing = (days: number) => [check("test", "failing", { completedAt: daysAgo(days) })];
  const conflict = makePr({ number: 1 }, { mergeable: "conflict" });
  const newer = makePr({ number: 2 }, { checks: failing(1) });
  const older = makePr({ number: 3 }, { checks: failing(2) });
  const approved = makePr({ number: 4 }, { checks: failing(0.5), reviewDecision: "approved" });
  const question = makePr({
    number: 5,
    comments: [maintainerComment("Why?", daysAgo(0.1))],
  });
  const waiting = makePr({ number: 6 });
  const cards = buildCards([waiting, conflict, newer, older, approved, question], testContext());
  expect(cards.map((card) => card.main.number)).toEqual([5, 4, 3, 2, 1, 6]);
});
