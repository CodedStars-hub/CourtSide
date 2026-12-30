"use client";

import { useId } from "react";
import { Icon } from "@/components/ui/icon";
import { LabelBadge } from "@/components/ui/label-badge";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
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

  return (
    <article aria-labelledby={headlineId} className={`p-3 sm:p-4 ${panelStyles}`}>
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <LabelBadge label={headline.label} />
          <h3
            id={headlineId}
            className="mt-1.5 text-base leading-snug sm:mt-2 sm:text-lg font-semibold wrap-anywhere"
          >
            {headline.text}
          </h3>
          {others.length > 0 && (
            <div className="mt-2 text-sm">
              <p className="text-muted">Also on this one:</p>
              <ul className="mt-1 space-y-1">
                {others.map((reason) => (
                  <li key={`${reason.rule}:${reason.url}`} className="flex gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-court"
                    />
                    <span className="min-w-0 wrap-anywhere">
                      {reason.text}{" "}
                      <a
                        href={reason.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block py-1 font-medium text-court underline underline-offset-4"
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
          <WhereLine card={card} programs={programs} />
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Icon name="clock" />
            Waiting {elapsed(card.verdict.since, now)}
          </p>
          <StatusNotes card={card} />
        </div>
        <a
          href={headline.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`self-start sm:mt-1 ${buttonStyles.primary}`}
        >
          {headline.linkText}
          <Icon name="external" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
      <CardExtras card={card} onHide={onHide} />
    </article>
  );
}
