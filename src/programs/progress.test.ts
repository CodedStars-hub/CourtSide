import { describe, expect, it } from "vitest";
import { makeIssue, makePr, NOW } from "@/fixtures/builders";
import { getProgress } from "./progress";
import { swoc7 } from "./swoc-7";

const REGULAR = "ChurchCRM/CRM";

function mergedAt(time: string, number: number, labels = ["SWoC27", "Easy"]) {
  return makePr({ repo: REGULAR, number, state: "merged", mergedAt: time, labels });
}

describe("getProgress", () => {
  it("includes the first and last second of the season and nothing outside it", () => {
    const items = [
      mergedAt("2026-12-31T18:29:59Z", 1), // 31 Dec 23:59:59 in India
      mergedAt("2026-12-31T18:30:00Z", 2), // 1 Jan 00:00:00
      mergedAt("2027-03-30T18:29:59Z", 3), // 30 Mar 23:59:59
      mergedAt("2027-03-30T18:30:00Z", 4), // 31 Mar 00:00:00
    ];
    const progress = getProgress(swoc7, items, {}, "2027-04-05T00:00:00Z");
    expect(progress).toMatchObject({ mergedCount: 2, points: 40, certificateRemaining: 0 });
    expect(progress.entries.map((entry) => entry.status)).toEqual([
      "outside-season",
      "counts",
      "counts",
      "outside-season",
    ]);
  });

  it("counts unlabelled merges but gives them no points", () => {
    const progress = getProgress(swoc7, [mergedAt(NOW, 1, [])], {}, NOW);
    expect(progress).toMatchObject({ mergedCount: 1, points: 0, certificateRemaining: 1 });
  });

  it("adds up points, including lost ones", () => {
    const items = [mergedAt(NOW, 1, ["swoc", "Hard"]), mergedAt(NOW, 2, ["swoc", "Beginner"])];
    expect(getProgress(swoc7, items, {}, NOW).points).toBe(-10);
  });

  it("leaves my own projects out of the count", () => {
    const pr = mergedAt(NOW, 1);
    const mine = { ...pr, repo: { ...pr.repo, isMine: true } };
    const progress = getProgress(swoc7, [mine], {}, NOW);
    expect(progress).toMatchObject({ mergedCount: 0, points: 0, certificateRemaining: 2 });
    expect(progress.entries).toHaveLength(1);
  });

  it("never asks for fewer than zero more merges, and allows no certificate", () => {
    const items = [1, 2, 3].map((number) => mergedAt(NOW, number));
    expect(getProgress(swoc7, items, {}, NOW).certificateRemaining).toBe(0);
    const noCertificate = { ...swoc7, certificateTarget: null };
    expect(getProgress(noCertificate, items, {}, NOW).certificateRemaining).toBeNull();
  });

  it("works with nothing in the program", () => {
    expect(getProgress(swoc7, [makePr(), makeIssue({ repo: REGULAR })], {}, NOW)).toEqual({
      program: swoc7,
      entries: [],
      mergedCount: 0,
      points: 0,
      certificateRemaining: 2,
      phase: "running",
      daysLeft: 69,
    });
  });
});
