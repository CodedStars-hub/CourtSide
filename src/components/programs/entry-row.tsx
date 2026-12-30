import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import type { ProgramEntry, ProgramLevel } from "@/lib/types";
import { formatPoints } from "./points";

/** One PR in a program: where it stands, what it earns, and what to ask for. */
export function EntryRow({
  entry,
  sharedWarnings = [],
  levels,
  onRemove,
  onUndoAdd,
  isDisabled,
}: {
  entry: ProgramEntry;
  /** Already shown once above the list, so left out here. */
  sharedWarnings?: string[];
  levels: ProgramLevel[];
  onRemove: () => void;
  onUndoAdd: () => void;
  isDisabled: boolean;
}) {
  const { item, isManual, points, possiblePoints } = entry;
  const warnings = entry.warnings.filter((warning) => !sharedWarnings.includes(warning));
  const canStillEarn = entry.status === "counts" || entry.status === "open";
  const action = isManual ? "Undo adding" : "Remove from program";
  const possible =
    possiblePoints === null ? "Not known yet" : `${formatPoints(possiblePoints)} points`;

  return (
    <li className="grid gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <h4 className="font-medium wrap-anywhere">
          <a href={item.url} className="underline-offset-4 hover:underline">
            {item.title}
          </a>
        </h4>
        <p className="mt-1 text-sm wrap-anywhere text-muted">
          {item.repo.fullName} #{item.number} · {statusText(entry)}
          {isManual && " · added by you"}
        </p>
        {warnings.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {warnings.map((warning) => (
              <li key={warning} className="flex gap-2">
                {canStillEarn && <Icon name="warning" className="mt-0.5 size-4 text-follow" />}
                <span className={`min-w-0 wrap-anywhere ${canStillEarn ? "" : "text-muted"}`}>
                  {warning}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm sm:text-right">
        {levels.length > 0 && <Fact name="Level">{entry.level ?? "No level label"}</Fact>}
        <Fact name="Points now">
          <span className={points < 0 ? "text-fix" : undefined}>{formatPoints(points)}</span>
        </Fact>
        {canStillEarn && !item.repo.isMine && possiblePoints !== points && (
          <Fact name={entry.status === "open" ? "If labelled right" : "Could earn"}>
            {possible}
          </Fact>
        )}
      </dl>

      <button
        type="button"
        aria-label={`${action}: ${item.title}`}
        className={`justify-self-start sm:-my-2 ${buttonStyles.quiet}`}
        onClick={isManual ? onUndoAdd : onRemove}
        disabled={isDisabled}
      >
        {action}
      </button>
    </li>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.8125rem] text-muted">{name}</dt>
      <dd className="mt-0.5 font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function statusText({ status, item }: ProgramEntry): string {
  switch (status) {
    case "counts":
      return "Merged in season";
    case "open":
      return "Open, can still count";
    case "closed":
      return "Closed without merging";
    case "outside-season":
      return item.state === "merged" ? "Merged outside the season" : "Not merged in time";
  }
}
