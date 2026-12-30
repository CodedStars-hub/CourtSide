import { expect, test } from "vitest";
import { daysAgo, makeIssue, makePr, ME, NOW, person, review } from "@/fixtures/builders";
import { getNews } from "./news";

const merged = (days: number, extra: Parameters<typeof makePr>[0] = {}) =>
  makePr({ state: "merged", mergedAt: daysAgo(days), closedAt: daysAgo(days), ...extra });
const closed = (closedBy: string | null, extra: Parameters<typeof makePr>[0] = {}) =>
  makePr({ number: 2, state: "closed", closedAt: daysAgo(1), closedBy, ...extra });

test("lists merges, approvals and closures, newest first", () => {
  const approval = review("approved", daysAgo(0.5), { author: person("sam") });
  const news = getNews(
    [merged(2), closed("maya"), makePr({ number: 3 }, { reviews: [approval] })],
    daysAgo(3),
    NOW,
  );
  expect(news.map((item) => item.kind)).toEqual(["approved", "closed", "merged"]);
  expect(news[0]).toMatchObject({
    itemId: "example/app#3",
    text: '@sam approved "Handle empty input".',
    url: approval.url,
  });
});

test("shows only what happened after the last visit", () => {
  expect(getNews([merged(2)], daysAgo(1), NOW)).toEqual([]);
  expect(getNews([merged(2)], daysAgo(2), NOW)).toEqual([]);
  expect(getNews([merged(2)], daysAgo(2.1), NOW)).toHaveLength(1);
});

test("uses the past 7 days on the first visit", () => {
  expect(getNews([merged(6.9)], null, NOW)).toHaveLength(1);
  expect(getNews([merged(7.1)], null, NOW)).toEqual([]);
});

test("closing something myself is not news", () => {
  expect(getNews([closed(ME)], null, NOW)).toEqual([]);
  expect(getNews([merged(1, { repo: `${ME}/app` })], null, NOW)).toEqual([]);
  const issue = makeIssue({ state: "closed", closedAt: daysAgo(1), closedBy: ME });
  expect(getNews([issue], null, NOW)).toEqual([]);
});

test("does not guess when we do not know who closed it", () => {
  expect(getNews([closed(null)], null, NOW)).toEqual([]);
});

test("items I only commented on are not news", () => {
  const theirs = { author: person("sam"), myRoles: ["commenter" as const] };
  expect(getNews([merged(1, theirs), closed("maya", theirs)], null, NOW)).toEqual([]);
});
