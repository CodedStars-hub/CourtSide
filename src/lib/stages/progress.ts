import type { Progress, PullRequestDetails, Review, WorkItem } from "@/lib/types";

/** How far along an item is. An issue can be both assigned and linked to a PR. */
export function getItemProgress(item: WorkItem): Progress[] {
  if (item.state !== "open") return [item.state];
  if (item.pr) return [getPullRequestProgress(item.pr)];

  const progress: Progress[] = [item.assignees.length > 0 ? "assigned" : "not-assigned"];
  const linked = item.issue?.linkedPullRequests ?? [];
  if (linked.some((pr) => pr.state !== "closed")) progress.push("pr-linked");
  return progress;
}

function getPullRequestProgress(pr: PullRequestDetails): Progress {
  if (pr.isDraft) return "draft";
  const decision = pr.reviewDecision ?? decideFromReviews(pr.reviews);
  return decision === "approved" || decision === "changes-requested" ? decision : "in-review";
}

/** GitHub gives no decision when reviews are optional, so use each maintainer's latest one. */
function decideFromReviews(reviews: Review[]): Review["state"] | null {
  const latest = new Map<string, Review["state"]>();
  for (const review of reviews) {
    // A plain comment does not replace an earlier approval or request for changes.
    if (review.isMaintainer && review.state !== "commented") {
      latest.set(review.author.login, review.state);
    }
  }
  const states = [...latest.values()];
  if (states.includes("changes-requested")) return "changes-requested";
  return states.includes("approved") ? "approved" : null;
}
