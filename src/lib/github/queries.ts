/** Every query sent to GitHub. All are read-only. */

const RATE_LIMIT = "rateLimit { cost remaining resetAt }";

const LINKED_FIELDS = `
  __typename number title url state createdAt
  author { __typename login }
  repository { nameWithOwner }
  labels(first: 20) { nodes { name } }`;

/** The same fields for both types, plus what only a pull request has. */
const LIST_FIELDS = `
  id __typename number title url state body createdAt updatedAt closedAt
  author { __typename login }
  authorAssociation
  repository { nameWithOwner url owner { __typename avatarUrl(size: 96) } }
  labels(first: 30) { nodes { name } }
  assignees(first: 10) { nodes { login } }
  closedEvents: timelineItems(last: 1, itemTypes: [CLOSED_EVENT]) {
    nodes { ... on ClosedEvent { actor { __typename login } } }
  }`;

const PR_LIST_FIELDS = `
  ${LIST_FIELDS}
  mergedAt isDraft mergedBy { __typename login }
  closingIssuesReferences(first: 5) { nodes { ${LINKED_FIELDS} } }`;

/** One query per type, because GitHub charges for every field a search could return. */
function searchQuery(fragment: string): string {
  return `
query Search($q: String!, $first: Int!, $after: String) {
  ${RATE_LIMIT}
  search(type: ISSUE, query: $q, first: $first, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes { ${fragment} }
  }
}`;
}

export const SEARCH_ISSUES_QUERY = searchQuery(`... on Issue { ${LIST_FIELDS} }`);
export const SEARCH_PRS_QUERY = searchQuery(`... on PullRequest { ${PR_LIST_FIELDS} }`);

const COMMENT_FIELDS = `
  id author { __typename login } authorAssociation body createdAt url isMinimized`;

const CONTEXT_FIELDS = `
  pageInfo { hasNextPage endCursor }
  nodes {
    __typename
    ... on CheckRun {
      name status conclusion startedAt completedAt detailsUrl
      checkSuite { workflowRun { event workflow { name } } }
    }
    ... on StatusContext { context state createdAt targetUrl }
  }`;

const REVIEW_FIELDS = `
  id author { __typename login } authorAssociation authorCanPushToRepository
  state body submittedAt url`;

const THREAD_FIELDS = `
  pageInfo { hasPreviousPage startCursor }
  nodes {
    id isResolved isOutdated path
    comments(last: 10) { nodes { ${COMMENT_FIELDS} } }
  }`;

/** Whose token this is. Logins can be renamed, so we ask every time. */
export const VIEWER_QUERY = `
query Viewer { ${RATE_LIMIT} viewer { login databaseId avatarUrl } }`;

/**
 * Details for open items. "last" is used because the latest activity decides
 * whose turn it is. On a busy pull request every reply in a thread counts as a
 * review, which pushes real change requests out of the last 40. So each
 * person's latest approval or change request is read separately.
 *
 * Team names need the read:org permission. Asking for one would make GitHub
 * reject the whole query, because we sign in with no scopes. So for a team we
 * read only __typename.
 */
export const DETAILS_QUERY = `
query Details($ids: [ID!]!) {
  ${RATE_LIMIT}
  nodes(ids: $ids) {
    __typename
    ... on Issue {
      id state updatedAt closedAt
      comments(last: 30) { nodes { ${COMMENT_FIELDS} } }
      closedByPullRequestsReferences(first: 20, includeClosedPrs: true) {
        nodes { ${LINKED_FIELDS} }
      }
      assignedEvents: timelineItems(last: 20, itemTypes: [ASSIGNED_EVENT]) {
        nodes { ... on AssignedEvent { createdAt assignee { ... on User { login } } } }
      }
    }
    ... on PullRequest {
      id state updatedAt closedAt mergedAt isDraft reviewDecision mergeable
      comments(last: 30) { nodes { ${COMMENT_FIELDS} } }
      reviews(last: 40) { nodes { ${REVIEW_FIELDS} } }
      latestOpinionatedReviews(first: 50) {
        pageInfo { hasNextPage endCursor }
        nodes { ${REVIEW_FIELDS} }
      }
      reviewThreads(last: 50) { ${THREAD_FIELDS} }
      reviewRequests(first: 20) {
        nodes {
          requestedReviewer {
            __typename
            ... on User { login }
            ... on Bot { login }
            ... on Mannequin { login }
          }
        }
      }
      reviewRequestedEvents: timelineItems(last: 10, itemTypes: [REVIEW_REQUESTED_EVENT]) {
        nodes { ... on ReviewRequestedEvent { createdAt actor { __typename login } } }
      }
      forcePushEvents: timelineItems(last: 10, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) {
        nodes { ... on HeadRefForcePushedEvent { createdAt actor { __typename login } } }
      }
      recentCommits: commits(last: 20) {
        nodes {
          commit {
            committedDate committedViaWeb
            author { user { login } }
            committer { user { login } }
          }
        }
      }
      headCommit: commits(last: 1) {
        nodes {
          commit {
            checkSuites(first: 50) {
              nodes { createdAt conclusion workflowRun { url workflow { name } } }
            }
            statusCheckRollup { contexts(first: 100) { ${CONTEXT_FIELDS} } }
          }
        }
      }
    }
  }
}`;

