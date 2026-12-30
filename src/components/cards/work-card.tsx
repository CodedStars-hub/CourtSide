"use client";

import { useId } from "react";
import { Icon } from "@/components/ui/icon";
import { LabelBadge } from "@/components/ui/label-badge";
import { buttonStyles, linkStyles } from "@/components/ui/styles";
import type { Card, Program } from "@/lib/types";
import { CardExtras } from "./card-extras";
import type { HideChoice } from "./hiding";
import { elapsed } from "./time";
import { StatusNotes, WhereLine } from "./where-line";

/** A card that needs the user. The order of its parts is fixed: HANDOFF.md section 4. */
export function WorkCard({
  card,
  programs,
  now,
  onHide,
}: {
  card: Card;
  /** The joined programs this work belongs to. */
  programs: Program[];
  now: string;
  onHide: (card: Card, choice: HideChoice) => void;
}) {
  const headlineId = useId();
  const [headline, ...others] = card.verdict.reasons;

  const isUrgent = card.verdict.lane === "do-now";

  return (
    <article
      aria-labelledby={headlineId}
      className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:py-5"
    >
      <div className="sm:pt-0.5">
        <LabelBadge label={headline.label} />
      </div>
      <div className="min-w-0">
        <h3 id={headlineId} className="leading-snug font-medium wrap-anywhere">
          {headline.text}
        </h3>
        {others.length > 0 && (
          <div className="mt-2 text-sm">
            <p className="sr-only">Also on this one:</p>
            <ul className="space-y-1">
              {others.map((reason) => (
                <li key={`${reason.rule}:${reason.url}`} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-2 shrink-0 rounded-full border border-muted"
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {reason.text}{" "}
                    <a
                      href={reason.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-block text-muted hover:text-ink max-sm:py-1 ${linkStyles}`}
                    >
                      {reason.linkText}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <WhereLine card={card} programs={programs}>
          Waiting {elapsed(card.verdict.since, now)}
        </WhereLine>
        <StatusNotes card={card} />
      </div>
      <a
        href={headline.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`self-start max-sm:mt-1 ${isUrgent ? buttonStyles.primary : buttonStyles.secondary}`}
      >
        {headline.linkText}
        <Icon name="external" className="size-3.5 opacity-70" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <div className="min-w-0 sm:col-span-2 sm:col-start-2">
        <CardExtras card={card} onHide={onHide} />
      </div>
    </article>
  );
}
