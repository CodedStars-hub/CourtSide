import type {
  Person,
  PullRequestDetails,
  Review,
  ReviewThread,
  RuleContext,
  WorkItem,
} from "@/lib/types";
import { isAfter, latest } from "./time";
import { isAssignmentNote, isCommandOnly, isForSomeoneElse, mentions } from "./text";

/** Something a maintainer said to me: a comment, or the text of a review. */
export interface Message {
  by: string;
  body: string;
  at: string;
  url: string;
  isApproval: boolean;
}

/** What the rules need to know about one item, worked out once. */
export interface Facts {
  item: WorkItem;
  ctx: RuleContext;
  isAuthor: boolean;
  isAssigned: boolean;
  /** Set only for pull requests I wrote, so rules never ask me to fix someone else's. */
  myPr: PullRequestDetails | null;
  /** My latest comment, review, push, review request, or PR for this issue. */
  myLastActionAt: string | null;
  /** My latest comment or review, here or in a review thread. */
  myLastCommentAt: string | null;
  /** The latest comment or review by a maintainer other than me. */
  maintainerActivityAt: string | null;
  /** Maintainers' messages meant for me, sent after my last action. Oldest first. */
  newMessages: Message[];
  /** When it last became the maintainers' turn, if it is their turn. */
  waitingSince: string;
  /** The latest activity by a person, not a bot. */
  lastHumanActivityAt: string;
}

