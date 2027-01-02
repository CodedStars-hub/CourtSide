/**
 * The shape of GitHub's answers to the queries in queries.ts.
 * Only this folder may use these types. Everything else uses src/lib/types.ts.
 */

export interface Nodes<T> {
  /** GitHub puts null in place of anything it could not load. */
  nodes: (T | null)[] | null;
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

/** null when the account was deleted. */
export type RawActor = { __typename: string; login: string } | null;

export interface RawRepo {
  nameWithOwner: string;
  url: string;
  owner: { __typename: string; avatarUrl: string };
}

export interface RawLinked {
  __typename: "Issue" | "PullRequest";
  number: number;
  title: string;
  url: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  createdAt: string;
  author: RawActor;
  repository: { nameWithOwner: string };
  labels: Nodes<{ name: string }> | null;
}

/** What the searches return for each item. */
export interface RawListItem extends RawLinked {
  id: string;
  body: string;
  updatedAt: string;
  closedAt: string | null;
  repository: RawRepo;
  authorAssociation: string;
  assignees: Nodes<{ login: string }>;
  closedEvents: Nodes<{ actor: RawActor }>;
  /** Pull requests only. */
  mergedAt?: string | null;
  mergedBy?: RawActor;
  isDraft?: boolean;
  closingIssuesReferences?: Nodes<RawLinked> | null;
}

export interface RawComment {
  id: string;
  author: RawActor;
  authorAssociation: string;
  body: string;
  createdAt: string;
  url: string;
  isMinimized: boolean;
}

export interface RawReview {
  id: string;
  author: RawActor;
  authorAssociation: string;
  authorCanPushToRepository: boolean;
  state: "PENDING" | "COMMENTED" | "APPROVED" | "CHANGES_REQUESTED" | "DISMISSED";
  body: string;
  submittedAt: string | null;
  url: string;
}

export interface RawThread {
  id: string;
  isResolved: boolean;
  isOutdated: boolean;
  path: string;
  comments: Nodes<RawComment>;
}

export type RawThreads = Nodes<RawThread> & {
  pageInfo: { hasPreviousPage: boolean; startCursor: string | null };
};

export interface RawViewer {
  login: string;
  databaseId: number | null;
  avatarUrl: string;
}

export interface RawCheckRun {
  __typename: "CheckRun";
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
  detailsUrl: string | null;
  checkSuite: {
    workflowRun: { event: string; workflow: { name: string } } | null;
  } | null;
}

export interface RawStatusContext {
  __typename: "StatusContext";
  context: string;
  state: "EXPECTED" | "ERROR" | "FAILURE" | "PENDING" | "SUCCESS";
  createdAt: string;
  targetUrl: string | null;
}

export type RawCheck = RawCheckRun | RawStatusContext;

export interface RawRollup {
  contexts: Nodes<RawCheck> & { pageInfo: PageInfo };
}

export interface RawCheckSuite {
  createdAt: string;
  conclusion: string | null;
  workflowRun: { url: string; workflow: { name: string } } | null;
}

export interface RawCommit {
  committedDate: string;
  committedViaWeb: boolean;
  author: { user: { login: string } | null } | null;
  committer: { user: { login: string } | null } | null;
}

export interface RawDetailBase {
  id: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  updatedAt: string;
  closedAt: string | null;
  comments: Nodes<RawComment>;
}

export interface RawPrDetail extends RawDetailBase {
  __typename: "PullRequest";
  mergedAt: string | null;
  isDraft: boolean;
  reviewDecision: "APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null;
  mergeable: "MERGEABLE" | "CONFLICTING" | "UNKNOWN";
  reviews: Nodes<RawReview> | null;
  /** Each person's latest approval or change request, however old. */
  latestOpinionatedReviews: (Nodes<RawReview> & { pageInfo: PageInfo }) | null;
  /** The newest ones. Older ones are on earlier pages. */
  reviewThreads: RawThreads;
  reviewRequests: Nodes<{
    requestedReviewer: { __typename: string; login?: string } | null;
  }> | null;
  /** Oldest first. */
  reviewRequestedEvents: Nodes<{ createdAt: string; actor: RawActor }>;
  forcePushEvents: Nodes<{ createdAt: string; actor: RawActor }>;
  /** Oldest first, so the head commit is last. */
  recentCommits: Nodes<{ commit: RawCommit }>;
  headCommit: Nodes<{
    commit: {
      checkSuites: Nodes<RawCheckSuite> | null;
      statusCheckRollup: RawRollup | null;
    };
  }>;
}

export interface RawIssueDetail extends RawDetailBase {
  __typename: "Issue";
  closedByPullRequestsReferences: Nodes<RawLinked> | null;
  assignedEvents: Nodes<{ createdAt: string; assignee: { login?: string } | null }>;
}

export type RawDetail = RawPrDetail | RawIssueDetail;

/** The newest commits of a repo's default branch, newest first. */
export interface RawDefaultBranch {
  defaultBranchRef: {
    target: { history?: Nodes<{ statusCheckRollup: RawRollup | null }> } | null;
  } | null;
}

/** Recent pull requests of a repo, used to see how fast maintainers answer. */
export interface RawResponseTimes {
  pullRequests: Nodes<{
    createdAt: string;
    author: RawActor;
    authorAssociation: string;
    comments: Nodes<{ author: RawActor; authorAssociation: string; createdAt: string }>;
    reviews: Nodes<{
      author: RawActor;
      authorAssociation: string;
      authorCanPushToRepository: boolean;
      submittedAt: string | null;
    }> | null;
  }>;
}
