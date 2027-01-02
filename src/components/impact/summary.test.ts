import { describe, expect, it } from "vitest";
import { makePr, ME } from "@/fixtures/builders";
import { getImpact } from "@/lib/impact";
import { impactSummary } from "./summary";

function summaryOf(...merges: [repo: string, mergedAt: string][]) {
  const items = merges.map(([repo, mergedAt], index) =>
    makePr({ repo, number: index + 1, state: "merged", mergedAt }),
  );
  return impactSummary(getImpact(items), ME).split("\n");
}

describe("impactSummary", () => {
  it("gives the total, the months, the projects and a link to check them", () => {
    const [first, second, third] = summaryOf(
      ["acme/app", "2026-10-05T00:00:00Z"],
      ["acme/app", "2027-01-05T00:00:00Z"],
      ["beta/web", "2026-12-05T00:00:00Z"],
    );
    expect(first).toBe(
      "Open source: 3 pull requests merged in 2 projects, October 2026 to January 2027.",
    );
    expect(second).toBe("Projects: acme/app (2), beta/web (1).");
    const link = new URL(third.replace("See them on GitHub: ", ""));
    expect(link.searchParams.get("q")).toBe(`is:pr is:merged author:${ME} -user:${ME}`);
  });

  it("uses the singular and one month", () => {
    const [first] = summaryOf(["acme/app", "2027-01-05T00:00:00Z"]);
    expect(first).toBe("Open source: 1 pull request merged in 1 project, January 2027.");
  });

  it("names five projects and counts the rest", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g"];
    const merges = names.map((name): [string, string] => [`acme/${name}`, "2027-01-05T00:00:00Z"]);
    const [, projects] = summaryOf(...merges);
    expect(projects).toBe(
      "Projects: acme/a (1), acme/b (1), acme/c (1), acme/d (1), acme/e (1), 2 more.",
    );
  });

  it("tells GitHub to leave out the personal projects", () => {
    const impact = getImpact([makePr({ state: "merged", mergedAt: "2027-01-05T00:00:00Z" })]);
    const text = impactSummary(impact, ME, [`${ME}/notes`, "sam/hackathon"]);
    const link = new URL(text.split("See them on GitHub: ")[1]);
    expect(link.searchParams.get("q")).toBe(
      `is:pr is:merged author:${ME} -user:${ME} -repo:sam/hackathon`,
    );
  });
});