/** Older review threads. */
export const MORE_THREADS_QUERY = `
query MoreThreads($id: ID!, $before: String) {
  ${RATE_LIMIT}
  node(id: $id) {
    ... on PullRequest { reviewThreads(last: 50, before: $before) { ${THREAD_FIELDS} } }
  }
}`;

/** The rest of a long list of checks. */
export const MORE_CHECKS_QUERY = `
query MoreChecks($id: ID!, $after: String) {
  ${RATE_LIMIT}
  node(id: $id) {
    ... on PullRequest {
      headCommit: commits(last: 1) {
        nodes {
          commit { statusCheckRollup { contexts(first: 100, after: $after) { ${CONTEXT_FIELDS} } } }
        }
      }
    }
  }
}`;

export const MERGEABLE_QUERY = `
query Mergeable($ids: [ID!]!) {
  ${RATE_LIMIT}
  nodes(ids: $ids) { ... on PullRequest { id mergeable } }
}`;

export interface RepoName {
  owner: string;
  name: string;
}

/**
 * One query about many repos. Each part gets an alias ("r0", "r1") and its
 * names travel as variables, so nothing from GitHub text becomes query code.
 */
function perRepoQuery(repos: RepoName[], fields: (index: number) => string, extraParams = "") {
  const params = repos.map((_, i) => `$o${i}: String!, $n${i}: String!`).join(", ");
  const parts = repos.map(
    (_, i) => `r${i}: repository(owner: $o${i}, name: $n${i}) { ${fields(i)} }`,
  );
  const variables: Record<string, unknown> = {};
  repos.forEach((repo, i) => {
    variables[`o${i}`] = repo.owner;
    variables[`n${i}`] = repo.name;
  });
  return {
    query: `query PerRepo(${params}${extraParams}) { ${RATE_LIMIT} ${parts.join("\n")} }`,
    variables,
  };
}

/** Checks on the newest commits. The very newest may still be running, so take a few. */
export function defaultBranchChecksQuery(repos: RepoName[]) {
  return perRepoQuery(
    repos,
    () => `
    defaultBranchRef {
      target {
        ... on Commit {
          history(first: 5) {
            nodes { statusCheckRollup { contexts(first: 100) { ${CONTEXT_FIELDS} } } }
          }
        }
      }
    }`,
  );
}

/** Issues named in a pull request's text, by number. */
export function issuesByNumberQuery(issues: (RepoName & { number: number })[]) {
  const numbers = issues.map((_, i) => `, $i${i}: Int!`).join("");
  const built = perRepoQuery(issues, (i) => `issue(number: $i${i}) { ${LINKED_FIELDS} }`, numbers);
  issues.forEach((issue, i) => {
    built.variables[`i${i}`] = issue.number;
  });
  return built;
}

/** 50 recent pull requests usually include 20 from outside the team. */
export function responseTimesQuery(repos: RepoName[]) {
  return perRepoQuery(
    repos,
    () => `
    pullRequests(first: 50, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes {
        createdAt author { __typename login } authorAssociation
        comments(first: 10) { nodes { author { __typename login } authorAssociation createdAt } }
        reviews(first: 5) {
          nodes {
            author { __typename login } authorAssociation authorCanPushToRepository submittedAt
          }
        }
      }
    }`,
  );
}
