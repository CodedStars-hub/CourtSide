import { describe, expect, it } from "vitest";
import {
  comment,
  daysAgo,
  makeIssue,
  makePr,
  ME,
  NOW,
  person,
  review,
  thread,
} from "@/fixtures/builders";
import type { Card, FilterState } from "@/lib/types";
import { ctx, makeCard, makeReason } from "./cards.testing";
import { applyFilters, emptyFilters } from "./match";

const REGULAR = "ChurchCRM/CRM";

/** Ids of the cards left after filtering. */
function filter(cards: Card[], change: Partial<FilterState>, context = ctx): string[] {
  return applyFilters(cards, { ...emptyFilters, ...change }, context).map((card) => card.id);
}

const passes = (card: Card, change: Partial<FilterState>, context = ctx) =>
  filter([card], change, context).length === 1;

describe("applyFilters", () => {
  it("keeps every card, in order, when nothing is chosen", () => {
    const cards = [3, 1, 2].map((number) => makeCard(makePr({ number })));
    expect(filter(cards, {})).toEqual(["example/app#3", "example/app#1", "example/app#2"]);
  });

  it("uses OR inside a group and AND between groups", () => {
    const cards = [
      makeCard(makePr({ number: 1 }), { label: "Reply" }),
      makeCard(makePr({ number: 2 }), { label: "Fix" }),
      makeCard(makeIssue({ number: 3 }), { label: "Fix" }),
      makeCard(makeIssue({ number: 4 }), { label: "Start" }),
    ];
    expect(filter(cards, { labels: ["Reply", "Fix"] })).toHaveLength(3);
    expect(filter(cards, { labels: ["Reply", "Fix"], kind: "issue" })).toEqual(["example/app#3"]);
  });

  it("matches a card by its related items too", () => {
    const issue = makeIssue({ repo: "acme/core", number: 9, title: "Crash on start" });
    const card = makeCard(makePr(), { related: [issue] });
    expect(passes(card, { kind: "issue" })).toBe(true);
    expect(passes(card, { projects: ["acme"] })).toBe(true);
    expect(passes(card, { roles: ["assignee"] })).toBe(true);
    expect(passes(card, { search: "#9" })).toBe(true);
  });

  it("matches any label on the card's checklist", () => {
    const reasons = [makeReason("Reply"), makeReason("Fix")];
    const card = makeCard(makePr(), { label: "Reply", verdict: { reasons } });
    expect(passes(card, { labels: ["Fix"] })).toBe(true);
    expect(passes(card, { labels: ["Start"] })).toBe(false);
  });

  it("matches an organization or one repo, ignoring case", () => {
    const card = makeCard(makePr({ repo: "Acme/Web" }));
    expect(passes(card, { projects: ["acme"] })).toBe(true);
    expect(passes(card, { projects: ["acme/web"] })).toBe(true);
    expect(passes(card, { projects: ["acme/we"] })).toBe(false);
    expect(passes(card, { projects: ["acm"] })).toBe(false);
  });

  it("matches programs, no program, and manual choices", () => {
    const inside = makeCard(makeIssue({ repo: REGULAR }));
    const outside = makeCard(makePr());
    expect(filter([inside, outside], { programs: ["swoc-7"] })).toEqual([inside.id]);
    expect(filter([inside, outside], { programs: ["none"] })).toEqual([outside.id]);
    expect(filter([inside, outside], { programs: ["none", "swoc-7"] })).toHaveLength(2);
    const manual = { ...ctx, programOverrides: { "swoc-7": { [inside.id]: "exclude" as const } } };
    expect(passes(inside, { programs: ["none"] }, manual)).toBe(true);
  });

  it("uses more than, not exactly, for waiting time", () => {
    const waiting = (days: number) => makeCard(makePr(), { verdict: { since: daysAgo(days) } });
    expect(passes(waiting(7), { waitingOver: 7 })).toBe(false);
    expect(passes(waiting(7.01), { waitingOver: 7 })).toBe(true);
    const finished = makeCard(makePr({ state: "merged" }), {
      verdict: { since: daysAgo(30), state: "finished", lane: "none" },
    });
    expect(passes(finished, { waitingOver: 7 })).toBe(false);
  });

  it("matches difficulty and GitHub labels", () => {
    const card = makeCard(makePr({ labels: ["Level-2", "Bug"] }));
    expect(passes(card, { difficulty: ["Medium"] })).toBe(true);
    expect(passes(card, { difficulty: ["Easy"] })).toBe(false);
    expect(passes(card, { githubLabels: ["bug"] })).toBe(true);
    expect(passes(card, { githubLabels: ["docs"] })).toBe(false);
  });

  it("finds unfinished program work in the last 7 days of the season", () => {
    const card = makeCard(makePr({ repo: REGULAR }));
    const at = (now: string) => ({ ...ctx, now });
    const deadline = { deadlineThisWeek: true };
    expect(passes(card, deadline, at("2027-03-22T12:00:00Z"))).toBe(false);
    expect(passes(card, deadline, at("2027-03-23T12:00:00Z"))).toBe(true);
    expect(passes(card, deadline, at("2027-03-30T18:29:59Z"))).toBe(true);
    expect(passes(card, deadline, at("2027-03-30T18:30:00Z"))).toBe(false);
    expect(passes(makeCard(makePr()), deadline, at("2027-03-25T12:00:00Z"))).toBe(false);
  });

  it("shows only snoozed cards when asked, and removes nothing otherwise", () => {
    const cards = [1, 2].map((number) => makeCard(makePr({ number })));
    const context = { ...ctx, snoozedIds: [cards[0].id] };
    expect(filter(cards, { snoozed: true }, context)).toEqual([cards[0].id]);
    expect(filter(cards, { snoozed: false }, context)).toHaveLength(2);
  });

  it("includes both ends of the date range", () => {
    const card = makeCard(makePr({ state: "merged", mergedAt: "2027-01-10T23:59:59Z" }));
    expect(passes(card, { from: "2027-01-10", to: "2027-01-10" })).toBe(true);
    expect(passes(card, { from: "2027-01-11" })).toBe(false);
    expect(passes(card, { to: "2027-01-09" })).toBe(false);
    const closed = makeCard(makeIssue({ state: "closed", closedAt: NOW }));
    expect(passes(closed, { from: "2027-01-20" })).toBe(true);
    expect(passes(makeCard(makePr()), { from: "2020-01-01" })).toBe(false);
  });

  it("reads dates in the visitor's time zone", () => {
    // 01:30 on 1 January in India is still 31 December in UTC.
    const cards = [makeCard(makePr({ state: "merged", mergedAt: "2026-12-31T20:00:00Z" }))];
    const india = { ...ctx, timeZone: "Asia/Kolkata" };
    expect(filter(cards, { from: "2027-01-01" }, india)).toHaveLength(1);
    expect(filter(cards, { from: "2027-01-01" }, ctx)).toHaveLength(0);
  });
});

