import { expect, test } from "vitest";
import type { RuleContext, WorkItem } from "@/lib/types";
import { buildCards } from "@/lib/rules";
import { groupCards } from "@/lib/rules/lists";
import { getNews } from "@/lib/rules/news";
import { swoc7 } from "@/programs/swoc-7";
import { ME } from "./builders";
import { demoPreferences, demoWork } from "./demo";

const BEFORE_SEASON = "2026-12-30T09:00:00Z";
const IN_SEASON = "2027-02-10T09:00:00Z";

function openDemo(now: string) {
  const data = demoWork(now);
  const prefs = demoPreferences(now);
  const context: RuleContext = {
    me: data.me.login,
    now,
    followUpDays: data.followUpDays,
    programs: [swoc7],
    programOverrides: prefs.programOverrides,
  };
  const cards = buildCards(data.items, context);
  return { data, prefs, cards, groups: groupCards(cards, prefs, now) };
}

test("shows a believable number of cards in each list", () => {
  const { data, groups } = openDemo(BEFORE_SEASON);
  expect(data.items.length).toBeGreaterThanOrEqual(22);
  expect(data.items.length).toBeLessThanOrEqual(28);
  expect(groups.doNow.map((card) => card.id)).toEqual([
    "example-studio/pixelgrid#18",
    "example-tools/logpretty#31",
    "example-labs/flashkv#6",
  ]);
  expect(groups.doSoon.map((card) => card.id)).toEqual([
    "example-labs/tinyqueue#44",
    "example-tools/cronkit#27",
    "example-studio/pixelgrid#22",
    "example-labs/tinyqueue#39",
  ]);
  expect(groups.waiting.length).toBeGreaterThan(5);
});

test("includes the example card from the handoff", () => {
  const card = openDemo(BEFORE_SEASON).cards.find(({ id }) => id === "example-labs/flashkv#6")!;
  expect(card.related.map((item) => item.number)).toEqual([4]);
  expect(card.verdict).toMatchObject({ label: "Reply", since: "2026-12-28T09:00:00.000Z" });
  expect(card.verdict.reasons[0].text).toBe('@maya asked: "Can you add a test for empty input?"');
});

test("shows every label, state and special case", () => {
  const { cards, groups } = openDemo(BEFORE_SEASON);
  const labels = new Set([...groups.doNow, ...groups.doSoon].map((card) => card.verdict.label));
  expect(labels).toEqual(new Set(["Reply", "Fix", "Start", "Follow up", "Take a look"]));
  expect(cards.some((card) => card.verdict.isChecking)).toBe(true);
  expect(cards.some((card) => card.verdict.isStale)).toBe(true);
  expect(cards.some((card) => card.verdict.state === "finished")).toBe(true);
});

test("has news of every kind", () => {
  const { data, prefs } = openDemo(BEFORE_SEASON);
  const news = getNews(data.items, prefs.lastVisitAt, BEFORE_SEASON);
  expect(new Set(news.map((item) => item.kind))).toEqual(new Set(["merged", "approved", "closed"]));
});

test("asks for a missing program label during the season", () => {
  const { groups } = openDemo(IN_SEASON);
  const card = groups.doSoon.find(({ id }) => id === "example-tools/cronkit#24");
  expect(card?.verdict.reasons[0].rule).toBe("label-missing");
});

test("merged work covers 8 months, several organizations and one own repo", () => {
  const merged = demoWork(BEFORE_SEASON).items.filter((item) => item.state === "merged");
  const oldest = Math.min(...merged.map((item) => Date.parse(item.mergedAt!)));
  expect(Date.parse(BEFORE_SEASON) - oldest).toBeGreaterThan(240 * 86_400_000);
  expect(new Set(merged.map((item) => item.repo.owner)).size).toBeGreaterThan(3);
  expect(merged.filter((item) => item.repo.isMine)).toHaveLength(1);
});

test("the data is consistent, repeatable and invented", () => {
  const { items } = demoWork(BEFORE_SEASON);
  expect(demoWork(BEFORE_SEASON).items).toEqual(items);
  expect(new Set(items.map((item) => item.id)).size).toBe(items.length);

  for (const item of items) {
    expect(item.repo.owner === ME || item.repo.owner.startsWith("example-")).toBe(true);
    expect(swoc7.projects).not.toContain(item.repo.fullName);
    for (const date of datesIn(item)) {
      expect(Date.parse(date)).toBeLessThanOrEqual(Date.parse(item.updatedAt));
      expect(Date.parse(date)).toBeGreaterThanOrEqual(Date.parse(item.createdAt));
    }
  }
});

function datesIn({ comments, pr, issue, closedAt, mergedAt }: WorkItem): string[] {
  const threadComments = pr?.threads.flatMap((thread) => thread.comments) ?? [];
  return [
    closedAt,
    mergedAt,
    ...[...comments, ...threadComments].map((comment) => comment.createdAt),
    ...(pr?.reviews.map((review) => review.submittedAt) ?? []),
    pr?.lastPushAt,
    pr?.reviewRequestedAt,
    issue?.assignedToMeAt,
  ].filter((date) => typeof date === "string");
}
