import { describe, expect, it } from "vitest";
import { makeIssue, makePr } from "@/fixtures/builders";
import { ctx, makeCard } from "./cards.testing";
import { emptyFilters } from "./match";
import { getOptions } from "./options";

const cards = [
  makeCard(makePr({ repo: "acme/web", number: 1, labels: ["Bug"] }), { label: "Fix" }),
  makeCard(makePr({ repo: "acme/api", number: 2, labels: ["bug", "Easy"] }), { label: "Reply" }),
  makeCard(makeIssue({ repo: "ChurchCRM/CRM", number: 3 }), { label: "Fix" }),
];

function counts(options: { value: unknown; count: number }[]) {
  return Object.fromEntries(options.map((option) => [String(option.value), option.count]));
}

describe("getOptions", () => {
  it("counts every choice and keeps the ones with none", () => {
    const options = getOptions(cards, emptyFilters, ctx);
    expect(counts(options.kind)).toEqual({ all: 3, pr: 2, issue: 1 });
    expect(counts(options.labels)).toEqual({
      Reply: 1,
      Fix: 2,
      Start: 0,
      "Follow up": 0,
      "Take a look": 0,
    });
    expect(counts(options.programs)).toEqual({ "swoc-7": 1, none: 2 });
    expect(counts(options.waitingOver)).toEqual({ 3: 0, 7: 0, 14: 0 });
    expect(counts(options.difficulty)).toMatchObject({ Easy: 1, Hard: 0 });
    expect(counts(options.snoozed)).toEqual({ true: 0 });
    expect(options.roles[0]).toEqual({ value: "author", label: "Opened by me", count: 2 });
  });

  it("lists only my organizations and repos, repos under their organization", () => {
    expect(getOptions(cards, emptyFilters, ctx).projects).toEqual([
      { value: "acme", label: "acme", count: 2 },
      { value: "acme/api", label: "acme/api", count: 1 },
      { value: "acme/web", label: "acme/web", count: 1 },
      { value: "ChurchCRM", label: "ChurchCRM", count: 1 },
      { value: "ChurchCRM/CRM", label: "ChurchCRM/CRM", count: 1 },
    ]);
  });

  it("applies the other groups to a count, but not its own group", () => {
    const options = getOptions(cards, { ...emptyFilters, labels: ["Fix"] }, ctx);
    expect(counts(options.labels)).toMatchObject({ Reply: 1, Fix: 2 });
    expect(counts(options.kind)).toEqual({ all: 2, pr: 1, issue: 1 });
    // Still listed, now with nothing behind it.
    expect(counts(options.projects)).toMatchObject({ "acme/api": 0, "acme/web": 1 });
  });

  it("joins GitHub labels that differ only in case", () => {
    const { githubLabels } = getOptions(cards, emptyFilters, ctx);
    expect(githubLabels).toContainEqual({ value: "Bug", label: "Bug", count: 2 });
    expect(githubLabels).toHaveLength(2);
  });

  it("offers no program or difficulty choices when no program is joined", () => {
    const options = getOptions(cards, emptyFilters, { ...ctx, programs: [] });
    expect(options.programs).toEqual([]);
    expect(options.difficulty).toEqual([]);
  });
});
