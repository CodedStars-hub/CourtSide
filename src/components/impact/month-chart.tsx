"use client";

import { useState } from "react";
import { linkStyles, sectionTitle } from "@/components/ui/styles";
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
    <section aria-labelledby="months" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="months" className={sectionTitle}>
          Merged each month
        </h2>
        <select
          aria-label="Months to show"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          className="min-h-12 rounded-xl bg-surface px-4 text-base"
        >
          <option value={RECENT}>Last 12 months</option>
          {years.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>

      <div
        role="img"
        aria-label={`Column chart, ${monthName(months[0].month, "long")} to ${monthName(months[11].month, "long")}: ${plural(shownTotal, "merged pull request")}. The table below has every number.`}
        className="mt-6"
      >
        <ol className="flex h-60 items-end gap-1.5 text-muted sm:gap-3">
          {months.map(({ month, count }) => (
            <li
              key={month}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end text-[0.9375rem]"
            >
              {count > 0 && (
                <span className="font-semibold text-ink tabular-nums sm:text-base">{count}</span>
              )}
              <span
                className={`mt-1 w-full max-w-12 shrink-0 rounded-t-lg rounded-b-sm ${count ? "bg-done" : "h-0.75 bg-line-strong"}`}
                // 74% leaves room for the number above the tallest column and the month below.
                style={count ? { height: `${(count / highest) * 74}%` } : undefined}
              />
              {/* One letter on phones, where twelve short names do not fit. */}
              <span className="mt-2 sm:hidden">{monthName(month, "short")[0]}</span>
              <span className="mt-2 hidden sm:block">{monthName(month, "short")}</span>
            </li>
          ))}
        </ol>
      </div>

      <details className="mt-3">
        <summary className={`inline-flex min-h-11 items-center text-muted ${linkStyles}`}>
          See the numbers as a table
        </summary>
        <table className="mt-1 w-full max-w-sm">
          <caption className="sr-only">Months with no merges are left out.</caption>
          <thead>
            <tr className="border-b border-line-strong text-left">
              <th scope="col" className="py-2.5 font-medium">
                Month
              </th>
              <th scope="col" className="py-2.5 text-right font-medium">
                Merged
              </th>
            </tr>
          </thead>
          <tbody>
            {allMonths.map(({ month, count }) => (
              <tr key={month} className="border-b border-line">
                <th scope="row" className="py-2.5 text-left font-normal">
                  {monthName(month, "long")}
                </th>
                <td className="py-2.5 text-right tabular-nums">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
