import type { Contribution } from "./stages";

/** The plain question a tab answers. Each contribution is in exactly one, and in "all". */
export type Tab = "open" | "merged" | "closed" | "issues" | "closed-issues" | "all";

export const TABS: Tab[] = ["open", "merged", "closed", "issues", "closed-issues", "all"];

export const tabNames: Record<Tab, string> = {
  open: "Open PRs",
  merged: "Merged PRs",
  closed: "Closed PRs",
  issues: "Open issues",
  "closed-issues": "Closed issues",
  all: "All",
};

export const tabHints: Record<Tab, string> = {
  open: "Your pull requests that are not merged yet.",
  merged: "Your pull requests that were merged.",
  closed: "Pull requests that were closed without being merged.",
  issues: "Issues you opened or are assigned to, without a pull request of yours.",
  "closed-issues": "Issues of yours that were closed in the last 90 days.",
  all: "Every pull request and issue of yours.",
};

export function isInTab({ card: { main } }: Contribution, tab: Tab): boolean {
  switch (tab) {
    case "all":
      return true;
    case "issues":
      return main.pr === null && main.state === "open";
    case "closed-issues":
      return main.pr === null && main.state !== "open";
    default:
      return main.pr !== null && main.state === tab;
  }
}
