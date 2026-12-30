"use client";

import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { FailureNotice, FailurePage, Notice } from "@/components/cards/failure";

/** Takes the place of a screen's content until there is something to show. */
export function WorkLoading() {
  const { data, failure, progress, refresh } = useWork();
  if (failure && !data) return <FailurePage failure={failure} onRetry={refresh} />;
  return (
    <>
      <p role="status" className="mb-8 text-lg text-muted">
        {progress ? (
          <>
            Found <b className="font-semibold text-ink">{progress.open} open</b> and{" "}
            <b className="font-semibold text-ink">{progress.finished} finished</b>. Reading the
            details…
          </>
        ) : (
          "Reading your work from GitHub. The first time takes a few seconds."
        )}
      </p>
      <div
        aria-hidden="true"
        className="grid animate-pulse grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-5.5"
      >
        {[1, 2, 3, 4].map((card) => (
          <div key={card} className="h-130 overflow-hidden rounded-[1.75rem] bg-surface">
            <div className="h-46 bg-raised" />
          </div>
        ))}
      </div>
    </>
  );
}

/** Problems worth knowing about while older or partial work is on screen. */
export function WorkNotices() {
  const { failure, refresh } = useWork();
  const warnings = useContributions()?.data.warnings ?? [];
  if (!failure && warnings.length === 0) return null;
  return (
    <div className="mb-7 space-y-3">
      {failure && <FailureNotice failure={failure} onRetry={refresh} />}
      {warnings.length > 0 && (
        <Notice>
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </Notice>
      )}
    </div>
  );
}
