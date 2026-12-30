import type { Reason, RuleContext, Verdict, WorkItem } from "@/lib/types";
import { buildFacts, requestedChanges } from "./facts";
import type { Facts } from "./facts";
import { RULES, sortReasons } from "./registry";
import { isAgreementCheck } from "./rules/cla-needed";
import { STALE_AFTER_DAYS } from "./rules/follow-up";
import { daysSince } from "./time";
import { describeWaiting } from "./waiting";

/** Decides whose turn it is. Pure: the same item and context always give the same answer. */
export function evaluate(item: WorkItem, ctx: RuleContext): Verdict {
  const facts = buildFacts(item, ctx);
  const isOpen = item.state === "open";
  const isChecking = isOpen && isDataMissing(facts);
  const reasons = findReasons(facts, isChecking);

  const shared = {
    itemId: item.id,
    isChecking,
    isStale: isOpen && daysSince(lastActivityAt(facts), ctx.now) >= STALE_AFTER_DAYS,
  };

  // If any rule says it is my turn, it is my turn.
  if (reasons.length > 0) {
    const [first] = reasons;
    return {
      ...shared,
      state: "your-turn",
      lane: first.lane,
      reasons,
      label: first.label,
      since: first.since,
      nextActor: null,
      waitingFor: null,
    };
  }

  if (!isOpen) {
    return {
      ...shared,
      state: "finished",
      lane: "none",
      reasons: [],
      label: null,
      since: item.mergedAt ?? item.closedAt ?? item.updatedAt,
      nextActor: null,
      waitingFor: null,
    };
  }

  const waiting = describeWaiting(facts);
  return {
    ...shared,
    state: "their-turn",
    lane: waiting.nextActor === null ? "none" : "waiting",
    reasons: [],
    label: null,
    since: facts.waitingSince,
    nextActor: waiting.nextActor,
    waitingFor: waiting.waitingFor,
  };
}

function findReasons(facts: Facts, isChecking: boolean): Reason[] {
  if (facts.item.state === "closed") return [];
  let reasons: Reason[] = [];
  for (const rule of rulesInRunningOrder) {
    if ((rule.appliesTo ?? "open") !== facts.item.state) continue;
    if (rule.needsAllData && isChecking) continue;
    const finding = rule.check(facts, reasons);
    if (!finding) continue;
    reasons = reasons.filter((reason) => reason.rule !== finding.replaces);
    reasons.push({
      rule: rule.id,
      lane: finding.lane ?? rule.lane,
      label: finding.label,
      action: finding.action,
      text: finding.text,
      quote: finding.quote ?? null,
      why: rule.why,
      steps: finding.steps ?? [],
      url: finding.url,
      linkText: finding.linkText,
      since: finding.since,
    });
  }
  return sortReasons(reasons);
}

/** These two look at what the other rules found, so they run last. */
const runLast = ["deadline-close", "follow-up"];
const rulesInRunningOrder = [
  ...RULES.filter((rule) => !runLast.includes(rule.id)),
  ...RULES.filter((rule) => runLast.includes(rule.id)),
];

/** Something we need is missing or still being worked out by GitHub, so we must not guess. */
function isDataMissing({ item, myPr, isAssigned, ctx }: Facts): boolean {
  if (item.detail !== "full") return true;
  if (item.issue) return isAssigned && item.issue.assignedToMeAt === null;
  if (!myPr) return false;
  return (
    myPr.mergeable === "unknown" ||
    myPr.checks.some(
      (check) =>
        check.state === "failing" &&
        check.failsOnDefaultBranch === null &&
        !isAgreementCheck(check),
    ) ||
    (myPr.lastPushAt === null && requestedChanges(myPr, ctx.me).length > 0)
  );
}

/** Comments may be missing on incomplete items, so use GitHub's own date there. */
function lastActivityAt({ item, lastHumanActivityAt }: Facts): string {
  return item.detail === "full" ? lastHumanActivityAt : item.updatedAt;
}
