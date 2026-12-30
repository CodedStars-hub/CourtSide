import type { ProgramProgress } from "@/lib/types";
import { formatDay } from "@/programs/dates";

/** "Starts in 2 days", "12 days left" or "Ended on 30 Mar 2027". */
export function phaseText({ phase, daysLeft, program }: ProgramProgress): string {
  if (phase === "ended") return `Ended on ${formatDay(program.endDate)}`;
  if (phase === "upcoming") {
    return daysLeft === 1 ? "Starts tomorrow" : `Starts in ${daysLeft} days`;
  }
  if (daysLeft === 0) return "Last day today";
  return daysLeft === 1 ? "1 day left" : `${daysLeft} days left`;
}
