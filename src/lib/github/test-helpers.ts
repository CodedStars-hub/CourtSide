import type { GraphqlResult, GraphqlRunner } from "./client";
import type {
  RawActor,
  RawCheckRun,
  RawComment,
  RawIssueDetail,
  RawLinked,
  RawListItem,
  RawPrDetail,
  RawReview,
} from "./raw";

/** Invented GitHub answers for tests. No real people or comments. */

export const ME = "octo-student";
export const NOW = "2027-01-20T12:00:00Z";
export const REPO = "example/app";

export const user = (login: string): RawActor => ({ __typename: "User", login });
export const bot = (login: string): RawActor => ({ __typename: "Bot", login });
export const nodes = <T>(...list: (T | null)[]) => ({ nodes: list });

/** Nothing more to read, in either direction. */
export const lastPage = {
  hasNextPage: false,
  endCursor: null,
  hasPreviousPage: false,
  startCursor: null,
};

export function rawLinked(number: number, extra: Partial<RawLinked> = {}): RawLinked {
  return {
    __typename: "Issue",
    number,
    title: `Issue ${number}`,
    url: `https://github.com/${REPO}/issues/${number}`,
    state: "OPEN",
    createdAt: "2027-01-01T00:00:00Z",
    author: user("maya-maintains"),
    repository: { nameWithOwner: REPO },
    labels: nodes({ name: "Easy" }),
    ...extra,
  };
}

export function rawListItem(
  type: "Issue" | "PullRequest",
  number: number,
  extra: Partial<RawListItem> = {},
): RawListItem {
  const path = type === "Issue" ? "issues" : "pull";
  return {
    __typename: type,
    id: `${type}-${number}`,
    number,
    title: `${type} ${number}`,
    url: `https://github.com/${REPO}/${path}/${number}`,
    state: "OPEN",
    body: "",
    createdAt: "2027-01-01T00:00:00Z",
    updatedAt: "2027-01-10T00:00:00Z",
    closedAt: null,
    author: user(ME),
    repository: {
      nameWithOwner: REPO,
      url: `https://github.com/${REPO}`,
      owner: { __typename: "Organization", avatarUrl: `https://avatars.example/${REPO}` },
    },
    authorAssociation: "CONTRIBUTOR",
    labels: nodes(),
    assignees: nodes(),
    closedEvents: nodes(),
    ...(type === "PullRequest" && {
      mergedAt: null,
      mergedBy: null,
      isDraft: false,
      closingIssuesReferences: nodes<RawLinked>(),
    }),
    ...extra,
  };
}

export function rawComment(by: RawActor, body: string, extra: Partial<RawComment> = {}) {
  const comment: RawComment = {
    id: `comment-${body}`,
    author: by,
    authorAssociation: "NONE",
    body,
    createdAt: "2027-01-05T00:00:00Z",
    url: `https://github.com/${REPO}/pull/1#comment`,
    isMinimized: false,
    ...extra,
  };
  return comment;
}

export function rawReview(by: RawActor, extra: Partial<RawReview> = {}): RawReview {
  return {
    id: "review-1",
    author: by,
    authorAssociation: "MEMBER",
    authorCanPushToRepository: true,
    state: "COMMENTED",
    body: "",
    submittedAt: "2027-01-06T00:00:00Z",
    url: `https://github.com/${REPO}/pull/1#review`,
    ...extra,
  };
}

export function rawRun(name: string, extra: Partial<RawCheckRun> = {}): RawCheckRun {
  return {
    __typename: "CheckRun",
    name,
    status: "COMPLETED",
    conclusion: "SUCCESS",
    startedAt: "2027-01-05T00:00:00Z",
    completedAt: "2027-01-05T00:05:00Z",
    detailsUrl: null,
    checkSuite: { workflowRun: { event: "pull_request", workflow: { name: "CI" } } },
    ...extra,
  };
}

export const rollup = (...checks: RawCheckRun[]) => ({
  contexts: {
    nodes: checks,
    pageInfo: { hasNextPage: false, endCursor: null as string | null },
  },
});

type HeadCommit = NonNullable<NonNullable<RawPrDetail["headCommit"]["nodes"]>[0]>["commit"];

export function rawPr(
  number: number,
  extra: Partial<RawPrDetail> = {},
  head: Partial<HeadCommit> = {},
): RawPrDetail {
  return {
    __typename: "PullRequest",
    id: `PullRequest-${number}`,
    state: "OPEN",
    updatedAt: "2027-01-10T00:00:00Z",
    closedAt: null,
    mergedAt: null,
    isDraft: false,
    reviewDecision: "REVIEW_REQUIRED",
    mergeable: "MERGEABLE",
    comments: nodes(),
    reviews: nodes(),
    latestOpinionatedReviews: { ...nodes(), pageInfo: lastPage },
    reviewThreads: { ...nodes(), pageInfo: lastPage },
    reviewRequests: nodes(),
    reviewRequestedEvents: nodes(),
    forcePushEvents: nodes(),
    recentCommits: nodes(),
    headCommit: nodes({ commit: { checkSuites: nodes(), statusCheckRollup: null, ...head } }),
    ...extra,
  };
}

export function rawIssue(number: number, extra: Partial<RawIssueDetail> = {}): RawIssueDetail {
  return {
    __typename: "Issue",
    id: `Issue-${number}`,
    state: "OPEN",
    updatedAt: "2027-01-10T00:00:00Z",
    closedAt: null,
    comments: nodes(),
    closedByPullRequestsReferences: nodes(),
    assignedEvents: nodes(),
    ...extra,
  };
}

export type Handler = (variables: Record<string, unknown>, query: string) => GraphqlResult<unknown>;

/**
 * A pretend GitHub. Give a handler per query name; other queries get no data.
 * `calls` records the query names, in order.
 */
export function fakeGithub(handlers: Record<string, Handler>) {
  const calls: string[] = [];
  const run: GraphqlRunner = async <T>(query: string, variables: Record<string, unknown>) => {
    const name = query.match(/query (\w+)/)![1];
    calls.push(name);
    const answer = handlers[name]?.(variables, query) ?? { data: {} };
    return answer as GraphqlResult<T>;
  };
  return { run, calls };
}

export const searchPage = (
  items: RawListItem[],
  issueCount = items.length,
  endCursor: string | null = null,
) => ({
  data: {
    search: { issueCount, pageInfo: { hasNextPage: endCursor !== null, endCursor }, nodes: items },
  },
});

/** Answers searches whose text includes a key with that key's items, others with nothing. */
export function searchHandler(bySearch: Record<string, RawListItem[]>): Handler {
  return ({ q }) => {
    const key = Object.keys(bySearch).find((text) => String(q).includes(text));
    return searchPage(key ? bySearch[key] : []);
  };
}
