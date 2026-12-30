import { Icon } from "@/components/ui/icon";
import { panelStyles } from "@/components/ui/styles";
import type { Card, Program } from "@/lib/types";
import { elapsed } from "./time";
import { StatusNotes, WhereLine } from "./where-line";

/** Someone else moves next, so there is no main button. */
export function WaitingCard({
  card,
  programs,
  now,
}: {
  card: Card;
  programs: Program[];
  now: string;
}) {
  const { waitingFor, nextActor, since } = card.verdict;
  return (
    <article className={`px-4 py-3 ${panelStyles}`}>
      <h3 className="font-semibold wrap-anywhere">{waitingFor ?? "Waiting for a reply."}</h3>
      <WhereLine card={card} programs={programs} />
      <p className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-muted">
        <span className="wrap-anywhere">
          Next: {nextActor ?? "a maintainer"} · {elapsed(since, now)}
        </span>
        <a
          href={card.main.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-court underline underline-offset-4 sm:min-h-8"
        >
          Open {card.main.pr ? "pull request" : "issue"}
          <Icon name="external" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
      <StatusNotes card={card} />
    </article>
  );
}
