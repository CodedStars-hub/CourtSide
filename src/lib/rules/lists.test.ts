import { expect, test } from "vitest";
import { check, daysAgo, linkTo, makeIssue, makePr, NOW } from "@/fixtures/builders";
import { buildCards } from "./index";
import { cardUpdatedAt, groupCards } from "./lists";
import { testContext } from "./test-helpers";

const nothingHidden = { snoozes: {}, notMyTurn: {} };
const failing = makePr(
  { number: 1, updatedAt: daysAgo(2) },
  { checks: [check("test", "failing")] },
);
const conflict = makePr({ number: 2 }, { mergeable: "conflict" });
const waiting = makePr({ number: 3 });
const merged = makePr({ number: 4, state: "merged", mergedAt: daysAgo(1) });
const cards = buildCards([failing, conflict, waiting, merged], testContext());
const id = failing.id;

test("puts each card in its list and leaves out finished ones", () => {
  const groups = groupCards(cards, nothingHidden, NOW);
  expect(groups.doNow.map((card) => card.main.number)).toEqual([1]);
  expect(groups.doSoon.map((card) => card.main.number)).toEqual([2]);
  expect(groups.waiting.map((card) => card.main.number)).toEqual([3]);
  expect(groups.hidden).toEqual([]);
});

test("a snoozed card returns when the time comes", () => {
  const prefs = { ...nothingHidden, snoozes: { [id]: { until: "2027-01-21T08:00:00Z" } } };
  const before = groupCards(cards, prefs, "2027-01-21T07:59:59Z");
  expect(before.doNow).toEqual([]);
  expect(before.hidden).toMatchObject([{ card: { id }, why: "snoozed" }]);
  expect(groupCards(cards, prefs, "2027-01-21T08:00:00Z").doNow).toHaveLength(1);
});

test("snoozing until something changes ends with new activity", () => {
  const hiddenAt = (untilChangeSince: string) =>
    groupCards(cards, { ...nothingHidden, snoozes: { [id]: { untilChangeSince } } }, NOW);
  expect(hiddenAt(daysAgo(2)).doNow).toEqual([]);
  expect(hiddenAt(daysAgo(3)).doNow).toHaveLength(1);
});

test("not my turn hides a card until any item on it changes", () => {
  const issue = makeIssue({ number: 9, updatedAt: daysAgo(1) });
  const pr = { ...failing, pr: { ...failing.pr!, closesIssues: [linkTo(issue)] } };
  const [card] = buildCards([pr, issue], testContext());
  expect(cardUpdatedAt(card)).toBe(daysAgo(1));

  const group = (when: string) =>
    groupCards([card], { ...nothingHidden, notMyTurn: { [card.id]: when } }, NOW);
  expect(group(cardUpdatedAt(card)).hidden).toMatchObject([{ why: "not-my-turn" }]);
  expect(group(daysAgo(2)).doNow).toHaveLength(1);
});
