"use client";

import { useWork } from "@/components/app/work-provider";
import { Court } from "@/components/ui/court";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { timeAgo } from "./time";
import { useClock } from "./use-clock";

interface Counts {
  yours: number;
  waiting: number;
  merged: number;
  /** False on a first visit, when news covers the last 7 days. */
  hasVisited: boolean;
}

/** Title, how fresh the data is, the court, and the one-sentence summary. */
export function PageHeader({
  fetchedAt,
  counts,
  tour,
}: {
  fetchedAt: string;
  counts: Counts;
  /** On phones it takes the place of the court, so the first card stays where it is. */
  tour: React.ReactNode;
}) {
  const { isDemo, isLoading, refresh } = useWork();
  const clock = useClock();

  return (
    <header className="max-sm:-mt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h1 tabIndex={-1} className="font-wide text-2xl sm:text-3xl">
          Needs you
        </h1>
        <div className="flex items-center gap-x-1 text-sm sm:gap-x-3 text-muted">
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
      <div
        className={`mt-1.5 items-center gap-x-6 gap-y-1.5 sm:mt-3 sm:grid sm:grid-cols-[22rem_1fr] ${tour ? "hidden" : "grid"}`}
      >
        <Court yours={counts.yours} theirs={counts.waiting} className={phoneCourt} />
        <p className="text-pretty max-sm:text-sm sm:text-lg">{summary(counts)}</p>
      </div>
    </header>
  );
}

/** A flatter court on phones, so the first card fits on the screen. */
const phoneCourt =
  "max-sm:p-1 max-sm:[&>div>div]:min-h-0 max-sm:[&>div>div]:gap-0.5 max-sm:[&>div>div]:px-2.5 max-sm:[&>div>div]:pt-0.5 max-sm:[&>div>div]:pb-1.5 max-sm:[&>div>div>div]:gap-1";

function summary({ yours, waiting, merged, hasVisited }: Counts): string {
  const parts = [
    yours === 0 ? "Nothing needs you" : `${yours} ${yours === 1 ? "needs" : "need"} you`,
  ];
  if (waiting > 0) parts.push(`${waiting} waiting on maintainers`);
  if (merged > 0)
    parts.push(`${merged} merged ${hasVisited ? "since your last visit" : "this week"}`);
  return `${parts.join(", ")}.`;
}
