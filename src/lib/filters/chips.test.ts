import { describe, expect, it } from "vitest";
import { makePr } from "@/fixtures/builders";
import type { FilterState } from "@/lib/types";
import { swoc7 } from "@/programs/swoc-7";
import { makeCard } from "./cards.testing";
import { countHiddenDoNow, getChips, isFiltering } from "./chips";
import { emptyFilters } from "./match";

describe("getChips", () => {
  it("has none without filters, and sorting is not a filter", () => {
    expect(getChips({ ...emptyFilters, sort: "updated" }, [swoc7])).toEqual([]);
    expect(isFiltering({ ...emptyFilters, sort: "updated" })).toBe(false);
  });

  it("names every active filter in everyday words", () => {
    const f: FilterState = {
      search: " empty ",
      kind: "pr",
      labels: ["Fix"],
      projects: ["acme/web"],
      programs: ["swoc-7", "none"],
      roles: ["author"],
      progress: ["in-review"],
      waitingOver: 3,
      difficulty: ["Easy"],
      githubLabels: ["bug"],
      deadlineThisWeek: true,
      snoozed: true,
      from: "2027-01-01",
      to: "2027-01-31",
      sort: "urgent",
    };
    const chips = getChips(f, [swoc7]);
    expect(chips.map((chip) => chip.label)).toEqual([
      "Search: empty",
      "PRs",
      "Fix",
      "acme/web",
      "SWoC27",
      "No program",
      "Opened by me",
      "In review",
      "Waiting over 3 days",
      "Easy",
      "Label: bug",
      "Deadline this week",
      "Snoozed",
      "From 2027-01-01",
      "Until 2027-01-31",
    ]);
    expect(new Set(chips.map((chip) => chip.key)).size).toBe(chips.length);
    // Removing any one chip leaves all the others.
    for (const chip of chips) {
      const left = getChips(chip.remove, [swoc7]).map((other) => other.key);
      expect(left).toEqual(chips.map((other) => other.key).filter((key) => key !== chip.key));
    }
  });
});

describe("isFiltering", () => {
  it.each<Partial<FilterState>>([
    { search: "a" },
    { kind: "issue" },
    { labels: ["Fix"] },
    { waitingOver: 14 },
    { snoozed: true },
    { to: "2027-01-01" },
  ])("is true for %j", (change) => {
    expect(isFiltering({ ...emptyFilters, ...change })).toBe(true);
  });

  it("is false for a search with only spaces", () => {
    expect(isFiltering({ ...emptyFilters, search: "  " })).toBe(false);
  });
});

describe("countHiddenDoNow", () => {
  it("counts only Do now cards that are not visible", () => {
    const first = makeCard(makePr({ number: 1 }), { label: "Fix" });
    const second = makeCard(makePr({ number: 2 }), { label: "Reply" });
    const waiting = makeCard(makePr({ number: 3 }));
    expect(countHiddenDoNow([first, second, waiting], [first])).toBe(1);
    expect(countHiddenDoNow([first, second, waiting], [first, second])).toBe(0);
  });
});
