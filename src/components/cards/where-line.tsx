import type { Card, Program } from "@/lib/types";

/** Repo, number, title and program, then a short note such as "Waiting 2 days". */
export function WhereLine({
  card,
  programs,
  children,
}: {
  card: Card;
  programs: Program[];
  children: React.ReactNode;
}) {
  const { main, related } = card;
  return (
    <div className="mt-1.5 text-sm wrap-anywhere text-muted">
      <p>
        {main.repo.fullName} #{main.number}
        <Dot />
        {main.title}
        {programs.map((program) => (
          <span key={program.id}>
            <Dot />
            {program.shortName}
          </span>
        ))}
      </p>
      <p>
        {children}
        {related.length > 0 && (
          <>
            <Dot />
            Together with {related.map((item) => `#${item.number}`).join(", ")}
          </>
        )}
      </p>
    </div>
  );
}

function Dot() {
  return <> · </>;
}

/** "Checking…" and "Stale", each with a few words that say what it means. */
export function StatusNotes({ card }: { card: Card }) {
  const { isChecking, isStale } = card.verdict;
  return (
    <>
      {isChecking && (
        <p className="mt-1 text-sm text-muted">
          <strong className="font-medium text-ink">Checking…</strong> Some details are not in yet,
          so this may change.
        </p>
      )}
      {isStale && (
        <p className="mt-1 text-sm text-muted">
          <strong className="font-medium text-ink">Stale.</strong> Nothing has happened here for 14
          days. You could follow up, finish it or close it.
        </p>
      )}
    </>
  );
}
