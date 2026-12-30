"use client";

import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { plural } from "@/components/impact/plural";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";

/** How many contributions the user moved away, with one button to undo that. */
export function PutAway() {
  const { isLoading } = useWork();
  const { ready, update } = usePreferences();
  const contributions = useContributions()?.contributions;

  if (!contributions) {
    return (
      <p className="text-muted">
        {isLoading ? "Counting…" : "We can count these once your work has loaded."}
      </p>
    );
  }
  const count = contributions.filter(({ putAway }) => putAway !== null).length;
  return (
    <>
      <p role="status" className="text-lg font-semibold">
        {count === 0 ? "Nothing is put away" : `${plural(count, "contribution")} put away`}
      </p>
      {count > 0 && (
        <button
          type="button"
          className={`mt-4 ${buttonStyles.secondary}`}
          disabled={!ready}
          onClick={() => update((saved) => ({ ...saved, snoozes: {}, notMyTurn: {} }))}
        >
          {count === 1 ? "Move it back" : "Move them all back"}
        </button>
      )}
    </>
  );
}
