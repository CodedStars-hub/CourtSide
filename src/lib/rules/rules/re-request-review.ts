import type { PullRequestDetails } from "@/lib/types";
import { isTeam, reviewersToAskAgain, sameLogin } from "../facts";
import type { Rule } from "../rule";
import { isAfter } from "../time";
import { threadsAwaitingMe } from "./unresolved-threads";

/** The latest maintainer who asked for changes, got a push, and is not asked to look again. */
export function reviewerToAsk(pr: PullRequestDetails, me: string): string | undefined {
  // The reviewer may be in the team, and GitHub does not tell us, so do not guess.
  if (pr.requestedReviewers.some(isTeam)) return undefined;
  return reviewersToAskAgain(pr, me).findLast(
    (login) => !pr.requestedReviewers.some((requested) => sameLogin(requested, login)),
  );
}

export const reRequestReview: Rule = {
  id: "re-request-review",
  lane: "do-soon",
  why: "You pushed after changes were requested, but the reviewer has not been asked to look again.",
  needsAllData: true,
  check(facts) {
    const { item, myPr, ctx, myLastCommentAt } = facts;
    if (!myPr || myPr.isDraft || myPr.lastPushAt === null) return null;
    const pushedAt = myPr.lastPushAt;
    const reviewer = reviewerToAsk(myPr, ctx.me);
    if (!reviewer) return null;
    // A comment after the push already tells them it is ready.
    if (myLastCommentAt && isAfter(myLastCommentAt, pushedAt)) return null;
    if (threadsAwaitingMe(facts).length > 0) return null;
    return {
      label: "Follow up",
      action: `Ask @${reviewer} to review again`,
      text: `You pushed your changes. Ask @${reviewer} to review again.`,
      steps: [
        "Open the pull request.",
        "Next to the reviewer's name, press the button with two arrows.",
        "If you cannot see it, leave a short comment.",
      ],
      url: item.url,
      linkText: "Open pull request",
      since: pushedAt,
    };
  },
};
