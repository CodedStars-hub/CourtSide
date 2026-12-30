import type { Stage } from "@/lib/stages/stages";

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
