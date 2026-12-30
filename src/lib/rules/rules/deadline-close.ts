import { getProgramEntry, getSeasonPhase } from "@/programs/scoring";
import type { Facts } from "../facts";
import { currentReviews, isApproved } from "../facts";
import type { Rule } from "../rule";
import { dayCount, daysSince, isAfter, latest } from "../time";

const CLOSE_DAYS = 7;
/** After I ask for the merge, give them time to answer. */
const QUIET_DAYS = 2;

function askedForMergeRecently({ myPr, myLastCommentAt, ctx }: Facts): boolean {
  if (!myPr || !myLastCommentAt) return false;
  const approvedAt = latest(
    currentReviews(myPr, ctx.me)
      .filter((review) => review.state === "approved" && review.isMaintainer)
      .map((review) => review.submittedAt),
  );
  return isAfter(myLastCommentAt, approvedAt) && daysSince(myLastCommentAt, ctx.now) < QUIET_DAYS;
}

export const deadlineClose: Rule = {
  id: "deadline-close",
  lane: "do-now",
  why: "A program you joined ends within 7 days, and this pull request is almost done.",
  needsAllData: true,
  check(facts, earlier) {
    const { item, myPr, ctx, waitingSince } = facts;
    if (!myPr || item.repo.isMine) return null;
    const approved = isApproved(myPr, ctx.me);
    if (!approved && earlier.length !== 1) return null;
    if (earlier.length === 0 && askedForMergeRecently(facts)) return null;

    for (const program of ctx.programs) {
      const { phase, daysLeft } = getSeasonPhase(program, ctx.now);
      if (phase !== "running" || daysLeft > CLOSE_DAYS) continue;
      const entry = getProgramEntry(program, item, ctx.programOverrides, ctx.now);
      if (entry?.status !== "open") continue;

      const ends = `${program.shortName} ends ${daysLeft === 0 ? "today" : `in ${dayCount(daysLeft)}`}`;
      const [task] = earlier;
      if (task) {
        return {
          label: task.label,
          action: task.action,
          quote: task.quote,
          text: `${ends}. ${earlier.length === 1 ? "One thing is left" : "Next step"}: ${task.text}`,
          steps: task.steps,
          url: task.url,
          linkText: task.linkText,
          since: task.since,
          replaces: task.rule,
        };
      }
      return {
        label: "Follow up",
        action: "Ask for this to be merged",
        text: `${ends}. This is approved, so ask for it to be merged.`,
        steps: ["Copy the message.", "Post it as a comment on the pull request."],
        url: item.url,
        linkText: "Open pull request",
        since: waitingSince,
      };
    }
    return null;
  },
};
