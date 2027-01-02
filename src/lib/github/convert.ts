import type {
  Comment,
  IssueDetails,
  LinkedItem,
  MyRole,
  Person,
  PullRequestDetails,
  Repo,
  Review,
  ReviewThread,
  WorkItem,
} from "@/lib/types";
import { convertChecks, type BranchFailures } from "./convert-checks";
import { lastPushByMe } from "./last-push";
import type {
  Nodes,
  RawActor,
  RawComment,
  RawDetail,
  RawIssueDetail,
  RawLinked,
  RawListItem,
  RawPrDetail,
  RawReview,
} from "./raw";
import { mentions } from "./text";

/** Turns GitHub's answers into the app's own types. No network calls here. */

/** Long enough for every rule; keeps pasted logs out of the response. */
const MAX_TEXT = 10_000;

const REVIEW_STATES = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes-requested",
  COMMENTED: "commented",
  DISMISSED: "dismissed",
} as const;

const REVIEW_DECISIONS = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes-requested",
  REVIEW_REQUIRED: "review-required",
} as const;

const MERGEABLE = { MERGEABLE: "yes", CONFLICTING: "conflict", UNKNOWN: "unknown" } as const;

const STATES = { OPEN: "open", CLOSED: "closed", MERGED: "merged" } as const;

export function present<T>(list: Nodes<T> | null | undefined): T[] {
  return (list?.nodes ?? []).filter((node): node is T & {} => node !== null);
}

export function sameLogin(a: string | undefined, b: string): boolean {
  return a?.toLowerCase() === b.toLowerCase();
}

export function toPerson(actor: RawActor): Person {
  // GitHub shows deleted accounts as "ghost".
  if (!actor) return { login: "ghost", isBot: false };
  return {
    login: actor.login,
    isBot: actor.__typename === "Bot" || actor.login.endsWith("[bot]"),
  };
}

function byDate<T>(date: (item: T) => string) {
  return (a: T, b: T) => Date.parse(date(a)) - Date.parse(date(b));
}

// ---------- List fields ----------

function toRepo(raw: RawListItem["repository"], me: string): Repo {
  const [owner, name] = raw.nameWithOwner.split("/");
  return {
    owner,
    name,
    fullName: raw.nameWithOwner,
    url: raw.url,
    avatarUrl: raw.owner.avatarUrl,
    isMine: sameLogin(owner, me),
    isOrg: raw.owner.__typename === "Organization",
  };
}

export function toLinkedItem(raw: RawLinked): LinkedItem {
  return {
    id: `${raw.repository.nameWithOwner}#${raw.number}`,
    number: raw.number,
    title: raw.title,
    url: raw.url,
    state: STATES[raw.state],
    author: toPerson(raw.author),
    createdAt: raw.createdAt,
    labels: present(raw.labels).map((label) => label.name),
  };
}

/** What only the searches can tell us about an item. */
export interface SearchFacts {
  commentedByMe: boolean;
  mentionsMe: boolean;
}

/** An item with list fields only: everything we show for closed and merged work. */
export function toLightItem(raw: RawListItem, me: string, facts: SearchFacts): WorkItem {
  const assignees = present(raw.assignees).map((user) => ({ login: user.login, isBot: false }));
  const roles: MyRole[] = [];
  if (sameLogin(raw.author?.login, me)) roles.push("author");
  if (assignees.some((user) => sameLogin(user.login, me))) roles.push("assignee");
  if (facts.commentedByMe) roles.push("commenter");

  const isPr = raw.__typename === "PullRequest";
  return {
    id: `${raw.repository.nameWithOwner}#${raw.number}`,
    repo: toRepo(raw.repository, me),
    number: raw.number,
    title: raw.title,
    url: raw.url,
    body: raw.body.slice(0, MAX_TEXT),
    state: STATES[raw.state],
    author: toPerson(raw.author),
    assignees,
    myRoles: roles,
    isInsider:
      roles.includes("author") && ["OWNER", "COLLABORATOR"].includes(raw.authorAssociation),
    mentionsMe: facts.mentionsMe || mentions(raw.body, me),
    labels: present(raw.labels).map((label) => label.name),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    closedAt: raw.closedAt,
    mergedAt: raw.mergedAt ?? null,
    closedBy: closedBy(raw),
    comments: [],
    pr: isPr ? emptyPr(raw) : null,
    issue: isPr ? null : { linkedPullRequests: [], assignedToMeAt: null },
    detail: "light",
  };
}

function closedBy(raw: RawListItem): string | null {
  // A reopened item still has its old closed event.
  if (raw.state === "OPEN") return null;
  return raw.mergedBy?.login ?? present(raw.closedEvents).at(-1)?.actor?.login ?? null;
}

function emptyPr(raw: RawListItem): PullRequestDetails {
  return {
    isDraft: raw.isDraft ?? false,
    reviewDecision: null,
    reviews: [],
    threads: [],
    requestedReviewers: [],
    reviewRequestedAt: null,
    checks: [],
    mergeable: "unknown",
    lastPushAt: null,
    closesIssues: present(raw.closingIssuesReferences).map(toLinkedItem),
  };
}

// ---------- Details ----------

/**
 * People we know can write to the repo because they reviewed with write access.
 * Needed because GitHub hides some team members: their association then says
 * CONTRIBUTOR.
 */
function reviewersWithAccess(reviews: RawReview[]): Set<string> {
  const logins = new Set<string>();
  for (const review of reviews) {
    if (review.author && review.authorCanPushToRepository) {
      logins.add(review.author.login.toLowerCase());
    }
  }
  return logins;
}

