import { describe, expect, it } from "vitest";
import { makeIssue, makePr } from "@/fixtures/builders";
import { defaultPreferences } from "@/lib/storage/schema";
import { getProgress } from "@/programs/progress";
import { swoc7 } from "@/programs/swoc-7";
import { itemsToAdd, matchesSearch, removedItems, setChoice, setJoined } from "./choices";
import { phaseText } from "./phase";

const NOW = "2027-01-20T12:00:00Z";
const pr = makePr({ repo: "example/app", number: 12, title: "Add dark mode" });

describe("program choices", () => {
  it("joins once and leaves", () => {
    const joined = setJoined("swoc-7", true)(setJoined("swoc-7", true)(defaultPreferences));
    expect(joined.joinedPrograms).toEqual(["swoc-7"]);
    expect(setJoined("swoc-7", false)(joined).joinedPrograms).toEqual([]);
  });

  it("adds a PR by hand and undoes it", () => {
    const added = setChoice("swoc-7", pr.id, "include")(defaultPreferences);
    expect(getProgress(swoc7, [pr], added.programOverrides, NOW).entries).toHaveLength(1);
    const undone = setChoice("swoc-7", pr.id, null)(added);
    expect(undone.programOverrides["swoc-7"]).toEqual({});
    expect(added.programOverrides["swoc-7"]).toEqual({ [pr.id]: "include" });
  });

  it("lists removed PRs", () => {
    const { programOverrides } = setChoice("swoc-7", pr.id, "exclude")(defaultPreferences);
    expect(removedItems(swoc7, [pr, makePr({ number: 13 })], programOverrides)).toEqual([pr]);
  });

  it("offers only my own PRs that are not listed yet", () => {
    const reviewed = makePr({ number: 14, myRoles: ["commenter"] });
    const items = [pr, reviewed, makeIssue({ number: 15 })];
    expect(itemsToAdd(getProgress(swoc7, items, {}, NOW), items)).toEqual([pr]);
    const { programOverrides } = setChoice("swoc-7", pr.id, "include")(defaultPreferences);
    expect(itemsToAdd(getProgress(swoc7, items, programOverrides, NOW), items)).toEqual([]);
  });

  it("searches the title, repo and number", () => {
    expect(matchesSearch(pr, "DARK app")).toBe(true);
    expect(matchesSearch(pr, "#12")).toBe(true);
    expect(matchesSearch(pr, "light")).toBe(false);
    expect(matchesSearch(pr, "")).toBe(true);
  });
});

describe("phaseText", () => {
  const at = (now: string) => phaseText(getProgress(swoc7, [], {}, now));
  it("counts down in the program's time zone", () => {
    expect(at("2026-12-29T12:00:00Z")).toBe("Starts in 3 days");
    expect(at("2026-12-31T12:00:00Z")).toBe("Starts tomorrow");
    expect(at("2027-03-29T12:00:00Z")).toBe("1 day left");
    expect(at("2027-03-30T12:00:00Z")).toBe("Last day today");
    expect(at("2027-03-31T12:00:00Z")).toBe("Ended on 30 Mar 2027");
  });
});
