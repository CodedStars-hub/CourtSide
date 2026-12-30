"use client";

import { useId, useState } from "react";
import { buttonStyles } from "@/components/ui/styles";
import type { Card, Reason } from "@/lib/types";
import { FollowUpMessage } from "./follow-up-message";
import { snoozeChoices, type HideChoice } from "./hiding";

type Panel = "why" | "help" | "message" | "snooze";

const names: Record<Panel, string> = {
  why: "Why is this here?",
  help: "How do I fix this?",
  message: "Copy a message",
  snooze: "Snooze",
};

/** The quiet row under a card. One panel is open at a time. */
export function CardExtras({
  card,
  onHide,
}: {
  card: Card;
  onHide: (card: Card, choice: HideChoice) => void;
}) {
  const [open, setOpen] = useState<Panel | null>(null);
  const panelId = useId();
  const { reasons } = card.verdict;
  const hasHelp = reasons.some((reason) => reason.help);
  const isFollowUp = reasons.some((reason) => reason.label === "Follow up");

  const panelButton = (panel: Panel) => (
    <button
      type="button"
      aria-expanded={open === panel}
      aria-controls={open === panel ? panelId : undefined}
      onClick={() => setOpen(open === panel ? null : panel)}
      className={`${buttonStyles.quiet} aria-expanded:text-ink aria-expanded:underline`}
    >
      {names[panel]}
    </button>
  );

  return (
    <div className="mt-3 border-t border-line pt-1">
      <div className="-mx-1 flex flex-wrap gap-x-4">
        {panelButton("why")}
        {hasHelp && panelButton("help")}
        {isFollowUp && panelButton("message")}
        {panelButton("snooze")}
        <button
          type="button"
          onClick={() => onHide(card, "not-my-turn")}
          className={buttonStyles.quiet}
        >
          Not my turn
        </button>
      </div>
      {open && (
        <div id={panelId} className="mt-1 mb-1 rounded-lg bg-sunken p-3 text-sm wrap-anywhere">
          {open === "why" && <Answers reasons={reasons} field="why" />}
          {open === "help" && <Answers reasons={reasons} field="help" />}
          {open === "message" && <FollowUpMessage card={card} />}
          {open === "snooze" && (
            <>
              <p>Hide this card until:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {snoozeChoices.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onHide(card, value)}
                    className={buttonStyles.secondary}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** One answer per reason. With several, each starts with the reason it belongs to. */
function Answers({ reasons, field }: { reasons: Reason[]; field: "why" | "help" }) {
  const answered = reasons.filter((reason) => reason[field]);
  return (
    <div className="max-w-prose space-y-3">
      {answered.map((reason) => (
        <div key={`${reason.rule}:${reason.url}`}>
          {reasons.length > 1 && <p className="font-semibold">{reason.text}</p>}
          <p>{reason[field]}</p>
        </div>
      ))}
    </div>
  );
}
