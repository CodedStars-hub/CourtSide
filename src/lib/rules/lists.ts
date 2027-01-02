import type { Card, Preferences } from "@/lib/types";
import { latest } from "./time";

export interface CardGroups {
  doNow: Card[];
  doSoon: Card[];
  waiting: Card[];
  hidden: { card: Card; why: "snoozed" | "not-my-turn" }[];
}

type HidingPreferences = Pick<Preferences, "snoozes" | "notMyTurn">;

/** Splits cards into the lists on the Needs you screen, keeping their order. */
export function groupCards(cards: Card[], prefs: HidingPreferences, now: string): CardGroups {
  const groups: CardGroups = { doNow: [], doSoon: [], waiting: [], hidden: [] };
  for (const card of cards) {
    if (card.verdict.lane === "none" && card.main.state !== "open") continue;
    const why = whyHidden(card, prefs, now);
    if (why) groups.hidden.push({ card, why });
    else if (card.verdict.lane === "do-now") groups.doNow.push(card);
    else if (card.verdict.lane === "do-soon") groups.doSoon.push(card);
    else if (card.verdict.lane === "waiting") groups.waiting.push(card);
  }
  return groups;
}

/**
 * The newest `updatedAt` on the card. Save this value when hiding a card, so that
 * only later activity on the PR or its issues brings it back.
 */
export function cardUpdatedAt(card: Card): string {
  return latest([card.main, ...card.related].map((item) => item.updatedAt)) ?? card.main.updatedAt;
}

function whyHidden(card: Card, prefs: HidingPreferences, now: string) {
  const updatedAt = Date.parse(cardUpdatedAt(card));

  const snooze = prefs.snoozes[card.id];
  if (snooze) {
    const isSnoozed =
      "until" in snooze
        ? Date.parse(now) < Date.parse(snooze.until)
        : updatedAt <= Date.parse(snooze.untilChangeSince);
    if (isSnoozed) return "snoozed" as const;
  }

  const hiddenAt = prefs.notMyTurn[card.id];
  if (hiddenAt && updatedAt <= Date.parse(hiddenAt)) return "not-my-turn" as const;
  return null;
}
