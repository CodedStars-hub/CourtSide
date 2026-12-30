import type { Card, Program } from "@/lib/types";

/** Repo, number, title and program badges. */
export function WhereLine({ card, programs }: { card: Card; programs: Program[] }) {
  const { main, related } = card;
  return (
    <div className="mt-2 text-sm sm:mt-3 wrap-anywhere">
      <p>
        <span className="font-semibold">
          {main.repo.fullName} #{main.number}
        </span>{" "}
        <span className="text-muted">{main.title}</span>{" "}
        {programs.map((program) => (
          <span
            key={program.id}
            className="mr-1 inline-block rounded border border-line-strong px-1.5 text-xs leading-5 font-medium"
          >
            {program.shortName}
          </span>
        ))}
      </p>
      {related.length > 0 && (
        <p className="text-muted">
          Together with {related.map((item) => `#${item.number}`).join(", ")}
        </p>
      )}
    </div>
  );
}

/** "Checking…" and "Stale", each with a few words that say what it means. */
export function StatusNotes({ card }: { card: Card }) {
  const { isChecking, isStale } = card.verdict;
  return (
    <>
      {isChecking && (
        <p className="mt-1 text-sm text-muted">
          <strong className="font-semibold text-ink">Checking…</strong> Some details are not in yet,
          so this may change.
        </p>
      )}
      {isStale && (
        <p className="mt-1 text-sm text-muted">
          <strong className="font-semibold text-ink">Stale.</strong> Nothing has happened here for
          14 days. You could follow up, finish it or close it.
        </p>
      )}
    </>
  );
}
