import { describe, expect, it } from "vitest";
import { makeIssue, makePr, ME } from "@/fixtures/builders";
import { getImpact } from "./index";

let number = 1;
function merged(repo: string, mergedAt = "2027-01-10T00:00:00Z") {
  return makePr({ repo, number: number++, state: "merged", mergedAt });
}

describe("getImpact", () => {
  it("returns zeros for no items", () => {
    expect(getImpact([])).toEqual({
      total: 0,
      organizations: 0,
      byOrg: [],
      byMonth: [],
      ownRepos: { total: 0, repos: [] },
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

  it("groups by organization and repo, biggest first, then by name", () => {
    const impact = getImpact(
      ["zeta/one", "beta/b", "acme/web", "acme/app", "acme/web"].map((repo) => merged(repo)),
    );
    expect(impact.organizations).toBe(3);
    expect(impact.byOrg).toEqual([
      {
        owner: "acme",
        count: 3,
        repos: [
          { fullName: "acme/web", count: 2 },
          { fullName: "acme/app", count: 1 },
        ],
      },
      { owner: "beta", count: 1, repos: [{ fullName: "beta/b", count: 1 }] },
      { owner: "zeta", count: 1, repos: [{ fullName: "zeta/one", count: 1 }] },
    ]);
  });

  it("keeps my own repos out of every other number", () => {
    const impact = getImpact([
      merged(`${ME}/notes`, "2026-01-05T00:00:00Z"),
      merged("acme/app", "2027-01-05T00:00:00Z"),
    ]);
    expect(impact.total).toBe(1);
    expect(impact.byOrg.map((org) => org.owner)).toEqual(["acme"]);
    expect(impact.byMonth).toEqual([{ month: "2027-01", count: 1 }]);
    expect(impact.ownRepos).toEqual({
      total: 1,
      repos: [{ fullName: `${ME}/notes`, count: 1 }],
    });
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
