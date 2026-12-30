import { linkMyPullRequests } from "@/lib/github/link";
import type { Check, PullRequestDetails, WorkItem } from "@/lib/types";
import type { Gaps, WorkResult } from "./events";
import { SAVED_VERSION, type SavedWork } from "./saved-work";

const NO_GAPS: Gaps = { open: false, finished: false, links: false };

/**
 * Adds what GitHub just sent to the saved copy. Changes neither of them.
 *
 * Anything GitHub could not send this time is kept from the saved copy, so a card
 * never moves to another stage only because GitHub was slow.
 */
export function mergeWork(saved: SavedWork | null, incoming: WorkResult): SavedWork {
  const { mode, data, gaps = NO_GAPS } = incoming;
  const savedAt = saved?.data.fetchedAt ?? data.fetchedAt;
  const before = new Map(saved?.data.items.map((item) => [item.id, item]));

  const items = data.items.map((item) => fillIn(item, before.get(item.id), gaps, savedAt));
  const sent = new Set(items.map((item) => item.id));
  for (const item of before.values()) {
    if (sent.has(item.id)) continue;
    if (item.state === "open") {
      // Not in the list any more, unless the list itself is incomplete.
      if (gaps.open) items.push({ ...item, staleSince: item.staleSince ?? savedAt });
    } else if (mode === "changes" || gaps.finished) {
      items.push(item);
    }
  }

  // With gaps, the next sync starts from the same time again.
  const isComplete = !gaps.finished && !gaps.links;
  return {
    version: SAVED_VERSION,
    login: data.me.login,
    data: {
      ...data,
      // The other half of a link can be in the saved copy.
      items: linkMyPullRequests(items),
      followUpDays: { ...saved?.data.followUpDays, ...data.followUpDays },
    },
    syncedAt: isComplete ? data.fetchedAt : (saved?.syncedAt ?? null),
    fullSyncAt: isComplete && mode === "full" ? data.fetchedAt : (saved?.fullSyncAt ?? null),
  };
}

/** Fills holes in a new item with what we knew before. */
function fillIn(
  item: WorkItem,
  before: WorkItem | undefined,
  gaps: Gaps,
  savedAt: string,
): WorkItem {
  if (!before) return item;
  let filled = item;
  if (gaps.links && item.pr && before.pr) {
    const closesIssues = addMissing(item.pr.closesIssues, before.pr.closesIssues);
    filled = { ...filled, pr: { ...item.pr, closesIssues } };
  }
  if (item.state !== "open" || before.state !== "open") return filled;

  if (gaps.open) {
    // These two come only from their own searches, and one of those may have failed.
    const isCommenter = before.myRoles.includes("commenter");
    const myRoles = new Set([...item.myRoles, ...(isCommenter ? ["commenter" as const] : [])]);
    filled = {
      ...filled,
      myRoles: [...myRoles],
      mentionsMe: item.mentionsMe || before.mentionsMe,
    };
  }
  if (item.detail === "partial" && before.detail === "full") {
    return keepDetails(filled, before, savedAt);
  }
  if (filled.pr && before.pr) return { ...filled, pr: keepAnswers(filled.pr, before.pr) };
  return filled;
}

/** The new list fields with the old details. Says since when the details are old. */
function keepDetails(item: WorkItem, before: WorkItem, savedAt: string): WorkItem {
  return {
    ...item,
    comments: before.comments,
    mentionsMe: item.mentionsMe || before.mentionsMe,
    pr: item.pr &&
      before.pr && {
        ...before.pr,
        // These came with the list, so they are new.
        isDraft: item.pr.isDraft,
        closesIssues: item.pr.closesIssues,
      },
    issue: before.issue,
    detail: "full",
    staleSince: before.staleSince ?? savedAt,
  };
}

/** Answers GitHub was still working out this time. */
function keepAnswers(pr: PullRequestDetails, before: PullRequestDetails): PullRequestDetails {
  const samePush = pr.lastPushAt === before.lastPushAt;
  return {
    ...pr,
    mergeable: pr.mergeable === "unknown" && samePush ? before.mergeable : pr.mergeable,
    checks: pr.checks.map((check) => keepBranchAnswer(check, before.checks)),
  };
}

function keepBranchAnswer(check: Check, before: Check[]): Check {
  if (check.state !== "failing" || check.failsOnDefaultBranch !== null) return check;
  // Two workflows can share a check name, so their answers must agree.
  const answers = new Set(
    before
      .filter((old) => old.name === check.name && old.state === "failing")
      .map((old) => old.failsOnDefaultBranch),
  );
  const [answer] = answers;
  return answers.size === 1 ? { ...check, failsOnDefaultBranch: answer } : check;
}

function addMissing<T extends { id: string }>(list: T[], before: T[]): T[] {
  const ids = new Set(list.map((item) => item.id));
  return [...list, ...before.filter((item) => !ids.has(item.id))];
}