describe("progress", () => {
  it.each([
    ["draft", makePr({}, { isDraft: true, reviewDecision: "approved" })],
    ["in-review", makePr()],
    ["changes-requested", makePr({}, { reviewDecision: "changes-requested" })],
    ["approved", makePr({}, { reviewDecision: "approved" })],
    ["assigned", makeIssue()],
    ["not-assigned", makeIssue({ assignees: [] })],
    ["merged", makePr({ state: "merged" })],
    ["closed", makeIssue({ state: "closed" })],
  ] as const)("recognizes %s", (step, item) => {
    expect(passes(makeCard(item), { progress: [step] })).toBe(true);
  });

  it("treats an issue as both assigned and linked, unless the PR was closed", () => {
    const linkedPullRequest = (state: "open" | "closed") => ({
      id: "example/app#2",
      number: 2,
      title: "Fix it",
      url: "https://github.com/example/app/pull/2",
      state,
      author: person(ME),
      createdAt: NOW,
      labels: [],
    });
    const open = makeCard(makeIssue({}, { linkedPullRequests: [linkedPullRequest("open")] }));
    expect(passes(open, { progress: ["pr-linked"] })).toBe(true);
    expect(passes(open, { progress: ["assigned"] })).toBe(true);
    const closed = makeCard(makeIssue({}, { linkedPullRequests: [linkedPullRequest("closed")] }));
    expect(passes(closed, { progress: ["pr-linked"] })).toBe(false);
  });

  it("uses maintainers' latest reviews when the repo does not require them", () => {
    const pr = (...reviews: ReturnType<typeof review>[]) =>
      makeCard(makePr({}, { reviewDecision: null, reviews }));
    const asked = review("changes-requested", daysAgo(3));
    const approved = review("approved", daysAgo(2));
    const commented = review("commented", daysAgo(1));
    expect(passes(pr(asked), { progress: ["changes-requested"] })).toBe(true);
    expect(passes(pr(asked, approved, commented), { progress: ["approved"] })).toBe(true);
    expect(passes(pr(commented), { progress: ["in-review"] })).toBe(true);
    const outsider = review("approved", daysAgo(1), { isMaintainer: false });
    expect(passes(pr(outsider), { progress: ["in-review"] })).toBe(true);
  });
});

describe("search", () => {
  const card = makeCard(
    makePr(
      {
        repo: "acme/web",
        number: 12,
        title: "Handle Empty input",
        assignees: [person("asha")],
        comments: [comment("chen", "secret words", daysAgo(1))],
      },
      {
        reviews: [review("commented", daysAgo(1), { author: person("rory") })],
        threads: [thread([comment("tomas", "hi", daysAgo(1))])],
        requestedReviewers: ["priya"],
      },
    ),
    { related: [makeIssue({ repo: "acme/web", number: 7, title: "Crash" })] },
  );

  it.each([
    "empty",
    "INPUT handle",
    "acme/web",
    "12",
    "#12",
    "web#12",
    "crash empty",
    "#7 #12",
    "asha",
    "@chen",
    "rory",
    "tomas",
    "priya",
    ME,
    "  ",
    "#",
    "@",
  ])("finds the card with %j", (search) => {
    expect(passes(card, { search })).toBe(true);
  });

  it.each(["#1", "1", "#123", "other#12", "empty banana", "secret", "("])(
    "does not find it with %j",
    (search) => {
      expect(passes(card, { search })).toBe(false);
    },
  );
});