export function sameLogin(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function isOtherPerson(person: Person, me: string): boolean {
  return !person.isBot && !sameLogin(person.login, me);
}

export function buildFacts(item: WorkItem, ctx: RuleContext): Facts {
  const { me } = ctx;
  const isMe = (person: Person) => sameLogin(person.login, me);
  const isAuthor = isMe(item.author);
  const isAssigned = item.assignees.some(isMe);
  const myPr = isAuthor ? item.pr : null;

  const reviews = item.pr?.reviews ?? [];
  const threadComments = (item.pr?.threads ?? []).flatMap((thread) => thread.comments);
  const comments = [...item.comments, ...threadComments];

  const myLastCommentAt = latest([
    ...comments.filter((c) => isMe(c.author)).map((c) => c.createdAt),
    ...reviews.filter((r) => isMe(r.author)).map((r) => r.submittedAt),
  ]);
  const myLastActionAt = latest([
    myLastCommentAt,
    isAuthor ? item.createdAt : null,
    myPr?.lastPushAt,
    // Someone else may have requested the review, so use only my own requests.
    myPr?.reviewRequestedByMeAt,
    // Opening a pull request for the issue is an answer to it, whatever happened to it later.
    ...(item.issue?.linkedPullRequests ?? [])
      .filter((pr) => isMe(pr.author))
      .map((pr) => pr.createdAt),
  ]);

  const maintainerActivityAt = latest([
    ...comments
      .filter((c) => c.isMaintainer && isOtherPerson(c.author, me))
      .map((c) => c.createdAt),
    ...reviews
      .filter((r) => r.isMaintainer && isOtherPerson(r.author, me))
      .map((r) => r.submittedAt),
  ]);

  return {
    item,
    ctx,
    isAuthor,
    isAssigned,
    myPr,
    myLastActionAt,
    myLastCommentAt,
    maintainerActivityAt,
    newMessages: findNewMessages(item, me, { isAuthor, isAssigned, myLastActionAt }),
    waitingSince:
      latest([myLastActionAt, maintainerActivityAt, myPr?.reviewRequestedAt]) ?? item.createdAt,
    lastHumanActivityAt:
      latest([
        item.createdAt,
        ...comments.filter((c) => !c.author.isBot).map((c) => c.createdAt),
        ...reviews.filter((r) => !r.author.isBot).map((r) => r.submittedAt),
        item.pr?.lastPushAt,
        item.pr?.reviewRequestedAt,
        item.issue?.assignedToMeAt,
      ]) ?? item.createdAt,
  };
}

function findNewMessages(
  item: WorkItem,
  me: string,
  my: Pick<Facts, "isAuthor" | "isAssigned" | "myLastActionAt">,
): Message[] {
  const fromComments = item.comments
    .filter((c) => c.isMaintainer && isOtherPerson(c.author, me))
    .map((c) => ({
      by: c.author.login,
      body: c.body,
      at: c.createdAt,
      url: c.url,
      isApproval: false,
    }));

  // "Changes requested" has its own rule, and a dismissed review no longer counts.
  const fromReviews = (item.pr?.reviews ?? [])
    .filter((r) => r.isMaintainer && isOtherPerson(r.author, me))
    .filter((r) => (r.state === "commented" || r.state === "approved") && r.body.trim() !== "")
    .map((r) => ({
      by: r.author.login,
      body: r.body,
      at: r.submittedAt,
      url: r.url,
      isApproval: r.state === "approved",
    }));

  // On my own item, comments are for me. On an issue assigned to me, those after I was assigned are.
  const isMyIssue = item.issue !== null && my.isAssigned;
  const start = my.isAuthor ? null : (item.issue?.assignedToMeAt ?? null);

  return [...fromComments, ...fromReviews]
    .filter((message) => isAfter(message.at, my.myLastActionAt))
    .filter((message) => !isCommandOnly(message.body))
    .filter((message) => !isForSomeoneElse(message.body, me))
    .filter(
      (message) =>
        mentions(message.body, me) || my.isAuthor || (isMyIssue && isAfter(message.at, start)),
    )
    .filter((message) => !(isMyIssue && isAssignmentNote(message.body)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * Each reviewer's current position. A plain comment does not replace an earlier
 * approval or request for changes; a later approval or dismissal does.
 */
export function currentReviews(pr: PullRequestDetails, me: string): Review[] {
  const byReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.state === "commented" || !isOtherPerson(review.author, me)) continue;
    const key = review.author.login.toLowerCase();
    const earlier = byReviewer.get(key);
    if (!earlier || !isAfter(earlier.submittedAt, review.submittedAt)) byReviewer.set(key, review);
  }
  return [...byReviewer.values()];
}

/**
 * Requests for changes that still matter. Anyone can review on GitHub, so a request
 * from someone who is not a maintainer stops counting once a maintainer approves.
 */
export function requestedChanges(pr: PullRequestDetails, me: string): Review[] {
  const reviews = currentReviews(pr, me);
  const approvals = reviews.filter((r) => r.isMaintainer && r.state === "approved");
  return reviews.filter((review) => {
    if (review.state !== "changes-requested") return false;
    if (review.isMaintainer) return true;
    return (
      pr.reviewDecision !== "approved" &&
      !approvals.some((approval) => isAfter(approval.submittedAt, review.submittedAt))
    );
  });
}

/**
 * Maintainers who asked for changes, when I have pushed after all of their reviews.
 * Empty while any of them still waits for a push. Oldest review first.
 */
export function reviewersToAskAgain(pr: PullRequestDetails, me: string): string[] {
  const pushedAt = pr.lastPushAt;
  const reviews = requestedChanges(pr, me).filter((review) => review.isMaintainer);
  if (!pushedAt || !reviews.every((review) => isAfter(pushedAt, review.submittedAt))) return [];
  return reviews
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt))
    .map((review) => review.author.login);
}

/** GitHub does not tell us team names, so a team is stored as "a team". No login has a space. */
export function isTeam(reviewer: string): boolean {
  return reviewer.includes(" ");
}

export function isApproved(pr: PullRequestDetails, me: string): boolean {
  if (pr.reviewDecision !== null) return pr.reviewDecision === "approved";
  const reviews = currentReviews(pr, me).filter((review) => review.isMaintainer);
  return (
    reviews.some((review) => review.state === "approved") &&
    !reviews.some((review) => review.state === "changes-requested")
  );
}

/** The last thing a person said in a thread. Bot replies do not change whose turn it is. */
export function lastHumanComment(thread: ReviewThread) {
  return thread.comments.filter((comment) => !comment.author.isBot).at(-1);
}
