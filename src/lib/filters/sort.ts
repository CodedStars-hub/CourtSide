import type { Card, Progress, SortBy } from "@/lib/types";
import { getItemProgress } from "./progress";

const closestFirst: Progress[] = [
  "approved",
  "in-review",
  "changes-requested",
  "draft",
  "pr-linked",
  "assigned",
  "not-assigned",
  "merged",
  "closed",
];

/** Cards arrive most urgent first, so "urgent" keeps their order. Ties also keep it. */
export function sortCards(cards: Card[], sort: SortBy): Card[] {
  const sorted = [...cards];
  if (sort === "waiting") {
    sorted.sort((a, b) => Date.parse(a.verdict.since) - Date.parse(b.verdict.since));
  }
  if (sort === "updated") {
    sorted.sort((a, b) => lastUpdate(b) - lastUpdate(a));
  }
  if (sort === "closest") {
    sorted.sort((a, b) => stepsToMerge(a) - stepsToMerge(b));
  }
  return sorted;
}

function lastUpdate(card: Card): number {
  return Math.max(...[card.main, ...card.related].map((item) => Date.parse(item.updatedAt)));
}

function stepsToMerge(card: Card): number {
  return Math.min(...getItemProgress(card.main).map((step) => closestFirst.indexOf(step)));
}
