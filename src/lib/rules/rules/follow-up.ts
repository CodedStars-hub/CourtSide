import type { Rule } from "../rule";
import { dayCount, daysSince } from "../time";
import { describeWaiting } from "../waiting";

const DEFAULT_WAIT_DAYS = 7;
export const STALE_AFTER_DAYS = 14;

export const followUp: Rule = {
  id: "follow-up",
  lane: "do-soon",
  why: "It is their turn, but it has been quiet for longer than this project usually takes.",
  needsAllData: true,
  check(facts, earlier) {
    if (earlier.length > 0) return null;
    const waiting = describeWaiting(facts);
    if (!waiting.canFollowUp) return null;

    const { item, ctx, waitingSince } = facts;
    const limit = ctx.followUpDays[item.repo.fullName.toLowerCase()] ?? DEFAULT_WAIT_DAYS;
    const days = daysSince(waitingSince, ctx.now);
    if (days < limit) return null;

    const isStale = daysSince(facts.lastHumanActivityAt, ctx.now) >= STALE_AFTER_DAYS;
    return {
      label: "Follow up",
      action: waiting.nextActor?.startsWith("@")
        ? `Send ${waiting.nextActor} a reminder`
        : "Send a polite reminder",
      text: isStale
        ? `Nothing has happened for ${dayCount(days)}. Follow up, finish it or close it.`
        : `${waiting.waitingFor} It has been ${dayCount(days)}, so a polite reminder is fine.`,
      steps: [
        "Copy the message.",
        "Post it as a comment.",
        "If two reminders get no answer, it is fine to move on.",
      ],
      url: item.url,
      linkText: item.pr ? "Open pull request" : "Open issue",
      since: waitingSince,
    };
  },
};
