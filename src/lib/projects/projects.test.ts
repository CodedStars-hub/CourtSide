import { describe, expect, it } from "vitest";
import { colorNames } from "@/config/project-colors";
import { daysAgo, makePr, ME } from "@/fixtures/builders";
import type { WorkItem } from "@/lib/types";
import { assignColors, usualColor } from "./colors";
import { isInScope, kindFinder } from "./kinds";

const inRepo = (repo: string, extra: Partial<WorkItem> = {}): WorkItem => ({
  ...makePr({ repo }),
  ...extra,
});
/** A repo that belongs to one person. */
const onesOwn = (repo: string, isInsider: boolean): WorkItem => {
  const item = inRepo(repo, { isInsider });
  return { ...item, repo: { ...item.repo, isOrg: false } };
};

describe("project kinds", () => {
  const kindOf = (item: WorkItem, choices = {}) => kindFinder([item], choices)(item.repo);

  it("my own repo is personal", () => {
    expect(kindOf(inRepo(`${ME}/notes`))).toBe("personal");
  });

  it("someone's repo is personal only when I am a collaborator there", () => {
    expect(kindOf(onesOwn("sam/hackathon", true))).toBe("personal");
    expect(kindOf(onesOwn("sam/library", false))).toBe("open-source");
  });

  it("an organization's repo is open source, also for its members", () => {
    expect(kindOf(inRepo("acme/app", { isInsider: true }))).toBe("open-source");
  });

  it("one item is enough to know the whole project", () => {
    const issue = onesOwn("sam/hackathon", false);
    const find = kindFinder([issue, onesOwn("sam/hackathon", true)], {});
    expect(find(issue.repo)).toBe("personal");
  });

  it("the user's choice wins, whatever the letter case", () => {
    expect(kindOf(inRepo("Acme/App"), { "acme/app": { kind: "personal" } })).toBe("personal");
  });

  it("a scope shows its own kind, or all", () => {
    expect(isInScope("personal", "open-source")).toBe(false);
    expect(isInScope("personal", "personal")).toBe(true);
    expect(isInScope("personal", "all")).toBe(true);
  });
});

describe("project colors", () => {
  const names = Array.from({ length: colorNames.length }, (_, index) => `acme/project-${index}`);
  const items = names.map((repo, index) => inRepo(repo, { createdAt: daysAgo(100 - index) }));

  it("gives different projects different colors while there are enough", () => {
    expect(new Set(assignColors(items, {}).values()).size).toBe(colorNames.length);
  });

  it("a new project does not change the others", () => {
    const before = assignColors(items.slice(0, 6), {});
    const after = assignColors(items, {});
    for (const [repo, color] of before) expect(after.get(repo)).toBe(color);
  });

  it("the user's choice wins, and nobody else gets that color", () => {
    const colors = assignColors(items.slice(0, -1), { "acme/project-3": { color: "pink" } });
    expect(colors.get("acme/project-3")).toBe("pink");
    expect([...colors.values()].filter((color) => color === "pink")).toHaveLength(1);
  });

  it("still gives every project a color when there are more than colors", () => {
    const extra = inRepo("acme/one-more", { createdAt: daysAgo(1) });
    expect(assignColors([...items, extra], {}).get("acme/one-more")).toBe(
      usualColor("acme/one-more"),
    );
  });

  it("does not depend on letter case", () => {
    expect(usualColor("Owner/Repo")).toBe(usualColor("owner/repo"));
  });
});
