"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { followUpMessage, shouldMoveOn } from "@/lib/rules/follow-up";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { Card } from "@/lib/types";

/** A polite message to copy. The user posts it; the app never does. */
export function FollowUpMessage({ card }: { card: Card }) {
  const { preferences, update } = usePreferences();
  // Kept from when this opened, so copying a second time does not at once say "move on".
  const [sentBefore] = useState(preferences.followUpsSent[card.id] ?? 0);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const message = followUpMessage(card);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      setResult("failed");
      return;
    }
    setResult("copied");
    // Copying twice while this is open is still one follow-up.
    if (result === "copied") return;
    update((p) => {
      const sent = (p.followUpsSent[card.id] ?? 0) + 1;
      return { ...p, followUpsSent: { ...p.followUpsSent, [card.id]: sent } };
    });
  }

  return (
    <div className="max-w-prose">
      {shouldMoveOn(sentBefore) && (
        <p className="mb-3">
          You have already followed up {sentBefore} times. Maintainers are often busy, and it is not
          about your work. It is fine to leave this one and move on to something else.
        </p>
      )}
      <blockquote className="border-l-4 border-line-strong pl-3">{message}</blockquote>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className={buttonStyles.secondary}>
          <Icon name="copy" />
          Copy
        </button>
        <p role="status">
          {result === "copied" && "Copied. Open the page on GitHub and paste it as a comment."}
          {result === "failed" && "Could not copy. Select the text above and copy it."}
        </p>
      </div>
    </div>
  );
}
