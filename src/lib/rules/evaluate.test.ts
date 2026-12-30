import { expect, test } from "vitest";
import {
  check,
  comment,
  daysAgo,
  makeIssue,
  makePr,
  maintainerComment,
  ME,
  person,
  review,
  thread,
} from "@/fixtures/builders";
import { demoPreferences, demoWork } from "@/fixtures/demo";
import type { RuleContext, Verdict, WorkItem } from "@/lib/types";
import { evaluate, RULES } from "./index";
import { testContext, testProgram } from "./test-helpers";

/** Plain checks instead of `expect`, which is slow when called 100,000 times. */
function hasOneClearState(verdict: Verdict, item: WorkItem): boolean {
  const lanes = {
    "your-turn": ["do-now", "do-soon"],
    "their-turn": ["waiting", "none"],
    finished: ["none"],
  };
  return (
    lanes[verdict.state].includes(verdict.lane) &&
    (verdict.state === "your-turn") === verdict.reasons.length > 0 &&
    verdict.label === (verdict.reasons[0]?.label ?? null) &&
    (verdict.nextActor !== null) === (verdict.lane === "waiting") &&
    (verdict.waitingFor !== null) === (verdict.state === "their-turn") &&
    !Number.isNaN(Date.parse(verdict.since)) &&
    !(item.state === "open" && verdict.state === "finished")
  );
}

function expectOneClearState(verdict: Verdict, item: WorkItem) {
  if (!hasOneClearState(verdict, item)) {
    throw new Error(`Unclear state: ${JSON.stringify({ verdict, item }, null, 2)}`);
  }
}

test("every demo item has exactly one state", () => {
  const now = "2027-01-20T12:00:00Z";
  const prefs = demoPreferences(now);
  const context = testContext({
    programs: [testProgram()],
    programOverrides: prefs.programOverrides,
  });
  const { items } = demoWork(now);
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) expectOneClearState(evaluate(item, context), item);
});

test("every combination of signals gives exactly one state", () => {
  const contexts: RuleContext[] = [testContext(), testContext({ programs: [testProgram()] })];
  const states = ["open", "closed", "merged"] as const;
  const authors = [ME, "sam"];
  const details = ["full", "partial", "light"] as const;
  const merges = ["yes", "conflict", "unknown"] as const;
  const reviewLists = [
    [],
    [review("approved", daysAgo(2))],
    [review("changes-requested", daysAgo(2))],
  ];
  const checkLists = [
    [],
    [check("test", "failing")],
    [check("test", "failing", { failsOnDefaultBranch: null })],
  ];
  const commentLists = [
    [],
    [maintainerComment("Why?", daysAgo(1))],
    [comment("stale[bot]", "Stale. It will be closed soon.", daysAgo(1))],
  ];
  const pushes = [null, daysAgo(1.5), daysAgo(20)];

  let count = 0;
  for (const state of states)
    for (const author of authors)
      for (const detail of details)
        for (const mergeable of merges)
          for (const reviews of reviewLists)
            for (const checks of checkLists)
              for (const comments of commentLists)
                for (const lastPushAt of pushes)
                  for (const isDraft of [true, false]) {
                    const item = makePr(
                      { state, author: person(author), detail, comments, createdAt: daysAgo(30) },
                      { mergeable, reviews, checks, lastPushAt, isDraft, reviewRequestedAt: null },
                    );
                    for (const context of contexts) {
                      expectOneClearState(evaluate(item, context), item);
                      count++;
                    }
                  }
  expect(count).toBe(3 * 2 * 3 * 3 * 3 * 3 * 3 * 3 * 2 * 2);

  for (const state of ["open", "closed"] as const)
    for (const author of authors)
      for (const assignees of [[], [person(ME)], [person("sam")]])
        for (const comments of commentLists)
          for (const assignedToMeAt of [null, daysAgo(1), daysAgo(20)]) {
            const item = makeIssue(
              { state, author: person(author), assignees, comments },
              { assignedToMeAt },
            );
            expectOneClearState(evaluate(item, testContext()), item);
          }
});

test("the highest-ranked reason is the headline, and Do now comes first", () => {
  const pr = makePr(
    { comments: [maintainerComment("Can you explain this?", daysAgo(0.5))] },
    { mergeable: "conflict", checks: [check("test", "failing")] },
  );
  const verdict = evaluate(pr, testContext());
  expect(verdict.reasons.map((reason) => reason.rule)).toEqual([
    "maintainer-question",
    "checks-failing",
    "merge-conflict",
  ]);
  expect(verdict).toMatchObject({ lane: "do-now", label: "Reply" });
});

test("their turn: names the next person when known", () => {
  const next = (...args: Parameters<typeof makePr>) => {
    const { state, nextActor, waitingFor } = evaluate(makePr(...args), testContext());
    return { state, nextActor, waitingFor };
  };
  expect(next()).toEqual({
    state: "their-turn",
    nextActor: "@maya-maintains",
    waitingFor: "Waiting for @maya-maintains to review it.",
  });

  const approval = review("approved", daysAgo(0.5), { author: person("sam") });
  expect(next({}, { reviewDecision: "approved", reviews: [approval] })).toMatchObject({
    nextActor: "@sam",
    waitingFor: "Waiting for @sam to merge it.",
  });
  expect(next({}, { checks: [check("build", "needs-approval")] })).toMatchObject({
    nextActor: "a maintainer",
    waitingFor: "Waiting for a maintainer to allow the checks to run.",
  });

  const answered = thread([
    maintainerComment("Why?", daysAgo(2), "leo"),
    comment(ME, "It is faster.", daysAgo(1)),
  ]);
  expect(next({}, { requestedReviewers: [], threads: [answered] })).toMatchObject({
    nextActor: "@leo",
    waitingFor: "Waiting for @leo to check your answers.",
  });
});

test("their turn: a team is not written as a user name", () => {
  const verdict = evaluate(makePr({}, { requestedReviewers: ["a team"] }), testContext());
  expect(verdict).toMatchObject({
    nextActor: "a team",
    waitingFor: "Waiting for a team to review it.",
  });
  const both = makePr({}, { requestedReviewers: ["a team", "sam"] });
  expect(evaluate(both, testContext()).nextActor).toBe("@sam");
});

test("their turn: an issue I opened waits to be assigned", () => {
  const issue = makeIssue(
    { author: person(ME), myRoles: ["author"], assignees: [] },
    { assignedToMeAt: null },
  );
  expect(evaluate(issue, testContext())).toMatchObject({
    state: "their-turn",
    lane: "waiting",
    nextActor: "a maintainer",
  });
});

test("incomplete details show Checking", () => {
  const verdict = evaluate(makePr({ detail: "partial" }), testContext());
  expect(verdict).toMatchObject({ isChecking: true, state: "their-turn" });
});

test("user names are compared without looking at upper and lower case", () => {
  const pr = makePr({}, { mergeable: "conflict" });
  expect(evaluate(pr, testContext({ me: "Octo-Student" })).state).toBe("your-turn");
});

test("each rule has its own id and explanation, in the order of the handoff", () => {
  expect(RULES.map((rule) => rule.id)).toEqual([
    "stale-warning",
    "issue-at-risk",
    "deadline-close",
    "changes-requested",
    "unresolved-threads",
    "maintainer-question",
    "cla-needed",
    "checks-failing",
    "re-request-review",
    "merge-conflict",
    "unclear-comment",
    "start-assigned",
    "draft-idle",
    "label-missing",
    "follow-up",
  ]);
  expect(new Set(RULES.map((rule) => rule.why)).size).toBe(RULES.length);
});
