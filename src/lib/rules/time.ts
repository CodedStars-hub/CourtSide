export const DAY_MS = 86_400_000;

/** How many days ago something happened, with decimals. */
export function daysSince(date: string, now: string): number {
  return (Date.parse(now) - Date.parse(date)) / DAY_MS;
}

/** null means "it never happened", so any date is after it. */
export function isAfter(date: string, other: string | null): boolean {
  return other === null || Date.parse(date) > Date.parse(other);
}

/** The latest of some dates, ignoring missing ones. */
export function latest(dates: (string | null | undefined)[]): string | null {
  let result: string | null = null;
  for (const date of dates) {
    if (date && isAfter(date, result)) result = date;
  }
  return result;
}

/** "today", "1 day" or "9 days", for use in sentences. */
export function dayCount(days: number): string {
  const whole = Math.floor(days);
  return whole === 1 ? "1 day" : `${whole} days`;
}
