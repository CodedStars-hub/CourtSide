import {
  currentReviews,
  isApproved,
  isTeam,
  lastHumanComment,
  reviewersToAskAgain,
  sameLogin,
} from "./facts";
import type { Facts } from "./facts";

export interface Waiting {
  /** What we wait for. Also picks the follow-up message. */
  kind:
    "nothing" | "run-checks" | "merge" | "review" | "threads" | "issue" | "someone-else" | "my-pr";
  /** "@sam", "a team", "a maintainer", or null when nobody has to act. */
  nextActor: string | null;
  /** One sentence. */
  waitingFor: string;
  /** False when a reminder would make no sense. */
  canFollowUp: boolean;
}

const nothing = (waitingFor: string): Waiting => ({
  kind: "nothing",
  nextActor: null,
  waitingFor,
  canFollowUp: false,
});

/** Says who moves next, for an open item where no rule needs me. */
export function describeWaiting(facts: Facts): Waiting {
  if (facts.myPr) return describeMyPullRequest(facts);
  if (facts.item.issue && (facts.isAuthor || facts.isAssigned)) return describeMyIssue(facts);
  return nothing("You are only taking part here. Nothing is waiting for you.");
}

function describeMyPullRequest({ item, myPr, ctx }: Facts): Waiting {
  const pr = myPr!;
  if (pr.isDraft) return nothing("This is still your draft. Nobody is waiting.");

  if (pr.checks.some((check) => check.state === "needs-approval")) {
    return ask("run-checks", "a maintainer", "allow the checks to run");
  }
  if (isApproved(pr, ctx.me)) {
    if (item.repo.isMine) return nothing("Approved. You can merge it when you are ready.");
    const approver = currentReviews(pr, ctx.me).findLast(
      (review) => review.state === "approved" && review.isMaintainer,
    );
    return ask("merge", name(approver?.author.login), "merge it");
  }
  if (pr.requestedReviewers.length > 0) {
    // A person is more useful to name than a team.
    const reviewer = pr.requestedReviewers.find((r) => !isTeam(r)) ?? pr.requestedReviewers[0];
    return ask("review", name(reviewer), "review it");
  }
  const askedForChanges = reviewersToAskAgain(pr, ctx.me).at(-1);
  if (askedForChanges) return ask("review", name(askedForChanges), "review it again");
  if (item.repo.isMine) return nothing("This is your own project. You can merge it when ready.");

  const answered = pr.threads
    .filter((thread) => !thread.isResolved)
    .find((thread) => {
      const last = lastHumanComment(thread);
      return last !== undefined && sameLogin(last.author.login, ctx.me);
    });
  if (answered) {
    const maintainer = answered.comments.findLast(
      (comment) =>
        comment.isMaintainer && !comment.author.isBot && !sameLogin(comment.author.login, ctx.me),
    );
    return ask("threads", name(maintainer?.author.login), "check your answers");
  }
  return ask("review", "a maintainer", "review it");
}

function describeMyIssue({ item, isAuthor, isAssigned, ctx }: Facts): Waiting {
  const pullRequests = item.issue!.linkedPullRequests.filter((pr) => pr.state !== "closed");
  const mine = pullRequests.find((pr) => sameLogin(pr.author.login, ctx.me));
  if (mine?.state === "merged") return nothing("Your pull request for this was merged.");
  if (mine) {
    return {
      kind: "my-pr",
      nextActor: "a maintainer",
      waitingFor: `Waiting for your pull request #${mine.number} to be reviewed.`,
      canFollowUp: false,
    };
  }
  if (isAssigned) return nothing("You are assigned. Start when you are ready.");

  const helper = pullRequests[0]?.author ?? item.assignees[0];
  if (helper) {
    return { ...ask("someone-else", `@${helper.login}`, "finish it"), canFollowUp: false };
  }
  if (isAuthor && item.repo.isMine) return nothing("This is your own project. Nobody is waiting.");
  return ask("issue", "a maintainer", "reply or assign someone");
}

function ask(kind: Waiting["kind"], nextActor: string, action: string): Waiting {
  return {
    kind,
    nextActor,
    waitingFor: `Waiting for ${nextActor} to ${action}.`,
    canFollowUp: true,
  };
}

function name(login: string | undefined): string {
  if (!login) return "a maintainer";
  return isTeam(login) ? login : `@${login}`;
}
