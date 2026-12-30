import { describe, expect, test } from "vitest";
import { addDetails, toLightItem } from "./convert";
import type { BranchFailures } from "./convert-checks";
import type { RawCommit, RawPrDetail } from "./raw";
import {
  bot,
  lastPage,
  ME,
  nodes,
  NOW,
  rawComment,
  rawIssue,
  rawLinked,
  rawListItem,
  rawPr,
  rawReview,
  rawRun,
  rollup,
  user,
} from "./test-helpers";

const noFacts = { commentedByMe: false, mentionsMe: false };
const facts = { me: ME, now: NOW };
const lightPr = toLightItem(rawListItem("PullRequest", 1), ME, noFacts);
const convertPr = (raw: RawPrDetail, branchFailures?: BranchFailures) =>
  addDetails(lightPr, raw, { ...facts, branchFailures });

describe("list items", () => {
  test("a merged pull request keeps labels, dates and linked issues", () => {
    const item = toLightItem(
      rawListItem("PullRequest", 7, {
        state: "MERGED",
        mergedAt: "2027-01-09T00:00:00Z",
        mergedBy: user("maya-maintains"),
        labels: nodes({ name: "SWoC27" }, null),
        closingIssuesReferences: nodes(rawLinked(3)),
      }),
      ME,
      noFacts,
    );
    expect(item).toMatchObject({
      id: "example/app#7",
      state: "merged",
      mergedAt: "2027-01-09T00:00:00Z",
      closedBy: "maya-maintains",
      labels: ["SWoC27"],
      detail: "light",
      myRoles: ["author"],
      issue: null,
      pr: { closesIssues: [{ id: "example/app#3", labels: ["Easy"], state: "open" }] },
    });
  });

  test("knows who closed an item, but not while it is open again", () => {
    const closedEvents = nodes({ actor: user("sam") });
    const closedBy = (state: "OPEN" | "CLOSED", events = closedEvents) =>
      toLightItem(rawListItem("Issue", 2, { state, closedEvents: events }), ME, noFacts).closedBy;
    expect(closedBy("CLOSED")).toBe("sam");
    expect(closedBy("CLOSED", nodes())).toBeNull();
    expect(closedBy("OPEN")).toBeNull();
  });

  test("roles are combined, ignoring the case of the login", () => {
    const raw = rawListItem("Issue", 2, { assignees: nodes({ login: "Octo-Student" }) });
    const item = toLightItem(raw, ME, { commentedByMe: true, mentionsMe: false });
    expect(item.myRoles).toEqual(["author", "assignee", "commenter"]);
  });

  test("a deleted author becomes ghost, and only my repos are mine", () => {
    const raw = rawListItem("Issue", 2, { author: null });
    expect(toLightItem(raw, ME, noFacts)).toMatchObject({
      author: { login: "ghost" },
      myRoles: [],
      repo: { isMine: false },
    });
    const mine = { nameWithOwner: "Octo-Student/notes", url: "https://github.com/x" };
    expect(toLightItem({ ...raw, repository: mine }, ME, noFacts).repo.isMine).toBe(true);
  });
});

describe("maintainers and bots", () => {
  test("write access seen in a review also counts for that person's comments", () => {
    const item = convertPr(
      rawPr(1, {
        reviews: nodes(rawReview(user("sam"), { authorAssociation: "CONTRIBUTOR" })),
        comments: nodes(
          rawComment(user("sam"), "a", { authorAssociation: "CONTRIBUTOR" }),
          rawComment(user("visitor"), "b"),
          rawComment(user("olu"), "c", { authorAssociation: "OWNER" }),
          rawComment(bot("helper"), "d", { authorAssociation: "MEMBER" }),
        ),
      }),
    );
    expect(item.comments.map((c) => c.isMaintainer)).toEqual([true, false, true, false]);
    expect(item.comments[3].author.isBot).toBe(true);
    expect(item.pr!.reviews[0].isMaintainer).toBe(true);
  });

  test("leaves out hidden comments and unsent reviews", () => {
    const item = convertPr(
      rawPr(1, {
        comments: nodes(rawComment(user("spam"), "buy", { isMinimized: true }), null),
        reviews: nodes(rawReview(user(ME), { state: "PENDING", submittedAt: null })),
      }),
    );
    expect(item.comments).toEqual([]);
    expect(item.pr!.reviews).toEqual([]);
  });
});

