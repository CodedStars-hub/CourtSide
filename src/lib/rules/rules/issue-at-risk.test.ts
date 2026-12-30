import { expect, test } from "vitest";
import {
  comment,
  daysAgo,
  linkTo,
  makeIssue,
  makePr,
  maintainerComment,
  ME,
  person,
} from "@/fixtures/builders";
import { findReason } from "../test-helpers";

const theirPr = linkTo(makePr({ number: 9, author: person("sam"), createdAt: daysAgo(0.5) }));

test("fires when someone else opens a PR for my issue", () => {
  const reason = findReason("issue-at-risk", makeIssue({}, { linkedPullRequests: [theirPr] }));
  expect(reason).toMatchObject({ lane: "do-now", label: "Take a look", url: theirPr.url });
  expect(reason?.text).toContain("@sam");
});

test("stays quiet for my own PR, a closed PR, and issues I am no longer assigned to", () => {
  const mine = linkTo(makePr({ number: 8 }));
  const closed = { ...theirPr, state: "closed" as const };
  expect(
    findReason("issue-at-risk", makeIssue({}, { linkedPullRequests: [mine, closed] })),
  ).toBeUndefined();
  const unassigned = makeIssue({ assignees: [] }, { linkedPullRequests: [theirPr] });
  expect(findReason("issue-at-risk", unassigned)).toBeUndefined();
});

test("clears when I comment after their PR", () => {
  const issue = makeIssue(
    { comments: [comment(ME, "Sam, shall we work together?", daysAgo(0.1))] },
    { linkedPullRequests: [theirPr] },
  );
  expect(findReason("issue-at-risk", issue)).toBeUndefined();
});

test("fires in the last 3 days of a time limit, not before", () => {
  const issueAssigned = (days: number) =>
    makeIssue(
      { comments: [maintainerComment("You have 7 days to open a PR.", daysAgo(days))] },
      { assignedToMeAt: daysAgo(days) },
    );
  expect(findReason("issue-at-risk", issueAssigned(3.9))).toBeUndefined();
  expect(findReason("issue-at-risk", issueAssigned(4))?.text).toContain("time limit");
});

test("the time limit clears when I share an update or open a PR", () => {
  const notice = comment("helper[bot]", "You will be unassigned in 2 days.", daysAgo(1));
  const issue = (comments = [notice], linkedPullRequests = [] as ReturnType<typeof linkTo>[]) =>
    makeIssue({ comments }, { assignedToMeAt: daysAgo(6), linkedPullRequests });
  expect(findReason("issue-at-risk", issue())).toBeDefined();
  const update = comment(ME, "Almost done.", daysAgo(0.5));
  expect(findReason("issue-at-risk", issue([notice, update]))).toBeUndefined();
  expect(findReason("issue-at-risk", issue([notice], [linkTo(makePr())]))).toBeUndefined();
});

test("clears when I open my own PR after theirs", () => {
  const mine = linkTo(makePr({ number: 8, createdAt: daysAgo(0.1) }));
  const issue = makeIssue({}, { linkedPullRequests: [theirPr, mine] });
  expect(findReason("issue-at-risk", issue)).toBeUndefined();
});

test("stays quiet for merged PRs and ones opened before I was assigned", () => {
  const find = (pr: typeof theirPr, assignedToMeAt: string | null = daysAgo(1)) =>
    findReason("issue-at-risk", makeIssue({}, { linkedPullRequests: [pr], assignedToMeAt }));
  expect(find({ ...theirPr, state: "merged" })).toBeUndefined();
  expect(find({ ...theirPr, createdAt: daysAgo(2) })).toBeUndefined();
  expect(find(theirPr, null)).toBeUndefined();
});
