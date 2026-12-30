import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import type { ProgramEntry, ProgramLevel } from "@/lib/types";
import { formatPoints } from "./points";

/** One PR in a program: where it stands, what it earns, and what to ask for. */
export function EntryRow({
  entry,
  levels,
  onRemove,
  onUndoAdd,
  isDisabled,
}: {
  entry: ProgramEntry;
  levels: ProgramLevel[];
  onRemove: () => void;
  onUndoAdd: () => void;
  isDisabled: boolean;
}) {
  const { item, isManual, warnings, points, possiblePoints } = entry;
  const canStillEarn = entry.status === "counts" || entry.status === "open";
  const action = isManual ? "Undo adding" : "Remove from program";
  const possible =
    possiblePoints === null ? "Not known yet" : `${formatPoints(possiblePoints)} points`;

  return (
    <li className="py-5">
      <p className="text-sm font-medium text-muted">
        {statusText(entry)}
        {isManual && " · added by you"}
      </p>
      <h4 className="mt-1 font-semibold wrap-anywhere">
        <a
          href={item.url}
          className="underline decoration-line-strong underline-offset-4 hover:decoration-ink"
        >
          {item.title}
        </a>
      </h4>
      <p className="text-sm wrap-anywhere text-muted">
        {item.repo.fullName} #{item.number}
      </p>

      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        {levels.length > 0 && <Fact name="Level">{entry.level ?? "No level label"}</Fact>}
        <Fact name="Points now">
          <span className={points < 0 ? "text-fix" : undefined}>{formatPoints(points)}</span>
        </Fact>
        {canStillEarn && !item.repo.isMine && possiblePoints !== points && (
          <Fact name={entry.status === "open" ? "If merged with the right labels" : "Could earn"}>
            {possible}
          </Fact>
        )}
      </dl>

      {!canStillEarn &&
        warnings.map((warning) => (
          <p key={warning} className="mt-2 text-sm text-muted">
            {warning}
          </p>
        ))}
      {canStillEarn && warnings.length > 0 && (
        <ul className="mt-3 space-y-2 rounded-lg bg-follow-soft px-3 py-2.5 text-sm text-follow">
          {warnings.map((warning) => (
            <li key={warning} className="flex gap-2">
              <Icon name="warning" className="mt-0.5 size-4" />
              <span className="min-w-0 wrap-anywhere">{warning}</span>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        aria-label={`${action}: ${item.title}`}
        className={`mt-2 -ml-1 ${buttonStyles.quiet}`}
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
      <dt className="text-muted">{name}</dt>
      <dd className="font-semibold">{children}</dd>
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
