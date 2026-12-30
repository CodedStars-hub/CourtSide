import type { Card, LinkedItem, WorkItem } from "@/lib/types";
import { getItemProgress } from "./progress";

export interface JourneyStep {
  name: string;
  state: "done" | "current" | "ahead";
  /** When it was reached, if known. */
  at: string | null;
}

type Step = [name: string, at: string | null];

/** How far a contribution has come, like the tracking line of a parcel. */
export function getJourney({ main, related }: Card): JourneyStep[] {
  return main.pr ? followPullRequest(main) : followIssue(main, related);
}

function followPullRequest(item: WorkItem): JourneyStep[] {
  const pr = item.pr!;
  const opened: Step = [pr.isDraft ? "Draft" : "Opened", item.createdAt];
  // Details of finished work are not kept, so show only what is certain.
  if (item.state === "merged") return line([opened, ["Merged", item.mergedAt]], 2);
  if (item.state === "closed") return line([opened, ["Closed", item.closedAt]], 2);

  const [progress] = getItemProgress(item);
  const latest = (state: string) =>
    pr.reviews.findLast((review) => review.state === state && review.isMaintainer)?.submittedAt;
  const review: Step =
    progress === "changes-requested"
      ? ["Changes asked", latest("changes-requested") ?? null]
      : ["Review", pr.reviews[0]?.submittedAt ?? pr.reviewRequestedAt];
  const approved: Step = ["Approved", latest("approved") ?? null];
  const current = progress === "draft" ? 0 : progress === "approved" ? 2 : 1;
  return line([opened, review, approved, ["Merged", null]], current);
}

function followIssue(item: WorkItem, related: WorkItem[]): JourneyStep[] {
  const opened: Step = ["Opened", item.createdAt];
  if (item.state !== "open") return line([opened, ["Closed", item.closedAt]], 2);

  const isMine = item.myRoles.includes("assignee");
  const links: (LinkedItem | WorkItem)[] = [
    ...(item.issue?.linkedPullRequests ?? []),
    ...related.filter((other) => other.pr !== null),
  ].filter((pr) => pr.state !== "closed");
  const steps: Step[] = [
    opened,
    [isMine ? "Assigned to you" : "Assigned", item.issue?.assignedToMeAt ?? null],
    ["Pull request", links[0]?.createdAt ?? null],
    ["Merged", null],
  ];
  if (links.some((pr) => pr.state === "merged")) return line(steps, 3);
  if (links.length > 0) return line(steps, 2);
  return line(steps, item.assignees.length > 0 ? 1 : 0);
}

/** Steps before `current` are done. Dates of steps still ahead are left out. */
function line(steps: Step[], current: number): JourneyStep[] {
  return steps.map(([name, at], index) => ({
    name,
    state: index < current ? "done" : index === current ? "current" : "ahead",
    at: index <= current ? at : null,
  }));
}
