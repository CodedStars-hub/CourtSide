import { describe, expect, it } from "vitest";
import { getProgram, programs } from "./index";
import { programSchema } from "./schema";
import { swoc7 } from "./swoc-7";

describe("every registered program", () => {
  it.each(programs)("$id is valid", (program) => {
    const result = programSchema.safeParse(program);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("has its own id", () => {
    expect(new Set(programs.map((program) => program.id)).size).toBe(programs.length);
    expect(getProgram("swoc-7")).toBe(swoc7);
    expect(getProgram("unknown")).toBeUndefined();
  });
});

describe("programSchema", () => {
  it.each([
    ["a date that does not exist", { startDate: "2027-02-30" }],
    ["an end before the start", { endDate: "2026-12-01" }],
    ["an unknown time zone", { timeZone: "India/Delhi" }],
    ["a broken pattern", { labelPattern: "(swoc" }],
    ["a pattern that matches every label", { labelPattern: ".*" }],
    ["a broken level pattern", { levels: [{ name: "Easy", pattern: "[", points: 1 }] }],
    ["a project without an owner", { projects: ["CRM"], industryProjects: [] }],
    ["a project given as a link", { projects: ["https://github.com/a/b"], industryProjects: [] }],
    ["the same project twice", { projects: ["a/b", "A/B"], industryProjects: [] }],
    ["an industry project missing from the list", { industryProjects: ["a/b"] }],
    ["a link without https", { url: "http://swoc.in" }],
    ["an unknown field", { colour: "blue" }],
  ])("rejects %s", (_name, change) => {
    expect(programSchema.safeParse({ ...swoc7, ...change }).success).toBe(false);
  });
});
