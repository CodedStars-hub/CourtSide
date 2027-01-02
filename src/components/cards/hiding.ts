import type { Card, Preferences } from "@/lib/types";
import { cardUpdatedAt } from "@/lib/rules/lists";
import { shortDay } from "./time";

/** The ways to put a card away. "not-my-turn" is the button "No action needed from me". The card itself comes back by the rules in lib/rules/lists. */
export type HideChoice = "tomorrow" | "next-week" | "until-change" | "not-my-turn";

export const snoozeChoices: { value: HideChoice; label: string }[] = [
  { value: "tomorrow", label: "Tomorrow" },
  { value: "next-week", label: "Next week" },
  { value: "until-change", label: "Until something changes" },
];

export function hideCard(
  preferences: Preferences,
  card: Card,
  choice: HideChoice,
  now: Date,
): Preferences {
  // Start clean, so a card is never both snoozed and marked "not my turn".
  const shown = bringBack(preferences, card.id);
  const updatedAt = cardUpdatedAt(card);
  if (choice === "not-my-turn") {
    return { ...shown, notMyTurn: { ...shown.notMyTurn, [card.id]: updatedAt } };
  }
  const snooze =
    choice === "until-change"
      ? { untilChangeSince: updatedAt }
      : { until: startOfDay(now, choice === "tomorrow" ? 1 : 7) };
  return { ...shown, snoozes: { ...shown.snoozes, [card.id]: snooze } };
}

export function bringBack(preferences: Preferences, cardId: string): Preferences {
  const snoozes = { ...preferences.snoozes };
  const notMyTurn = { ...preferences.notMyTurn };
  delete snoozes[cardId];
  delete notMyTurn[cardId];
  return { ...preferences, snoozes, notMyTurn };
}

/** Says when a hidden card comes back. */
export function describeHidden(preferences: Preferences, cardId: string): string {
  const snooze = preferences.snoozes[cardId];
  if (!snooze) return "Marked as done. It comes back if something new happens.";
  if ("until" in snooze) return `Snoozed until ${shortDay(snooze.until)}.`;
  return "Snoozed until something changes.";
}

/** Midnight in the reader's time zone, so a snoozed card is there in the morning. */
function startOfDay(now: Date, daysAhead: number): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead).toISOString();
}