test("converts threads, requests, draft, decision and mentions", () => {
  const item = convertPr(
    rawPr(1, {
      isDraft: true,
      reviewDecision: "CHANGES_REQUESTED",
      mergeable: "CONFLICTING",
      reviewThreads: {
        ...nodes({
          id: "t",
          isResolved: false,
          isOutdated: true,
          path: "a.ts",
          comments: nodes(rawComment(user("sam"), `@${ME} rename this?`)),
        }),
        pageInfo: lastPage,
      },
      reviewRequests: nodes(
        { requestedReviewer: { __typename: "User", login: "sam" } },
        { requestedReviewer: { __typename: "Team" } },
        { requestedReviewer: null },
      ),
      reviewRequestedEvents: nodes(
        { createdAt: "2027-01-02T00:00:00Z", actor: user(ME) },
        { createdAt: "2027-01-04T00:00:00Z", actor: user("sam") },
      ),
    }),
  );
  expect(item).toMatchObject({
    detail: "full",
    mentionsMe: true,
    pr: {
      isDraft: true,
      reviewDecision: "changes-requested",
      mergeable: "conflict",
      requestedReviewers: ["sam", "a team", "a team"],
      reviewRequestedAt: "2027-01-04T00:00:00Z",
      reviewRequestedByMeAt: "2027-01-02T00:00:00Z",
      threads: [{ isOutdated: true, path: "a.ts" }],
    },
  });
});

test("the newer state in the details wins over the search result", () => {
  const item = convertPr(rawPr(1, { state: "MERGED", mergedAt: NOW }));
  expect(item).toMatchObject({ state: "merged", mergedAt: NOW });
});

test("keeps a change request that many thread replies pushed out of the recent reviews", () => {
  const request = rawReview(user("sam"), {
    id: "request",
    state: "CHANGES_REQUESTED",
    submittedAt: "2027-01-02T00:00:00Z",
  });
  const reply = rawReview(user("sam"), { id: "reply", submittedAt: "2027-01-08T00:00:00Z" });
  const approval = rawReview(user("olu"), {
    id: "approval",
    state: "APPROVED",
    submittedAt: "2027-01-05T00:00:00Z",
  });
  const item = convertPr(
    rawPr(1, {
      reviews: nodes(approval, reply),
      latestOpinionatedReviews: { ...nodes(request, approval), pageInfo: lastPage },
    }),
  );
  expect(item.pr!.reviews.map((review) => review.id)).toEqual(["request", "approval", "reply"]);
});

describe("checks", () => {
  const withChecks = (...checks: ReturnType<typeof rawRun>[]) =>
    rawPr(1, {}, { statusCheckRollup: rollup(...checks) });

  test("keeps only the newest run of a check", () => {
    const old = rawRun("test", { conclusion: "FAILURE" });
    const rerun = rawRun("test", { startedAt: "2027-01-06T00:00:00Z" });
    expect(convertPr(withChecks(rerun, old)).pr!.checks).toMatchObject([{ state: "passing" }]);
  });

  test("tells a contributor's task apart from a maintainer's approval", () => {
    const raw = rawPr(
      1,
      {},
      {
        statusCheckRollup: rollup(rawRun("DCO", { conclusion: "ACTION_REQUIRED" })),
        checkSuites: nodes({
          createdAt: "2027-01-05T00:00:00Z",
          conclusion: "ACTION_REQUIRED",
          workflowRun: { url: "", workflow: { name: "CI" } },
        }),
      },
    );
    expect(convertPr(raw).pr!.checks.map((c) => [c.name, c.state])).toEqual([
      ["DCO", "failing"],
      ["CI", "needs-approval"],
    ]);
  });

  test("running, skipped and protected steps", () => {
    const checks = convertPr(
      withChecks(
        rawRun("a", { status: "IN_PROGRESS", conclusion: null }),
        rawRun("b", { conclusion: "SKIPPED" }),
        rawRun("c", { status: "WAITING", conclusion: null }),
      ),
    ).pr!.checks;
    expect(checks.map((c) => c.state)).toEqual(["pending", "passing", "needs-approval"]);
  });
});

