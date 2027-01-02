import type {
  Check,
  Comment,
  IssueDetails,
  LinkedItem,
  Person,
  PullRequestDetails,
  Review,
  ReviewThread,
  WorkItem,
} from "@/lib/types";

/**
 * Short helpers that build synthetic data for tests and the demo.
 * Give only the fields the test is about; the rest get calm defaults.
 */

/** The fixed clock for tests. */
export const NOW = "2027-01-20T12:00:00Z";
export const ME = "octo-student";

/** ISO time `days` before `now`. */
export function daysAgo(days: number, now: string = NOW): string {
  return new Date(Date.parse(now) - days * 86_400_000).toISOString();
}

export function person(login: string): Person {
  return { login, isBot: login.endsWith("[bot]") };
}

let nextId = 1;
const id = (prefix: string) => `${prefix}-${nextId++}`;

export function comment(
  by: string,
  body: string,
  createdAt: string,
  extra: Partial<Comment> = {},
): Comment {
  const commentId = id("comment");
  return {
    id: commentId,
    author: person(by),
    isMaintainer: false,
    body,
    createdAt,
    url: `https://github.com/example/app/issues/1#${commentId}`,
    ...extra,
  };
}

/** A comment by a maintainer. */
export function maintainerComment(body: string, createdAt: string, by = "maya-maintains"): Comment {
  return comment(by, body, createdAt, { isMaintainer: true });
}

export function review(
  state: Review["state"],
  submittedAt: string,
  extra: Partial<Review> = {},
): Review {
  const reviewId = id("review");
  return {
    id: reviewId,
    author: person("maya-maintains"),
    isMaintainer: true,
    state,
    body: "",
    submittedAt,
    url: `https://github.com/example/app/pull/1#${reviewId}`,
    ...extra,
  };
}

export function thread(comments: Comment[], extra: Partial<ReviewThread> = {}): ReviewThread {
  return {
    id: id("thread"),
    isResolved: false,
    isOutdated: false,
    path: "src/index.ts",
    url: comments[0]?.url ?? "https://github.com/example/app/pull/1",
    comments,
    ...extra,
  };
}

export function check(name: string, state: Check["state"], extra: Partial<Check> = {}): Check {
  return {
    name,
    state,
    url: "https://github.com/example/app/pull/1/checks",
    completedAt: null,
    failsOnDefaultBranch: false,
    ...extra,
  };
}

type ItemInput = Partial<Omit<WorkItem, "repo" | "pr" | "issue">> & { repo?: string };

function base(kind: "pull" | "issues", input: ItemInput): Omit<WorkItem, "pr" | "issue"> {
  const { repo: fullName = "example/app", ...rest } = input;
  const [owner, name] = fullName.split("/");
  const number = input.number ?? 1;
  const repoUrl = `https://github.com/${fullName}`;
  return {
    id: `${fullName}#${number}`,
    repo: { owner, name, fullName, url: repoUrl, isMine: owner === ME, isOrg: owner !== ME },
    number,
    title: "Handle empty input",
    url: `${repoUrl}/${kind}/${number}`,
    body: "",
    state: "open",
    author: person(ME),
    assignees: [],
    myRoles: ["author"],
    mentionsMe: false,
    isInsider: owner === ME,
    labels: [],
    createdAt: daysAgo(3),
    updatedAt: daysAgo(1),
    closedAt: null,
    mergedAt: null,
    comments: [],
    detail: "full",
    ...rest,
  };
}

/** An open PR by me: reviews requested yesterday, checks fine, nothing to do. */
export function makePr(input: ItemInput = {}, pr: Partial<PullRequestDetails> = {}): WorkItem {
  return {
    ...base("pull", input),
    issue: null,
    pr: {
      isDraft: false,
      reviewDecision: "review-required",
      reviews: [],
      threads: [],
      requestedReviewers: ["maya-maintains"],
      reviewRequestedAt: daysAgo(1),
      checks: [],
      mergeable: "yes",
      lastPushAt: daysAgo(1),
      closesIssues: [],
      ...pr,
    },
  };
}

/** An open issue assigned to me yesterday, opened by someone else. */
export function makeIssue(input: ItemInput = {}, issue: Partial<IssueDetails> = {}): WorkItem {
  return {
    ...base("issues", {
      author: person("maya-maintains"),
      assignees: [person(ME)],
      myRoles: ["assignee"],
      ...input,
    }),
    pr: null,
    issue: { linkedPullRequests: [], assignedToMeAt: daysAgo(1), ...issue },
  };
}

/** The short form of an item, for `closesIssues` and `linkedPullRequests`. */
export function linkTo(item: WorkItem): LinkedItem {
  const { id, number, title, url, state, author, createdAt, labels } = item;
  return { id, number, title, url, state, author, createdAt, labels };
}
