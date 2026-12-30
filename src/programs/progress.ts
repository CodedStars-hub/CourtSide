import type {
  Program,
  ProgramEntry,
  ProgramOverrides,
  ProgramProgress,
  WorkItem,
} from "@/lib/types";
import { getProgramEntry, getSeasonPhase } from "./scoring";

/** Everything the Programs screen shows for one program. Points are an estimate. */
export function getProgress(
  program: Program,
  items: WorkItem[],
  overrides: ProgramOverrides,
  now: string,
): ProgramProgress {
  const entries = items
    .map((item) => getProgramEntry(program, item, overrides, now))
    .filter((entry): entry is ProgramEntry => entry !== null);

  // Your own projects earn nothing, so they do not count towards the certificate either.
  const merged = entries.filter((entry) => entry.status === "counts" && !entry.item.repo.isMine);
  const target = program.certificateTarget;

  return {
    program,
    entries,
    mergedCount: merged.length,
    points: merged.reduce((sum, entry) => sum + entry.points, 0),
    certificateRemaining: target === null ? null : Math.max(0, target - merged.length),
    ...getSeasonPhase(program, now),
  };
}
