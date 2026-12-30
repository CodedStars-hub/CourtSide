"use client";

import { useCards } from "@/components/app/use-cards";
import { useWork } from "@/components/app/work-provider";
import { plural } from "@/components/impact/plural";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { WorkData } from "@/lib/types";

/** Cards the user snoozed or marked "Not my turn", and that are still hidden. */
export function HiddenCards() {
  const { data, isLoading } = useWork();
  if (data) return <HiddenCount data={data} />;
  return (
    <p className="text-muted">
      {isLoading ? "Counting…" : "We can't count these until your work loads from GitHub."}
    </p>
  );
}

function HiddenCount({ data }: { data: WorkData }) {
  const { ready, update } = usePreferences();
  const { hidden } = useCards(data).groups;

  if (hidden.length === 0) {
    return (
      <p role="status" className="text-muted">
        No cards are hidden. When you snooze a card or choose Not my turn, it is counted here.
      </p>
    );
  }
  return (
    <>
      <p role="status">{plural(hidden.length, "card")} hidden.</p>
      <p className="text-sm text-muted">They come back by themselves when it is time.</p>
      <button
        type="button"
        className={`mt-3 ${buttonStyles.secondary}`}
        disabled={!ready}
        onClick={() => update((saved) => ({ ...saved, snoozes: {}, notMyTurn: {} }))}
      >
        Show them all now
      </button>
    </>
  );
}
