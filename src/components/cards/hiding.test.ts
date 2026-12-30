import { describe, expect, it } from "vitest";
import { daysAgo, makePr, NOW } from "@/fixtures/builders";
import { groupCards } from "@/lib/rules/lists";
import { defaultPreferences } from "@/lib/storage/schema";
import type { Card } from "@/lib/types";
import { bringBack, describeHidden, hideCard, type HideChoice } from "./hiding";

function makeCard(updatedAt = daysAgo(1)): Card {
  const main = makePr({ updatedAt });
  return {
    id: main.id,
    main,
    related: [],
    verdict: {
      itemId: main.id,
      state: "your-turn",
      lane: "do-now",
      reasons: [],
      label: "Reply",
      since: updatedAt,
      nextActor: null,
      waitingFor: null,
      isChecking: false,
      isStale: false,
    },
  };
}

const later = (days: number) => daysAgo(-days);
const isHidden = (choice: HideChoice, now: string, card = makeCard()) => {
  const preferences = hideCard(defaultPreferences, makeCard(), choice, new Date(NOW));
  return groupCards([card], preferences, now).hidden.length === 1;
};

describe("hideCard", () => {
  it("hides until tomorrow", () => {
    expect(isHidden("tomorrow", NOW)).toBe(true);
    expect(isHidden("tomorrow", later(2))).toBe(false);
  });

  it("hides until next week", () => {
    expect(isHidden("next-week", later(5))).toBe(true);
    expect(isHidden("next-week", later(8))).toBe(false);
  });

  it.each<HideChoice>(["until-change", "not-my-turn"])("%s ends with new activity", (choice) => {
    expect(isHidden(choice, later(60))).toBe(true);
    expect(isHidden(choice, later(1), makeCard(later(0.5)))).toBe(false);
  });

  it("replaces an earlier choice, and can be undone", () => {
    const card = makeCard();
    const snoozed = hideCard(defaultPreferences, card, "tomorrow", new Date(NOW));
    const notMine = hideCard(snoozed, card, "not-my-turn", new Date(NOW));
    expect(notMine.snoozes).toEqual({});
    expect(describeHidden(notMine, card.id)).toMatch(/Marked as done/);
    expect(bringBack(notMine, card.id)).toEqual(defaultPreferences);
  });
});