describe("last push", () => {
  const commit = (committer: string | null, date: string, extra: Partial<RawCommit> = {}) => ({
    commit: {
      committedDate: date,
      committedViaWeb: false,
      author: committer ? { user: { login: ME } } : null,
      committer: { user: committer ? { login: committer } : null },
      ...extra,
    },
  });
  const suite = (createdAt: string) => ({ createdAt, conclusion: null, workflowRun: null });
  const lastPush = (raw: RawPrDetail) => convertPr(raw).pr!.lastPushAt;

  test("uses the first check time when a commit was pushed days after it was written", () => {
    const raw = rawPr(
      1,
      { recentCommits: nodes(commit(ME, "2027-01-02T00:00:00Z")) },
      { checkSuites: nodes(suite("2027-01-08T00:00:00Z"), suite("2027-01-07T00:00:00Z")) },
    );
    expect(lastPush(raw)).toBe("2027-01-07T00:00:00.000Z");
  });

  test("ignores a maintainer's push after mine", () => {
    const raw = rawPr(
      1,
      {
        recentCommits: nodes(
          commit(ME, "2027-01-02T00:00:00Z"),
          commit("maya-maintains", "2027-01-09T00:00:00Z"),
        ),
        forcePushEvents: nodes({
          createdAt: "2027-01-09T00:00:00Z",
          actor: user("maya-maintains"),
        }),
      },
      { checkSuites: nodes(suite("2027-01-09T00:00:01Z")) },
    );
    expect(lastPush(raw)).toBe("2027-01-02T00:00:00.000Z");
  });

  test("for commits made on github.com, the author is who counts", () => {
    const web = { committedViaWeb: true, author: { user: { login: "maya-maintains" } } };
    const raw = rawPr(1, {
      recentCommits: nodes(commit("web-flow", "2027-01-09T00:00:00Z", web)),
    });
    expect(lastPush(raw)).toBeNull();
  });

  test("counts my force push, and never goes into the future", () => {
    const raw = rawPr(1, {
      recentCommits: nodes(commit(ME, "2027-01-02T00:00:00Z")),
      forcePushEvents: nodes({ createdAt: "2027-01-06T00:00:00Z", actor: user(ME) }),
    });
    expect(lastPush(raw)).toBe("2027-01-06T00:00:00.000Z");
    const wrongClock = rawPr(1, { recentCommits: nodes(commit(null, "2030-01-01T00:00:00Z")) });
    expect(lastPush(wrongClock)).toBe("2027-01-20T12:00:00.000Z");
  });
});

test("an issue knows when it was last assigned to me, and its pull requests", () => {
  const raw = rawIssue(2, {
    assignedEvents: nodes(
      { createdAt: "2027-01-03T00:00:00Z", assignee: { login: ME } },
      { createdAt: "2027-01-08T00:00:00Z", assignee: { login: ME } },
      { createdAt: "2027-01-09T00:00:00Z", assignee: { login: "sam" } },
    ),
    closedByPullRequestsReferences: nodes(rawLinked(9, { __typename: "PullRequest" })),
  });
  const assigned = rawListItem("Issue", 2, { assignees: nodes({ login: ME }) });
  const item = addDetails(toLightItem(assigned, ME, noFacts), raw, facts);
  expect(item.issue).toMatchObject({
    assignedToMeAt: "2027-01-08T00:00:00Z",
    linkedPullRequests: [{ id: "example/app#9" }],
  });

  const unassigned = toLightItem(rawListItem("Issue", 2), ME, noFacts);
  expect(addDetails(unassigned, raw, facts).issue!.assignedToMeAt).toBeNull();
});
