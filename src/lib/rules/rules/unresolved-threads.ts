import type { Facts } from "../facts";
import { lastHumanComment, sameLogin } from "../facts";
import type { Rule } from "../rule";
import { isCommandOnly, isPraiseOnly, quoteFrom, quoteOf } from "../text";
import { isAfter } from "../time";

/** Open review threads where a maintainer spoke last. */
export function threadsAwaitingMe({ myPr, ctx }: Facts) {
  if (!myPr) return [];
  return myPr.threads.filter((thread) => {
    const last = lastHumanComment(thread);
    if (thread.isResolved || !last?.isMaintainer || sameLogin(last.author.login, ctx.me)) {
      return false;
    }
    if (isPraiseOnly(last.body) || isCommandOnly(last.body)) return false;
    // Outdated means the code changed since. It counts only if they wrote again after my push.
    if (thread.isOutdated) {
      return myPr.lastPushAt !== null && isAfter(last.createdAt, myPr.lastPushAt);
    }
    return true;
  });
}

export const unresolvedThreads: Rule = {
  id: "unresolved-threads",
  lane: "do-now",
  why: "A maintainer left a comment on your code, and the conversation is still open.",
  check(facts) {
    const threads = threadsAwaitingMe(facts);
    if (threads.length === 0) return null;
    const oldest = threads
      .map((thread) => lastHumanComment(thread)!)
      .reduce((a, b) => (isAfter(a.createdAt, b.createdAt) ? b : a));
    return {
      label: "Fix",
      action:
        threads.length === 1
          ? `Answer @${oldest.author.login}'s code comment`
          : `Answer ${threads.length} code comments`,
      quote: quoteOf(oldest.author.login, oldest.body),
      text:
        threads.length === 1
          ? quoteFrom(oldest.author.login, oldest.body)
          : `${threads.length} review comments are waiting for you. The first is from @${oldest.author.login}.`,
      steps: [
        "Open the comment.",
        "Change the code, or reply with your reason.",
        "Mark it resolved if the project allows that.",
      ],
      url: oldest.url,
      linkText: "Open review comment",
      since: oldest.createdAt,
    };
  },
};
