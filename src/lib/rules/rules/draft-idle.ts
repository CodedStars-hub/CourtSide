import type { Rule } from "../rule";
import { dayCount, daysSince } from "../time";

const IDLE_AFTER_DAYS = 7;

export const draftIdle: Rule = {
  id: "draft-idle",
  lane: "do-soon",
  why: "This is your draft, and you have not touched it for 7 days or more.",
  needsAllData: true,
  check({ item, myPr, myLastActionAt, ctx }) {
    if (!myPr?.isDraft || !myLastActionAt) return null;
    const days = daysSince(myLastActionAt, ctx.now);
    if (days < IDLE_AFTER_DAYS) return null;
    return {
      label: "Fix",
      action: "Finish your draft",
      text: `Your draft has been quiet for ${dayCount(days)}. Finish it, or close it if plans changed.`,
      steps: [
        "Push what is left.",
        'Press "Ready for review".',
        "If you are stuck, ask a question in a comment.",
      ],
      url: item.url,
      linkText: "Open draft",
      since: myLastActionAt,
    };
  },
};