/** See "Maintainer" in HANDOFF.md section 5. Bots are never maintainers. */
export function isMaintainer(
  author: Person,
  association: string,
  withAccess: Set<string> = new Set(),
): boolean {
  if (author.isBot) return false;
  return (
    ["OWNER", "MEMBER", "COLLABORATOR"].includes(association) ||
    withAccess.has(author.login.toLowerCase())
  );
}

function toComment(raw: RawComment, withAccess: Set<string>): Comment {
  const author = toPerson(raw.author);
  return {
    id: raw.id,
    author,
    isMaintainer: isMaintainer(author, raw.authorAssociation, withAccess),
    body: raw.body.slice(0, MAX_TEXT),
    createdAt: raw.createdAt,
    url: raw.url,
  };
}

/** Leaves out comments GitHub hides, such as spam or ones marked as outdated. */
function toComments(raw: Nodes<RawComment>, withAccess: Set<string>): Comment[] {
  return present(raw)
    .filter((comment) => !comment.isMinimized)
    .map((comment) => toComment(comment, withAccess))
    .sort(byDate((comment) => comment.createdAt));
}

function toReviews(raws: RawReview[], withAccess: Set<string>): Review[] {
  const reviews: Review[] = [];
  for (const raw of raws) {
    // A pending review is a draft that nobody else can see yet.
    if (raw.state === "PENDING" || !raw.submittedAt) continue;
    const author = toPerson(raw.author);
    reviews.push({
      id: raw.id,
      author,
      isMaintainer: isMaintainer(author, raw.authorAssociation, withAccess),
      state: REVIEW_STATES[raw.state],
      body: raw.body.slice(0, MAX_TEXT),
      submittedAt: raw.submittedAt,
      url: raw.url,
    });
  }
  return reviews.sort(byDate((review) => review.submittedAt));
}

function toThreads(raw: RawPrDetail, prUrl: string, withAccess: Set<string>): ReviewThread[] {
  return present(raw.reviewThreads).map((thread) => {
    const comments = toComments(thread.comments, withAccess);
    return {
      id: thread.id,
      isResolved: thread.isResolved,
      isOutdated: thread.isOutdated,
      path: thread.path,
      url: comments[0]?.url ?? prUrl,
      comments,
    };
  });
}

/** The two lists overlap, so each review is kept once. */
function allReviews(raw: RawPrDetail): RawReview[] {
  const reviews = [...present(raw.latestOpinionatedReviews), ...present(raw.reviews)];
  return [...new Map(reviews.map((review) => [review.id, review])).values()];
}

export interface DetailFacts {
  me: string;
  now: string;
  /** Missing when we could not read the default branch. */
  branchFailures?: BranchFailures;
}

function toPrDetails(raw: RawPrDetail, light: WorkItem, facts: DetailFacts) {
  const rawReviews = allReviews(raw);
  const withAccess = reviewersWithAccess(rawReviews);
  const reviewRequests = present(raw.reviewRequestedEvents);
  const details: PullRequestDetails = {
    isDraft: raw.isDraft,
    reviewDecision: raw.reviewDecision && REVIEW_DECISIONS[raw.reviewDecision],
    reviews: toReviews(rawReviews, withAccess),
    threads: toThreads(raw, light.url, withAccess),
    // GitHub shares team names only with apps that ask for more permissions.
    requestedReviewers: present(raw.reviewRequests).map(
      (request) => request.requestedReviewer?.login ?? "a team",
    ),
    reviewRequestedAt: reviewRequests.at(-1)?.createdAt ?? null,
    reviewRequestedByMeAt:
      reviewRequests.findLast((event) => sameLogin(event.actor?.login, facts.me))?.createdAt ??
      null,
    checks: convertChecks(raw, light.url, facts.branchFailures),
    mergeable: MERGEABLE[raw.mergeable],
    lastPushAt: lastPushByMe(raw, facts.me, facts.now),
    closesIssues: light.pr?.closesIssues ?? [],
  };
  return { details, comments: toComments(raw.comments, withAccess) };
}

function toIssueDetails(raw: RawIssueDetail, light: WorkItem, me: string): IssueDetails {
  const assignments = present(raw.assignedEvents)
    .filter((event) => sameLogin(event.assignee?.login, me))
    .map((event) => event.createdAt)
    .sort();
  return {
    linkedPullRequests: present(raw.closedByPullRequestsReferences).map(toLinkedItem),
    // Old events stay after someone is unassigned, so check the current role too.
    assignedToMeAt: light.myRoles.includes("assignee") ? (assignments.at(-1) ?? null) : null,
  };
}

/** Adds the details to a light item. */
export function addDetails(light: WorkItem, raw: RawDetail, facts: DetailFacts): WorkItem {
  const { me } = facts;
  const item: WorkItem = {
    ...light,
    // Search results can lag behind by a minute, so trust the details more.
    state: STATES[raw.state],
    updatedAt: raw.updatedAt,
    closedAt: raw.closedAt,
    detail: "full",
  };
  if (raw.__typename === "PullRequest") {
    const { details, comments } = toPrDetails(raw, light, facts);
    item.pr = details;
    item.comments = comments;
    item.mergedAt = raw.mergedAt;
  } else {
    item.issue = toIssueDetails(raw, light, me);
    item.comments = toComments(raw.comments, new Set());
  }

  const texts = [
    ...item.comments.map((comment) => comment.body),
    ...(item.pr?.reviews.map((review) => review.body) ?? []),
    ...(item.pr?.threads.flatMap((thread) => thread.comments.map((c) => c.body)) ?? []),
  ];
  item.mentionsMe = light.mentionsMe || texts.some((text) => mentions(text, me));
  return item;
}
