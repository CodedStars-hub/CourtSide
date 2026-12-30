import { isAfter } from "../time";
import type { Rule } from "../rule";

const SAYS_INACTIVE =
  /\b(?:stale|inactiv\w+|no (?:recent |further )?activity|not had (?:any |recent )*activity)\b/i;
const SAYS_CLOSE = /\bclos(?:e|ed|ing)\b/i;

export const staleWarning: Rule = {
  id: "stale-warning",
  lane: "do-now",
  why: "A bot said it will close this because it has been quiet, and nobody has replied since.",
  check({ item, isAuthor, isAssigned, myLastActionAt, maintainerActivityAt }) {
    if (!isAuthor && !isAssigned) return null;
    const warning = item.comments.findLast(
      (comment) =>
        comment.author.isBot &&
        SAYS_INACTIVE.test(comment.body) &&
        SAYS_CLOSE.test(comment.body) &&
        isAfter(comment.createdAt, myLastActionAt),
    );
    if (!warning) return null;
    // A maintainer who writes after the warning keeps it open.
    if (maintainerActivityAt && isAfter(maintainerActivityAt, warning.createdAt)) return null;
    return {
      label: "Reply",
      action: "Reply to keep this open",
      text: "A bot will close this soon. Reply to keep it open.",
      steps: [
        "Open the comment.",
        "Reply that you are still working on it, or say what you are waiting for.",
      ],
      url: warning.url,
      linkText: "Open comment",
      since: warning.createdAt,
    };
  },
};
