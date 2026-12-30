import { expect, test } from "vitest";
import {
  check,
  comment,
  daysAgo,
  makePr,
  maintainerComment,
  ME,
  review,
} from "@/fixtures/builders";
import { findReason, testProgram } from "../test-helpers";

const programs = [testProgram()];
const approval = review("approved", daysAgo(0.5));
const approved = makePr({}, { reviewDecision: "approved", reviews: [approval] });
const oneTask = makePr({}, { checks: [check("test", "failing")] });

test("fires for an approved PR when the program ends soon", () => {
  const reason = findReason("deadline-close", approved, { programs });
  expect(reason).toMatchObject({ lane: "do-now", label: "Follow up" });
  expect(reason?.text).toContain("WoT ends in 5 days");
});

test("with one task left, it takes that task's label and link", () => {
  const reason = findReason("deadline-close", oneTask, { programs });
  expect(reason?.label).toBe("Fix");
  expect(reason?.text).toContain('"test" check is failing');
  // The task is part of the headline, so the checklist does not repeat it.
  expect(findReason("checks-failing", oneTask, { programs })).toBeUndefined();
});

test("stays quiet with several tasks left, no review yet, no program, or an excluded PR", () => {
  const twoTasks = makePr(
    { comments: [maintainerComment("Can you explain this?", daysAgo(0.5))] },
    { checks: [check("test", "failing")] },
  );
  expect(findReason("deadline-close", twoTasks, { programs })).toBeUndefined();
  expect(findReason("deadline-close", makePr(), { programs })).toBeUndefined();
  expect(findReason("deadline-close", approved)).toBeUndefined();
  const programOverrides = { winter: { [approved.id]: "exclude" as const } };
  expect(findReason("deadline-close", approved, { programs, programOverrides })).toBeUndefined();
});

test("starts exactly 7 days before the end and stops when the program is over", () => {
  const endingOn = (endDate: string) =>
    findReason("deadline-close", approved, { programs: [testProgram({ endDate })] });
  expect(endingOn("2027-01-28")).toBeUndefined();
  expect(endingOn("2027-01-27")).toBeDefined();
  expect(endingOn("2027-01-20")?.text).toContain("ends today");
  expect(endingOn("2027-01-19")).toBeUndefined();
});

test("clears when the PR is merged", () => {
  const merged = makePr({ state: "merged", mergedAt: daysAgo(0.1), labels: ["wot", "easy"] });
  expect(findReason("deadline-close", merged, { programs })).toBeUndefined();
});

test("stays quiet for 2 days after I ask for the merge", () => {
  const find = (askedDaysAgo: number) => {
    const comments = [comment(ME, "Could this be merged?", daysAgo(askedDaysAgo))];
    const reviews = [review("approved", daysAgo(3))];
    const pr = makePr({ comments }, { reviewDecision: "approved", reviews });
    return findReason("deadline-close", pr, { programs });
  };
  expect(find(1.99)).toBeUndefined();
  expect(find(2)).toBeDefined();
  // A comment from before the approval was about something else.
  const early = makePr(
    { comments: [comment(ME, "Thanks for looking.", daysAgo(1))] },
    { reviewDecision: "approved", reviews: [approval] },
  );
  expect(findReason("deadline-close", early, { programs })).toBeDefined();
});
