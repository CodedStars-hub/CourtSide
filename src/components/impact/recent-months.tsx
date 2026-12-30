import { getImpact } from "@/lib/impact";
import type { WorkItem } from "@/lib/types";
import { lastTwelveMonths, monthName } from "./months";

/** Six columns, one for each recent month, with its number on top. */
export function RecentMonths({ items, now }: { items: WorkItem[]; now: string }) {
  const months = lastTwelveMonths(getImpact(items).byMonth, now).slice(-6);
  const highest = Math.max(1, ...months.map(({ count }) => count));
  return (
    <ol className="mt-5 flex h-44 items-end gap-2.5">
      {months.map(({ month, count }) => (
        <li key={month} className="flex h-full flex-1 flex-col items-center justify-end text-muted">
          <span className="font-semibold text-ink">
            {count || <span className="sr-only">0</span>}
          </span>
          <span
            aria-hidden="true"
            className={`mt-1 w-full max-w-10 rounded-t-lg rounded-b-sm ${count ? "bg-done" : "h-0.75 bg-line-strong"}`}
            style={count ? { height: `${(count / highest) * 66}%` } : undefined}
          />
          <span className="mt-2 text-[0.9375rem]">{monthName(month, "short")}</span>
        </li>
      ))}
    </ol>
  );
}
