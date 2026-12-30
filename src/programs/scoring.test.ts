import { describe, expect, it } from "vitest";
import { linkTo, makeIssue, makePr, NOW } from "@/fixtures/builders";
import type { WorkItem } from "@/lib/types";
import { findLevels, getProgramEntry, getSeasonPhase, isInProgram } from "./scoring";
import { swoc7 } from "./swoc-7";

const REGULAR = "ChurchCRM/CRM";
const INDUSTRY = "quoppagames/escape.quoppa.xyz";

function merged(labels: string[], input: Partial<{ repo: string; mergedAt: string }> = {}) {
  return makePr({ repo: REGULAR, state: "merged", mergedAt: NOW, labels, ...input });
}

function entryFor(item: WorkItem, now = NOW) {
  const entry = getProgramEntry(swoc7, item, {}, now);
  if (!entry) throw new Error("Expected an entry");
  return entry;
}

describe("getProgramEntry membership", () => {
  it("ignores upper and lower case in repo names", () => {
    expect(getProgramEntry(swoc7, makePr({ repo: "churchcrm/crm" }), {}, NOW)).not.toBeNull();
  });

  it("skips other repos, issues, and PRs I did not write", () => {
    expect(getProgramEntry(swoc7, makePr(), {}, NOW)).toBeNull();
    expect(getProgramEntry(swoc7, makeIssue({ repo: REGULAR }), {}, NOW)).toBeNull();
    const commented = makePr({ repo: REGULAR, myRoles: ["commenter"] });
    expect(getProgramEntry(swoc7, commented, {}, NOW)).toBeNull();
  });

  it("lets a manual choice win both ways", () => {
    const inside = makePr({ repo: REGULAR });
    const outside = makePr();
    const overrides = {
      "swoc-7": { [inside.id]: "exclude", [outside.id]: "include" },
    } as const;
    expect(getProgramEntry(swoc7, inside, overrides, NOW)).toBeNull();
    expect(getProgramEntry(swoc7, outside, overrides, NOW)?.isManual).toBe(true);
    // Another program's choices have no effect.
    expect(getProgramEntry(swoc7, inside, { other: overrides["swoc-7"] }, NOW)).not.toBeNull();
  });

  it("knows that issues belong to a program too", () => {
    expect(isInProgram(swoc7, makeIssue({ repo: REGULAR }), {})).toBe(true);
  });
});

describe("getProgramEntry points", () => {
  it.each([
    ["Easy", 20],
    ["Medium", 30],
    ["HARD", 40],
    ["level-1", 20],
    ["level 2", 30],
    ["Level3", 40],
    ["Beginner", -50],
    ["Intermediate", -150],
    ["Advanced", -200],
  ])("gives %s %i points on a regular project", (label, points) => {
    expect(entryFor(merged(["SWoC27", label])).points).toBe(points);
  });

  it.each([
    ["Easy", 20],
    ["Medium", 30],
    ["Hard", 40],
    ["Beginner", 50],
    ["Intermediate", 150],
    ["Advanced", 200],
  ])("gives %s %i points on an industry project", (label, points) => {
    const entry = entryFor(merged(["SWoC27", label], { repo: INDUSTRY }));
    expect(entry).toMatchObject({ points, possiblePoints: points, warnings: [] });
  });

  it("does not take ordinary labels for levels", () => {
    expect(
      findLevels(swoc7, ["beginner-friendly", "level 10", "harder", "good first issue"]),
    ).toEqual([]);
  });

  it("gives 0 points without the program label, and says what it could earn", () => {
    const entry = entryFor(merged(["Medium"]));
    expect(entry).toMatchObject({
      status: "counts",
      level: "Medium",
      points: 0,
      possiblePoints: 30,
    });
    expect(entry.warnings).toEqual([
      "Ask a maintainer to add the SWoC27 label. Without it, this PR earns 0 points. Once labelled, it could earn 30.",
    ]);
  });

  it("gives 0 points without a level label", () => {
    const entry = entryFor(merged(["SWoC27"]));
    expect(entry).toMatchObject({ level: null, points: 0, possiblePoints: null });
    expect(entry.warnings).toEqual([
      "Ask a maintainer to add a level label. Without it, this PR earns 0 points.",
    ]);
  });

  it("uses the linked issue's level for possible points only", () => {
    const issue = linkTo(makeIssue({ repo: REGULAR, number: 5, labels: ["hard"] }));
    const pr = makePr({ repo: REGULAR, state: "merged", mergedAt: NOW }, { closesIssues: [issue] });
    const entry = entryFor(pr);
    expect(entry).toMatchObject({ level: null, points: 0, possiblePoints: 40 });
    expect(entry.warnings).toEqual([
      "Ask a maintainer to add the SWoC27 label and the Hard label. Without both, this PR earns 0 points. Once labelled, it could earn 40.",
    ]);
  });

  it("warns when the linked issue's level would lose points", () => {
    const issue = linkTo(makeIssue({ repo: REGULAR, number: 5, labels: ["Advanced"] }));
    const entry = entryFor(
      makePr({ repo: REGULAR, labels: ["SWoC27"] }, { closesIssues: [issue] }),
    );
    expect(entry.possiblePoints).toBeNull();
    expect(entry.warnings.join(" ")).toContain("would take away 200 points");
  });

  it("counts the lowest of two levels and warns", () => {
    const entry = entryFor(merged(["SWoC27", "Hard", "Easy"]));
    expect(entry).toMatchObject({ level: "Easy", points: 20, possiblePoints: 20 });
    expect(entry.warnings).toEqual([
      "This PR has more than one level label (Easy and Hard). Only the lowest counts.",
    ]);
  });

  it("treats two labels for the same level as one", () => {
    expect(entryFor(merged(["SWoC27", "Easy", "level-1"])).warnings).toEqual([]);
  });

  it("warns about labels that lose points, even next to a good one", () => {
    const entry = entryFor(merged(["SWoC27", "Medium", "Beginner"]));
    expect(entry).toMatchObject({ level: "Beginner", points: -50, possiblePoints: 30 });
    expect(entry.warnings).toEqual([
      "The Beginner label takes away 50 points on this project. Ask a maintainer to remove it.",
      "This PR has more than one level label (Beginner and Medium). Only the lowest counts.",
    ]);
  });

  it("gives nothing for PRs on my own project", () => {
    const pr = merged(["SWoC27", "Hard"]);
    const entry = entryFor({ ...pr, repo: { ...pr.repo, isMine: true } });
    expect(entry).toMatchObject({ status: "counts", points: 0, possiblePoints: 0 });
    expect(entry.warnings).toEqual(["PRs on your own project earn nothing."]);
  });

  it("needs no labels when a program does not use them", () => {
    const plain = { ...swoc7, labelRequired: false, levels: [] };
    const entry = getProgramEntry(plain, merged([]), {}, NOW);
    expect(entry).toMatchObject({ status: "counts", points: 0, warnings: [] });
  });
});

