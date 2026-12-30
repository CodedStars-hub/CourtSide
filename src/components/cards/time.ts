const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "3 days", "1 hour". Under a minute, or in the future, is "less than a minute". */
export function elapsed(since: string, now: string): string {
  const ms = Date.parse(now) - Date.parse(since);
  if (!(ms >= MINUTE)) return "less than a minute";
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  if (ms < DAY) return count(ms / HOUR, "hour");
  if (ms < 60 * DAY) return count(ms / DAY, "day");
  if (ms < 730 * DAY) return count(ms / (30 * DAY), "month");
  return count(ms / (365 * DAY), "year");
}

/** "3 days ago", or "just now". */
export function timeAgo(since: string, now: string): string {
  const ms = Date.parse(now) - Date.parse(since);
  return ms >= MINUTE ? `${elapsed(since, now)} ago` : "just now";
}

/** A day in the reader's own time zone, such as "Fri, 1 Jan". */
export function shortDay(date: string): string {
  return new Date(date).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** A clock time in the reader's own time zone, such as "14:05". */
export function clockTime(date: string): string {
  return new Date(date).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function count(amount: number, unit: string): string {
  const whole = Math.floor(amount);
  return `${whole} ${unit}${whole === 1 ? "" : "s"}`;
}
