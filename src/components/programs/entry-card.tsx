import Link from "next/link";
import { useProjectColor } from "@/components/app/project-colors";
import { useWork } from "@/components/app/work-provider";
import { contributionPath } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import type { ProgramEntry, ProgramLevel } from "@/lib/types";
import { formatPoints } from "./points";

/** One PR in a program: whether it counts, what it earns, and what is missing. */
export function EntryCard({
  entry,
  sharedWarnings = [],
  levels,
  onRemove,
  onUndoAdd,
  isDisabled,
}: {
  entry: ProgramEntry;
  /** Already shown once above the cards, so left out here. */
  sharedWarnings?: string[];
  levels: ProgramLevel[];
  onRemove: () => void;
  onUndoAdd: () => void;
  isDisabled: boolean;
}) {
  const { basePath } = useWork();
  const colorOf = useProjectColor();
  const { item, isManual } = entry;
  const canStillEarn = entry.status === "counts" || entry.status === "open";
  // For the others, the status already says why.
  const warnings = canStillEarn
    ? entry.warnings.filter((warning) => !sharedWarnings.includes(warning))
    : [];
  const status = describeStatus(entry);
  const action = isManual ? "Undo adding" : "Remove";

  return (
    <li className="flex flex-col overflow-hidden rounded-[1.75rem] bg-surface">
      <div
        className="min-h-40 p-6 text-on-project"
        style={{ background: colorOf(item.repo.fullName) }}
      >
        <div className="flex items-center gap-3.5">
          <ProjectTile repo={item.repo} isOnColor />
          <div className="min-w-0 leading-snug">
            <p className="truncate text-[1.0625rem] font-semibold">{item.repo.name}</p>
            <p className="text-[0.9375rem]">
              #{item.number}
              {isManual && ", added by you"}
            </p>
          </div>
        </div>
        <h4 className="mt-5 font-display text-[1.375rem] tracking-[-0.02em]">
          <Link
            href={basePath + contributionPath(item.id)}
            className="line-clamp-3 wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-on-project"
          >
            {item.title}
          </Link>
        </h4>
      </div>

      <div className="flex flex-1 flex-col p-6 pb-4">
        <p className={`text-[0.9375rem] font-semibold ${status.color}`}>{status.text}</p>
        <p className="mt-1 text-[1.1875rem] font-semibold tracking-[-0.01em]">
          {pointsText(entry)}
        </p>
        {levels.length > 0 && canStillEarn && (
          <p className="mt-1 text-muted">{entry.level ? `${entry.level} level` : "No level yet"}</p>
        )}
        {warnings.length > 0 && (
          <ul className="mt-4 space-y-2">
            {warnings.map((warning) => (
              <li key={warning} className="flex gap-2.5">
                <Icon name="warning" className="mt-0.5 size-5 text-turn" />
                <span className="min-w-0 wrap-anywhere">{warning}</span>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          aria-label={`${action}: ${item.title}`}
          className={`mt-auto self-start pt-3 ${buttonStyles.quiet}`}
          onClick={isManual ? onUndoAdd : onRemove}
          disabled={isDisabled}
        >
          {action}
        </button>
      </div>
    </li>
  );
}

function describeStatus({ status, item }: ProgramEntry): { text: string; color: string } {
  switch (status) {
    case "counts":
      return { text: "Merged in season", color: "text-done" };
    case "open":
      return { text: "Open, can still count", color: "text-waiting" };
    case "closed":
      return { text: "Closed without merging", color: "text-muted" };
    case "outside-season":
      return {
        text: item.state === "merged" ? "Merged outside the season" : "Not merged in time",
        color: "text-muted",
      };
  }
}

function pointsText({ status, points, possiblePoints, item }: ProgramEntry): string {
  if (status === "closed" || status === "outside-season") return "Does not count";
  const now = `${formatPoints(points)} points`;
  if (item.repo.isMine || possiblePoints === points) return now;
  if (status === "open") {
    return possiblePoints === null
      ? "Points not known yet"
      : `Could earn ${formatPoints(possiblePoints)} points`;
  }
  return possiblePoints === null
    ? `${now} so far`
    : `${now}, could be ${formatPoints(possiblePoints)}`;
}
