"use client";

import { useState } from "react";
import { inputStyles } from "@/components/ui/styles";
import {
  lastTwelveMonths,
  monthName,
  monthsOfYear,
  yearsWithMerges,
  type MonthCount,
} from "./months";
import { plural } from "./plural";

const RECENT = "recent";

/** Columns for 12 months at a time, so every number fits on a phone. */
export function MonthChart({ byMonth, now }: { byMonth: MonthCount[]; now: string }) {
  const [period, setPeriod] = useState(RECENT);
  const years = yearsWithMerges(byMonth);
  const months = period === RECENT ? lastTwelveMonths(byMonth, now) : monthsOfYear(byMonth, period);
  const shownTotal = months.reduce((sum, { count }) => sum + count, 0);
  const highest = Math.max(1, ...months.map(({ count }) => count));
  const allMonths = byMonth.filter(({ count }) => count > 0).reverse();

  return (
    <div>
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="text-muted">Show</span>
        <span className="w-44">
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            className={inputStyles}
          >
            <option value={RECENT}>Last 12 months</option>
            {years.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </span>
      </label>

      <figure className="mt-4">
        <div
          role="img"
          aria-label={`Column chart, ${monthName(months[0].month, "long")} to ${monthName(months[11].month, "long")}: ${plural(shownTotal, "merged pull request")}. The table below has every number.`}
        >
          <ol className="flex h-44 items-end border-b border-line-strong">
            {months.map(({ month, count }) => (
              <li
                key={month}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              >
                {count > 0 && (
                  <>
                    <span className="text-xs font-medium tabular-nums">{count}</span>
                    <span
                      className="mt-1 w-3/5 max-w-9 shrink-0 rounded-t bg-court"
                      // 85% leaves room for the number above the tallest column.
                      style={{ height: `${(count / highest) * 85}%` }}
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
          <ol className="flex pt-1.5 text-[0.6875rem] text-muted sm:text-xs">
            {months.map(({ month }) => (
              <li key={month} className="min-w-0 flex-1 text-center">
                {monthName(month, "short")}
              </li>
            ))}
          </ol>
        </div>
        <figcaption className="mt-3 text-sm text-muted">
          {period === RECENT
            ? `${plural(shownTotal, "merge")} in the last 12 months.`
            : `${plural(shownTotal, "merge")} in ${period}.`}
        </figcaption>
      </figure>

      <details className="mt-1">
        <summary className="flex min-h-11 items-center text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">
          See every month as a table
        </summary>
        <table className="mt-1 w-full max-w-sm text-sm">
          <caption className="pb-2 text-left text-muted">
            Months with no merges are left out.
          </caption>
          <thead>
            <tr className="border-b border-line-strong text-left">
              <th scope="col" className="py-2 font-medium">
                Month
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Merged
              </th>
            </tr>
          </thead>
          <tbody>
            {allMonths.map(({ month, count }) => (
              <tr key={month} className="border-b border-line">
                <th scope="row" className="py-2 text-left font-normal">
                  {monthName(month, "long")}
                </th>
                <td className="py-2 text-right tabular-nums">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
