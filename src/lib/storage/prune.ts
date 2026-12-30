import type { Preferences, Snooze } from "@/lib/types";
import { MAX_ENTRIES } from "./schema";

/** Drops snoozes that are over, and the oldest entries of lists that grew too long. */
export function prunePreferences(preferences: Preferences, now: string): Preferences {
  const activeSnoozes = Object.entries(preferences.snoozes).filter(
    ([, snooze]) => !("until" in snooze) || Date.parse(snooze.until) > Date.parse(now),
  );
  const snoozesByDate = activeSnoozes.sort(([, a], [, b]) => snoozeTime(a) - snoozeTime(b));
  const notMyTurnByDate = Object.entries(preferences.notMyTurn).sort(
    ([, a], [, b]) => Date.parse(a) - Date.parse(b),
  );
  // Follow-ups have no date, but new ones are added at the end.
  const followUps = Object.entries(preferences.followUpsSent);

  return {
    ...preferences,
    snoozes: Object.fromEntries(snoozesByDate.slice(-MAX_ENTRIES.snoozes)),
    notMyTurn: Object.fromEntries(notMyTurnByDate.slice(-MAX_ENTRIES.notMyTurn)),
    followUpsSent: Object.fromEntries(followUps.slice(-MAX_ENTRIES.followUpsSent)),
  };
}

function snoozeTime(snooze: Snooze): number {
  return Date.parse("until" in snooze ? snooze.until : snooze.untilChangeSince);
}
