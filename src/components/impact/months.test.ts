import { describe, expect, it } from "vitest";
import { lastTwelveMonths, monthName, monthsOfYear, yearsWithMerges } from "./months";

const byMonth = [
  { month: "2025-12", count: 2 },
  { month: "2026-01", count: 0 },
  { month: "2026-02", count: 3 },
];

describe("months for the chart", () => {
  it("shows the 12 months up to now, across a new year", () => {
    const months = lastTwelveMonths(byMonth, "2026-03-31T23:00:00Z");
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ month: "2025-04", count: 0 });
    expect(months[8]).toEqual({ month: "2025-12", count: 2 });
    expect(months[11]).toEqual({ month: "2026-03", count: 0 });
  });

  it("shows one whole year", () => {
    const months = monthsOfYear(byMonth, "2026");
    expect(months.map(({ count }) => count)).toEqual([0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(months[11].month).toBe("2026-12");
  });

  it("lists years that have a merge, newest first", () => {
    expect(yearsWithMerges(byMonth)).toEqual(["2026", "2025"]);
    expect(yearsWithMerges([{ month: "2024-05", count: 0 }])).toEqual([]);
  });

  it("names a month", () => {
    expect(monthName("2026-03", "short")).toBe("Mar");
    expect(monthName("2026-03", "long")).toBe("March 2026");
  });
});