describe("getProgramEntry status", () => {
  it("gives open PRs no points yet", () => {
    const entry = entryFor(makePr({ repo: REGULAR, labels: ["SWoC27", "Easy"] }));
    expect(entry).toMatchObject({ status: "open", points: 0, possiblePoints: 20, warnings: [] });
  });

  it("warns that a merge before the season does not count", () => {
    const pr = makePr({ repo: REGULAR, labels: ["SWoC27", "Easy"] });
    const entry = entryFor(pr, "2026-12-30T12:00:00Z");
    expect(entry.status).toBe("open");
    expect(entry.warnings).toEqual([
      "The season starts on 1 Jan 2027. A merge before then does not count.",
    ]);
  });

  it("gives PRs still open after the season nothing", () => {
    const entry = entryFor(makePr({ repo: REGULAR }), "2027-04-02T12:00:00Z");
    expect(entry).toMatchObject({ status: "outside-season", points: 0, possiblePoints: 0 });
    expect(entry.warnings).toEqual(["Only merges from 1 Jan 2027 to 30 Mar 2027 count."]);
  });

  it("gives closed PRs nothing", () => {
    const entry = entryFor(makePr({ repo: REGULAR, state: "closed", closedAt: NOW }));
    expect(entry).toMatchObject({ status: "closed", points: 0, possiblePoints: 0, warnings: [] });
  });

  // India is 5 hours 30 minutes ahead of UTC, so its midnight is 18:30 UTC the day before.
  it.each([
    ["2026-12-31T18:29:59Z", "outside-season", 0],
    ["2026-12-31T18:30:00Z", "counts", 20],
    ["2027-03-30T18:29:59Z", "counts", 20],
    ["2027-03-30T18:30:00Z", "outside-season", 0],
  ])("a merge at %s is %s", (mergedAt, status, points) => {
    const entry = entryFor(merged(["SWoC27", "Easy"], { mergedAt }));
    expect(entry).toMatchObject({ status, points });
  });
});

describe("getSeasonPhase", () => {
  it.each([
    ["2026-12-30T12:00:00Z", "upcoming", 2],
    ["2026-12-31T18:29:59Z", "upcoming", 1],
    ["2026-12-31T18:30:00Z", "running", 88],
    ["2027-03-23T12:00:00Z", "running", 7],
    ["2027-03-30T18:29:59Z", "running", 0],
    ["2027-03-30T18:30:00Z", "ended", 0],
  ])("at %s it is %s with %i days left", (now, phase, daysLeft) => {
    expect(getSeasonPhase(swoc7, now)).toEqual({ phase, daysLeft });
  });
});
