"use client";

import { useWork } from "@/components/app/work-provider";
import { Icon } from "@/components/ui/icon";
import { buttonStyles, pageTitle } from "@/components/ui/styles";
import { TurnBalance } from "@/components/ui/turn-balance";
import { timeAgo } from "./time";
import { useClock } from "./use-clock";

interface Counts {
  yours: number;
  waiting: number;
  merged: number;
  /** False on a first visit, when news covers the last 7 days. */
  hasVisited: boolean;
}

/** Title, how fresh the data is, and whose turn it is. */
export function PageHeader({
  fetchedAt,
  counts,
  tour,
}: {
  fetchedAt: string;
  counts: Counts;
  /** On phones it takes the place of the summary, so the first card stays where it is. */
  tour: React.ReactNode;
}) {
  const { isDemo, isLoading, refresh } = useWork();
  const clock = useClock();

  return (
    <header className="max-sm:-mt-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h1 tabIndex={-1} className={`${pageTitle} outline-none`}>
          Needs you
        </h1>
        <div className="flex items-center gap-x-1 text-[0.8125rem] text-muted sm:gap-x-3">
          <span>Updated {timeAgo(fetchedAt, clock)}</span>
          {/* Made-up data has nothing to refresh. */}
          {!isDemo && (
            <button
              type="button"
              onClick={refresh}
              className={`max-sm:-my-1 max-sm:w-11 max-sm:justify-center ${buttonStyles.quiet}`}
            >
              <Icon name="refresh" className={`size-4 ${isLoading ? "animate-spin" : ""}`} />
              <span className="max-sm:sr-only">{isLoading ? "Refreshing…" : "Refresh"}</span>
            </button>
          )}
        </div>
      </div>
      {tour && <div className="mt-2 sm:mt-3">{tour}</div>}
      <div className={`mt-2 sm:mt-6 sm:block ${tour ? "hidden" : ""}`}>
        <TurnBalance yours={counts.yours} theirs={counts.waiting} />
        {counts.merged > 0 && (
          <p className="mt-1.5 text-sm text-muted sm:mt-3">
            {counts.merged} merged {counts.hasVisited ? "since your last visit" : "this week"}.
          </p>
        )}
      </div>
    </header>
  );
}
