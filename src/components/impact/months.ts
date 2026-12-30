export interface MonthCount {
  /** "YYYY-MM" */
  month: string;
  count: number;
}

/** The 12 months ending with the month of `now`. Months without merges are 0. */
export function lastTwelveMonths(byMonth: MonthCount[], now: string): MonthCount[] {
  const end = new Date(now);
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11 + index, 1));
    return withCount(byMonth, date.toISOString().slice(0, 7));
  });
}

/** January to December of one year, such as "2026". */
export function monthsOfYear(byMonth: MonthCount[], year: string): MonthCount[] {
  return Array.from({ length: 12 }, (_, index) =>
    withCount(byMonth, `${year}-${String(index + 1).padStart(2, "0")}`),
  );
}

/** Every year that has a merge, newest first. */
export function yearsWithMerges(byMonth: MonthCount[]): string[] {
  const years = byMonth.filter(({ count }) => count > 0).map(({ month }) => month.slice(0, 4));
  return [...new Set(years)].sort().reverse();
}

/** "2026-03" becomes "Mar" or "March 2026". */
export function monthName(month: string, length: "short" | "long"): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: length,
    year: length === "long" ? "numeric" : undefined,
  });
}

function withCount(byMonth: MonthCount[], month: string): MonthCount {
  return { month, count: byMonth.find((entry) => entry.month === month)?.count ?? 0 };
}
