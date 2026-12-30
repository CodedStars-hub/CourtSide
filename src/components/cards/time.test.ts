import { describe, expect, it } from "vitest";
import { daysAgo, NOW } from "@/fixtures/builders";
import { elapsed, timeAgo } from "./time";

const MINUTES = 1 / (24 * 60);

describe("elapsed", () => {
  it.each([
    [0.5 * MINUTES, "less than a minute"],
    [1 * MINUTES, "1 min"],
    [59 * MINUTES, "59 min"],
    [60 * MINUTES, "1 hour"],
    [23 / 24, "23 hours"],
    [1, "1 day"],
    [2.9, "2 days"],
    [59, "59 days"],
    [60, "2 months"],
    [729, "24 months"],
    [800, "2 years"],
  ])("%f days is %s", (days, expected) => {
    expect(elapsed(daysAgo(days), NOW)).toBe(expected);
  });

  it("copes with a date in the future or a broken one", () => {
    expect(elapsed(daysAgo(-1), NOW)).toBe("less than a minute");
    expect(elapsed("not a date", NOW)).toBe("less than a minute");
  });
});

describe("timeAgo", () => {
  it("says just now, then counts", () => {
    expect(timeAgo(NOW, NOW)).toBe("just now");
    expect(timeAgo(daysAgo(1 * MINUTES), NOW)).toBe("1 min ago");
    expect(timeAgo(daysAgo(3), NOW)).toBe("3 days ago");
  });
});
