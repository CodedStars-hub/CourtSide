import { expect, test } from "vitest";
import { daysAgo, makePr, person } from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext, testProgram } from "../test-helpers";

const programs = [testProgram()];
const merged = (labels: string[], extra: Parameters<typeof makePr>[0] = {}) =>
  makePr({
    state: "merged",
    mergedAt: daysAgo(2),
    closedAt: daysAgo(2),
    detail: "light",
    labels,
    ...extra,
  });

test("fires and names what is missing", () => {
  const reason = findReason("label-missing", merged([]), { programs });
  expect(reason).toMatchObject({ lane: "do-soon", label: "Follow up", since: daysAgo(2) });
  expect(reason?.text).toContain("the WoT label and a level label");
  expect(findReason("label-missing", merged(["wot"]), { programs })?.text).toContain(
    "a level label",
  );
  expect(findReason("label-missing", merged(["easy"]), { programs })?.text).toContain(
    "the WoT label",
  );
});

test("stays quiet outside the program, before the season, and for other people's PRs", () => {
  expect(findReason("label-missing", merged([]))).toBeUndefined();
  const early = merged([], { mergedAt: "2026-12-31T23:59:59Z" });
  expect(findReason("label-missing", early, { programs })).toBeUndefined();
  const notMine = merged([], { author: person("sam"), myRoles: ["commenter"] });
  expect(findReason("label-missing", notMine, { programs })).toBeUndefined();
});

test("stops 7 days after the season ends", () => {
  const endedOn = (endDate: string) =>
    findReason("label-missing", merged([], { mergedAt: "2027-01-02T12:00:00Z" }), {
      programs: [testProgram({ endDate })],
    });
  expect(endedOn("2027-01-13")).toBeDefined();
  expect(endedOn("2027-01-12")).toBeUndefined();
});

test("clears when both labels are there, and the PR is finished", () => {
  const verdict = evaluate(merged(["WoT", "Easy"]), testContext({ programs }));
  expect(verdict).toMatchObject({ state: "finished", lane: "none", reasons: [] });
});
