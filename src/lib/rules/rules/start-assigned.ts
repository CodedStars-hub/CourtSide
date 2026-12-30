import type { Rule } from "../rule";
import { dayCount, daysSince } from "../time";

const START_AFTER_DAYS = 5;

export const startAssigned: Rule = {
  id: "start-assigned",
  lane: "do-soon",
  why: "You have been assigned to this issue for 5 days or more, and no pull request is linked to it.",
  needsAllData: true,
  check({ item, isAssigned, ctx }) {
    const assignedAt = item.issue?.assignedToMeAt;
    if (!isAssigned || !assignedAt) return null;
    const days = daysSince(assignedAt, ctx.now);
    const hasPr = item.issue!.linkedPullRequests.some((pr) => pr.state !== "closed");
    if (hasPr || days < START_AFTER_DAYS) return null;
    return {
      label: "Start",
      action: "Start this issue",
      text: `You were assigned ${dayCount(days)} ago. Open a draft pull request to show you have started.`,
      steps: [
        `Make a branch and a first small change.`,
        `Open a draft pull request with "Fixes #${item.number}" in its text.`,
        `If you cannot do it now, tell the maintainers.`,
      ],
      url: item.url,
      linkText: "Open issue",
      since: assignedAt,
    };
  },
};
