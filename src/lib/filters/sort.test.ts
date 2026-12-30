import { describe, expect, it } from "vitest";
import { daysAgo, makeIssue, makePr } from "@/fixtures/builders";
import { makeCard } from "./cards.testing";
import { sortCards } from "./sort";

const numbers = (cards: ReturnType<typeof makeCard>[]) => cards.map((card) => card.main.number);

describe("sortCards", () => {
  it("keeps the incoming order for urgent, and never changes the input", () => {
    const cards = [2, 1].map((number) => makeCard(makePr({ number })));
    expect(numbers(sortCards(cards, "urgent"))).toEqual([2, 1]);
    sortCards(cards, "updated");
    expect(numbers(cards)).toEqual([2, 1]);
  });

  it("puts the longest wait first", () => {
    const cards = [1, 9, 4].map((days) =>
      makeCard(makePr({ number: days }), { verdict: { since: daysAgo(days) } }),
    );
    expect(numbers(sortCards(cards, "waiting"))).toEqual([9, 4, 1]);
  });

  it("puts the latest update first, counting related items", () => {
    const cards = [
      makeCard(makePr({ number: 1, updatedAt: daysAgo(2) })),
      makeCard(makePr({ number: 2, updatedAt: daysAgo(5) }), {
        related: [makeIssue({ number: 3, updatedAt: daysAgo(1) })],
      }),
    ];
    expect(numbers(sortCards(cards, "updated"))).toEqual([2, 1]);
  });

  it("puts work closest to merging first", () => {
    const cards = [
      makeIssue({ number: 1 }),
      makePr({ number: 2 }, { isDraft: true }),
      makePr({ number: 3 }),
      makePr({ number: 4 }, { reviewDecision: "approved" }),
      makePr({ number: 5 }, { reviewDecision: "changes-requested" }),
      makePr({ number: 6, state: "merged" }),
    ].map((item) => makeCard(item));
    expect(numbers(sortCards(cards, "closest"))).toEqual([4, 3, 5, 2, 1, 6]);
  });
});
