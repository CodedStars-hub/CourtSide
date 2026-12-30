import { describe, expect, it } from "vitest";
import { makeIssue, makePr, ME } from "@/fixtures/builders";
import { getImpact, type ProjectCount } from "./index";

let number = 1;
function merged(repo: string, mergedAt = "2027-01-10T00:00:00Z") {
  return makePr({ repo, number: number++, state: "merged", mergedAt });
}

const names = (projects: ProjectCount[]) =>
  projects.map(({ repo, count }) => [repo.fullName, count]);

describe("getImpact", () => {
  it("returns zeros for no items", () => {
    expect(getImpact([])).toEqual({
      total: 0,
      projects: [],
      byMonth: [],
      own: { total: 0, projects: [] },
    });
  });

  it("counts only merged PRs that I wrote", () => {
    const impact = getImpact([
      merged("acme/app"),
      makePr({ repo: "acme/app" }),
      makePr({ repo: "acme/app", state: "closed" }),
      makeIssue({ repo: "acme/app", state: "closed", myRoles: ["author"] }),
      { ...merged("acme/app"), myRoles: ["commenter"] },
    ]);
    expect(impact.total).toBe(1);
  });

  it("groups by project, biggest first, then by name", () => {
    const impact = getImpact(
      ["zeta/one", "beta/b", "acme/web", "acme/app", "acme/web"].map((repo) => merged(repo)),
    );
    expect(names(impact.projects)).toEqual([
      ["acme/web", 2],
      ["acme/app", 1],
      ["beta/b", 1],
      ["zeta/one", 1],
    ]);
  });

  it("keeps my own repos out of every other number", () => {
    const impact = getImpact([
      merged(`${ME}/notes`, "2026-01-05T00:00:00Z"),
      merged("acme/app", "2027-01-05T00:00:00Z"),
    ]);
    expect(impact.total).toBe(1);
    expect(names(impact.projects)).toEqual([["acme/app", 1]]);
    expect(impact.byMonth).toEqual([{ month: "2027-01", count: 1 }]);
    expect(impact.own.total).toBe(1);
    expect(names(impact.own.projects)).toEqual([[`${ME}/notes`, 1]]);
  });

  it("fills empty months across a year end, using UTC", () => {
    const impact = getImpact([
      merged("acme/app", "2027-02-01T00:00:00Z"),
      merged("acme/app", "2026-11-30T23:59:59Z"),
    ]);
    expect(impact.byMonth).toEqual([
      { month: "2026-11", count: 1 },
      { month: "2026-12", count: 0 },
      { month: "2027-01", count: 0 },
      { month: "2027-02", count: 1 },
    ]);
  });
});
