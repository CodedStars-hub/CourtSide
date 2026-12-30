import { requestedChanges } from "../facts";
import type { Rule } from "../rule";
import { quote } from "../text";
import { isAfter } from "../time";

export const changesRequested: Rule = {
  id: "changes-requested",
  lane: "do-now",
  why: "A reviewer asked for changes, and you have not pushed new commits since.",
  check({ myPr, ctx }) {
    // Without a push time we cannot tell, so the engine shows "Checking…" instead.
    if (!myPr || myPr.lastPushAt === null) return null;
    const waiting = requestedChanges(myPr, ctx.me).filter((review) =>
      isAfter(review.submittedAt, myPr.lastPushAt),
    );
    const fromMaintainers = waiting.filter((review) => review.isMaintainer);
    const review = fromMaintainers.at(-1) ?? waiting.at(-1);
    if (!review) return null;
    const words = quote(review.body);
    return {
      // Anyone can request changes on GitHub, but only a maintainer can hold up the merge.
      lane: review.isMaintainer ? "do-now" : "do-soon",
      label: review.isMaintainer ? "Fix" : "Take a look",
      text: words
        ? `@${review.author.login} asked for changes: "${words}"`
        : `@${review.author.login} asked for changes.`,
      help: "1. Read the review. 2. Make the changes and push them. 3. Ask for another review.",
      url: review.url,
      linkText: "Open review",
      since: review.submittedAt,
    };
  },
};
