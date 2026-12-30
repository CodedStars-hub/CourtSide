import type { Facts } from "../facts";
import { sameLogin } from "../facts";
import type { Finding, Rule } from "../rule";
import { DAY_MS, isAfter, latest } from "../time";

/** A time limit is "near" in its last 3 days. */
const NEAR_DAYS = 3;
const TIME_LIMIT = /\b(\d{1,2})[ -]?(day|week)s?\b/i;
const ABOUT_ASSIGNMENT =
  /\bunassign|\btime limit\b|\bdeadline\b|\bopen (?:a|your) (?:pr|pull request)\b/i;

export const issueAtRisk: Rule = {
  id: "issue-at-risk",
  lane: "do-now",
  why: "You are assigned to this issue, and you could lose it to someone else or to a time limit.",
  check(facts) {
    if (!facts.item.issue || !facts.isAssigned) return null;
    return findOtherPullRequest(facts) ?? findTimeLimit(facts);
  },
};

function findOtherPullRequest({ item, ctx, myLastActionAt }: Facts): Finding | null {
  const assignedAt = item.issue?.assignedToMeAt;
  // Without the date we cannot tell who came first; the engine shows "Checking…".
  if (!assignedAt) return null;
  const mySide = latest([assignedAt, myLastActionAt]);
  const other = item.issue?.linkedPullRequests.find(
    (pr) =>
      pr.state === "open" && !sameLogin(pr.author.login, ctx.me) && isAfter(pr.createdAt, mySide),
  );
  if (!other) return null;
  return {
    label: "Take a look",
    action: `Talk to @${other.author.login} about this issue`,
    text: `@${other.author.login} opened a pull request for the issue you are assigned to.`,
    steps: ["Look at their pull request.", "Comment on the issue to agree who will finish it."],
    url: other.url,
    linkText: "Open their PR",
    since: other.createdAt,
  };
}

function findTimeLimit({ item, ctx, myLastActionAt }: Facts): Finding | null {
  const issue = item.issue!;
  const hasMyPr = issue.linkedPullRequests.some(
    (pr) => pr.state !== "closed" && sameLogin(pr.author.login, ctx.me),
  );
  if (hasMyPr) return null;

  const notice = item.comments.findLast(
    (comment) =>
      (comment.isMaintainer || comment.author.isBot) &&
      !sameLogin(comment.author.login, ctx.me) &&
      ABOUT_ASSIGNMENT.test(comment.body) &&
      TIME_LIMIT.test(comment.body),
  );
  if (!notice) return null;

  const [, amount, unit] = notice.body.match(TIME_LIMIT)!;
  const days = Number(amount) * (unit.toLowerCase() === "week" ? 7 : 1);
  const wroteAt = Date.parse(notice.createdAt);
  // Notices written before I was assigned can still state the limit, counted from my assignment.
  const startedAt = Math.max(wroteAt, Date.parse(issue.assignedToMeAt ?? notice.createdAt));
  const endsAt = startedAt + days * DAY_MS;
  const nearFrom = new Date(Math.max(startedAt, endsAt - NEAR_DAYS * DAY_MS)).toISOString();
  const isNear = Date.parse(ctx.now) >= Date.parse(nearFrom);
  if (!isNear || (myLastActionAt && !isAfter(nearFrom, myLastActionAt))) return null;

  return {
    label: "Take a look",
    action: "Share an update to keep this issue",
    text: "The time limit for this issue is close. Share an update to keep it.",
    steps: [
      "Read the comment about the time limit.",
      "Open a draft pull request, or comment with your progress.",
    ],
    url: notice.url,
    linkText: "Open comment",
    since: nearFrom,
  };
}
