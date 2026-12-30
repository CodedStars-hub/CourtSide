import type { Card, LinkedItem, RuleContext, Verdict, WorkItem } from "@/lib/types";
import { evaluate } from "./evaluate";
import { sameLogin } from "./facts";
import { rulePriority, sortReasons } from "./registry";

/** One card per piece of work: my open PR and the open issues it closes share a card. */
export function buildCards(items: WorkItem[], ctx: RuleContext): Card[] {
  const openIssues = new Map(
    items
      .filter((item) => item.state === "open" && item.issue)
      .map((item) => [item.id.toLowerCase(), item]),
  );
  const cards: Card[] = [];

  for (const pr of items) {
    if (!pr.pr) continue;
    const related: WorkItem[] = [];
    if (pr.state === "open" && sameLogin(pr.author.login, ctx.me)) {
      for (const { id } of pr.pr.closesIssues) {
        const issue = openIssues.get(id.toLowerCase());
        if (!issue) continue;
        related.push(withLinkedPr(issue, pr));
        // An issue belongs to one card only, even if two PRs would close it.
        openIssues.delete(id.toLowerCase());
      }
    }
    cards.push(makeCard(pr, related, ctx));
  }

  for (const item of items) {
    if (!item.issue) continue;
    if (item.state !== "open" || openIssues.has(item.id.toLowerCase())) {
      cards.push(makeCard(item, [], ctx));
    }
  }
  return cards.sort(compareCards);
}

/** GitHub may not list the PR on the issue yet, but we know about it from the PR. */
function withLinkedPr(issue: WorkItem, pr: WorkItem): WorkItem {
  const known = issue.issue!.linkedPullRequests;
  if (known.some((linked) => linked.id.toLowerCase() === pr.id.toLowerCase())) return issue;
  const { id, number, title, url, state, author, createdAt, labels } = pr;
  const link: LinkedItem = { id, number, title, url, state, author, createdAt, labels };
  return { ...issue, issue: { ...issue.issue!, linkedPullRequests: [...known, link] } };
}

function makeCard(main: WorkItem, related: WorkItem[], ctx: RuleContext): Card {
  const verdicts = [main, ...related].map((item) => evaluate(item, ctx));
  return { id: main.id, main, related, verdict: combine(verdicts) };
}

function combine(verdicts: Verdict[]): Verdict {
  const [main] = verdicts;
  const all = sortReasons(verdicts.flatMap((verdict) => verdict.reasons));
  // A reminder makes no sense while something on the card is still my turn.
  const tasks = all.filter((reason) => reason.rule !== "follow-up");
  const reasons = tasks.length > 0 ? tasks : all;

  const combined: Verdict = {
    ...main,
    isChecking: verdicts.some((verdict) => verdict.isChecking),
    isStale: verdicts.every((verdict) => verdict.isStale),
  };
  if (reasons.length === 0) return combined;
  const [first] = reasons;
  return {
    ...combined,
    state: "your-turn",
    lane: first.lane,
    reasons,
    label: first.label,
    since: first.since,
    nextActor: null,
    waitingFor: null,
  };
}

const LANE_ORDER = { "do-now": 0, "do-soon": 1, waiting: 2, none: 3 } as const;

/** Rule priority, then closest to merging, then longest wait. Finished cards: newest first. */
export function compareCards(a: Card, b: Card): number {
  const lanes = LANE_ORDER[a.verdict.lane] - LANE_ORDER[b.verdict.lane];
  if (lanes !== 0) return lanes;

  const aFinished = a.verdict.state === "finished";
  const bFinished = b.verdict.state === "finished";
  if (aFinished !== bFinished) return aFinished ? 1 : -1;
  const waitedLonger = Date.parse(a.verdict.since) - Date.parse(b.verdict.since);
  if (aFinished) return -waitedLonger;

  const [aReason] = a.verdict.reasons;
  const [bReason] = b.verdict.reasons;
  const priority = aReason && bReason ? rulePriority(aReason) - rulePriority(bReason) : 0;
  return priority || stepsToMerge(a.main) - stepsToMerge(b.main) || waitedLonger;
}

/** Smaller is closer to merging. */
export function stepsToMerge(item: WorkItem): number {
  if (item.state === "merged") return 0;
  if (item.pr) {
    if (item.pr.isDraft) return 4;
    if (item.pr.reviewDecision === "approved") return 1;
    return item.pr.reviewDecision === "changes-requested" ? 3 : 2;
  }
  return item.issue?.linkedPullRequests.some((pr) => pr.state === "open") ? 5 : 6;
}
