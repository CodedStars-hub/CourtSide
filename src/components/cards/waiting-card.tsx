import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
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
    <article className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <h3 className="font-medium wrap-anywhere">{waitingFor ?? "Waiting for a reply."}</h3>
        <WhereLine card={card} programs={programs}>
          Next: {nextActor ?? "a maintainer"}, for {elapsed(since, now)}
        </WhereLine>
        <StatusNotes card={card} />
      </div>
      <a
        href={card.main.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`self-start ${buttonStyles.quiet}`}
      >
        Open {card.main.pr ? "pull request" : "issue"}
        <Icon name="external" className="size-3.5" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </article>
  );
}
