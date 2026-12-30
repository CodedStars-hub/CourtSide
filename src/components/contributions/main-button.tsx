"use client";

import { useState } from "react";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { followUpMessage } from "@/lib/rules/follow-up";
import type { Contribution } from "@/lib/stages/stages";
import { usePreferences } from "@/lib/storage/use-preferences";

/** The one thing to press: the exact place on GitHub, or a reminder to copy. */
export function MainButton({
  contribution,
  isAlone = false,
  className = "",
}: {
  contribution: Contribution;
  /** On its own page the button is always the bright one. */
  isAlone?: boolean;
  className?: string;
}) {
  const state = useContributions();
  const { isDemo } = useWork();
  const { card, stage, isReminderDue } = contribution;
  if (isReminderDue) {
    return <CopyReminder contribution={contribution} isAlone={isAlone} className={className} />;
  }

  const [reason] = card.verdict.reasons;
  const isMine = stage === "turn" || stage === "start";
  return (
    <a
      href={reason?.url ?? card.main.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        if (!isMine) return;
        if (isDemo) event.preventDefault(); // The demo's pages do not exist on GitHub.
        state?.watch(contribution);
      }}
      className={`min-h-13! ${isMine ? buttonStyles.primary : buttonStyles.secondary} ${className}`}
    >
      {isMine && reason ? reason.linkText : isMine ? "Open on GitHub" : "View on GitHub"}
      <Icon name="external" className="size-4.5" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function CopyReminder({
  contribution: { id, card },
  isAlone,
  className,
}: {
  contribution: Contribution;
  isAlone: boolean;
  className: string;
}) {
  const { update } = usePreferences();
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(followUpMessage(card));
    } catch {
      return setResult("failed");
    }
    // Copying twice in a row is still one reminder.
    if (result !== "copied") {
      update((p) => ({
        ...p,
        followUpsSent: { ...p.followUpsSent, [id]: (p.followUpsSent[id] ?? 0) + 1 },
      }));
    }
    setResult("copied");
  }

  const text =
    result === "copied"
      ? "Copied. Paste it on GitHub"
      : result === "failed"
        ? "Could not copy"
        : "Copy a polite message";
  return (
    <>
      <button
        type="button"
        onClick={copy}
        className={`min-h-13! ${isAlone ? buttonStyles.primary : buttonStyles.secondary} ${className}`}
      >
        {text}
        <Icon name={result === "copied" ? "check" : "copy"} className="size-4.5" />
      </button>
      {/* Screen readers do not notice a button that changes its words. */}
      <span role="status" className="sr-only">
        {result && text}
      </span>
    </>
  );
}
