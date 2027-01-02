import type { Stage } from "@/lib/stages/stages";
import type { Tab } from "@/lib/stages/tabs";

/** "owner/repo#12" becomes "/contributions/owner/repo/12". */
export function contributionPath(id: string): string {
  return `/contributions/${id.replace("#", "/")}`;
}

/** Written out in full, because Tailwind only finds whole class names. */
export const stageText: Record<Stage, string> = {
  turn: "text-turn",
  start: "text-begin",
  waiting: "text-waiting",
  done: "text-done",
};

/** For the number of each tab, on Contributions and Home. */
export const tabColors: Record<Tab, string> = {
  open: "text-waiting",
  merged: "text-done",
  closed: "text-muted",
  issues: "text-begin",
  "closed-issues": "text-muted",
  all: "text-muted",
};
