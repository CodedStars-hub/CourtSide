import type { Reason } from "@/lib/types";
import type { Rule } from "./rule";
import { changesRequested } from "./rules/changes-requested";
import { checksFailing } from "./rules/checks-failing";
import { claNeeded } from "./rules/cla-needed";
import { deadlineClose } from "./rules/deadline-close";
import { draftIdle } from "./rules/draft-idle";
import { followUp } from "./rules/follow-up";
import { issueAtRisk } from "./rules/issue-at-risk";
import { labelMissing } from "./rules/label-missing";
import { maintainerQuestion } from "./rules/maintainer-question";
import { mergeConflict } from "./rules/merge-conflict";
import { reRequestReview } from "./rules/re-request-review";
import { staleWarning } from "./rules/stale-warning";
import { startAssigned } from "./rules/start-assigned";
import { unclearComment } from "./rules/unclear-comment";
import { unresolvedThreads } from "./rules/unresolved-threads";

/** Highest priority first, in the order of HANDOFF.md section 5. */
export const RULES: Rule[] = [
  // Do now
  staleWarning,
  issueAtRisk,
  deadlineClose,
  changesRequested,
  unresolvedThreads,
  maintainerQuestion,
  claNeeded,
  checksFailing,
  // Do soon
  reRequestReview,
  mergeConflict,
  unclearComment,
  startAssigned,
  draftIdle,
  labelMissing,
  followUp,
];

export function rulePriority(reason: Reason): number {
  return RULES.findIndex((rule) => rule.id === reason.rule);
}

/** Do now before Do soon, then by rule priority. */
export function sortReasons(reasons: Reason[]): Reason[] {
  const laneOrder = (reason: Reason) => (reason.lane === "do-now" ? 0 : 1);
  return [...reasons].sort(
    (a, b) => laneOrder(a) - laneOrder(b) || rulePriority(a) - rulePriority(b),
  );
}
