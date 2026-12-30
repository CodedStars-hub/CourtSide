import type { FilterState, Label, MyRole, Progress, SortBy } from "@/lib/types";

/** The words shown for each choice, in the order they are listed. */

export const actionLabels: Label[] = ["Reply", "Fix", "Start", "Follow up", "Take a look"];

export const kindNames: Record<FilterState["kind"], string> = {
  all: "All",
  pr: "PRs",
  issue: "Issues",
};

export const roleNames: Record<MyRole, string> = {
  author: "Opened by me",
  assignee: "Assigned to me",
  commenter: "Commented on by me",
};

export const progressNames: Record<Progress, string> = {
  draft: "Draft",
  "in-review": "In review",
  "changes-requested": "Changes requested",
  approved: "Approved",
  assigned: "Assigned",
  "not-assigned": "Not assigned",
  "pr-linked": "PR linked",
  merged: "Merged",
  closed: "Closed",
};

export const sortNames: Record<SortBy, string> = {
  urgent: "Most urgent",
  waiting: "Longest waiting",
  updated: "Recently updated",
  closest: "Closest to merging",
};
