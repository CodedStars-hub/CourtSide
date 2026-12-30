import { describe, expect, it } from "vitest";
import type { FilterState } from "@/lib/types";
import { emptyFilters } from "./match";
import { parseFilters, toSearchParams } from "./url";

const everything: FilterState = {
  search: "empty input #12 & more",
  kind: "pr",
  labels: ["Follow up", "Reply"],
  projects: ["acme", "example/app.js"],
  programs: ["swoc-7", "none"],
  roles: ["author", "commenter"],
  progress: ["in-review", "merged"],
  waitingOver: 7,
  difficulty: ["Easy"],
  githubLabels: ["good first issue", "area: a,b"],
  deadlineThisWeek: true,
  snoozed: true,
  from: "2027-01-01",
  to: "2027-03-30",
  sort: "closest",
};

const parse = (query: string) => parseFilters(new URLSearchParams(query));

describe("filters in the page address", () => {
  it("leaves out defaults", () => {
    expect(toSearchParams(emptyFilters).toString()).toBe("");
    expect(parse("")).toEqual(emptyFilters);
  });

  it("survives a round trip", () => {
    expect(parse(toSearchParams(everything).toString())).toEqual(everything);
  });

  it("always writes keys in the same order", () => {
    const reversed = Object.fromEntries(Object.entries(everything).reverse()) as typeof everything;
    expect(toSearchParams(reversed).toString()).toBe(toSearchParams(everything).toString());
    expect([...new Set(toSearchParams(everything).keys())].join(" ")).toBe(
      "q kind do project program role progress waiting difficulty label deadline snoozed from to sort",
    );
  });

  it("ignores anything it does not understand", () => {
    const query =
      "q=%20&kind=repo&do=Dance&project=a/b/c&project=%3Cscript%3E&program=a%20b&role=toString" +
      "&progress=constructor&waiting=5&difficulty=&label=%20&deadline=yes&snoozed=true" +
      "&from=2027-02-30&to=soon&sort=__proto__&extra=1";
    expect(parse(query)).toEqual(emptyFilters);
  });

  it("keeps the good values next to bad ones, without repeats", () => {
    expect(parse("do=Fix&do=Nope&do=Fix&do=Reply").labels).toEqual(["Fix", "Reply"]);
  });

  it("limits very long input", () => {
    expect(parse(`q=${"a".repeat(5000)}`).search).toHaveLength(200);
    const many = Array.from({ length: 500 }, (_, i) => `label=l${i}`).join("&");
    expect(parse(many).githubLabels).toHaveLength(50);
  });
});
