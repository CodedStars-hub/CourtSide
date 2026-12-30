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
  review,
} from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const question = maintainerComment("Can you add a test for empty input?", daysAgo(0.5), "maya");
const find = (item: Parameters<typeof findReason>[1]) => findReason("maintainer-question", item);

test("fires when a maintainer asks something", () => {
  expect(find(makePr({ comments: [question] }))).toMatchObject({
    lane: "do-now",
    label: "Reply",
    text: '@maya asked: "Can you add a test for empty input?"',
    url: question.url,
    linkText: "Open comment",
    since: question.createdAt,
  });
});

test("reads the text of a review too", () => {
  const body = "LGTM, but could you update the docs?";
  const pr = makePr({}, { reviews: [review("approved", daysAgo(0.5), { body })] });
  expect(find(pr)?.text).toContain("update the docs");
});

test("stays quiet for praise, bots, visitors and questions for someone else", () => {
  const quiet = [
    maintainerComment("Thanks! 🎉", daysAgo(0.5)),
    comment("helper[bot]", "Did you sign the form?", daysAgo(0.5), { isMaintainer: true }),
    maintainerComment("/ok to test 1a2b3c", daysAgo(0.5)),
    comment("visitor", "Any news?", daysAgo(0.5)),
    maintainerComment("@sam what do you think?", daysAgo(0.5)),
  ];
  expect(evaluate(makePr({ comments: quiet }), testContext()).reasons).toEqual([]);
});

test("stays quiet for my own comments, even in a repo I own", () => {
  const mine = comment(ME, "Should I split this?", daysAgo(0.5), { isMaintainer: true });
  expect(find(makePr({ repo: `${ME}/app`, comments: [mine] }))).toBeUndefined();
});

test("clears when I reply or push", () => {
  const reply = comment(ME, "Sure, done.", daysAgo(0.2));
  expect(find(makePr({ comments: [question, reply] }))).toBeUndefined();
  expect(find(makePr({ comments: [question] }, { lastPushAt: daysAgo(0.2) }))).toBeUndefined();
});

test("on items I only commented on, it needs a mention after my last action", () => {
  const mention = maintainerComment(`@${ME} does this work for you?`, daysAgo(2));
  const withComments = (comments: (typeof question)[]) =>
    makeIssue({ assignees: [], myRoles: ["commenter"], comments }, { assignedToMeAt: null });

  expect(find(withComments([mention]))).toBeDefined();
  expect(evaluate(withComments([question]), testContext()).lane).toBe("none");
  const answered = withComments([mention, comment(ME, "Yes.", daysAgo(1)), question]);
  expect(evaluate(answered, testContext()).lane).toBe("none");
});

test("clears when I open a pull request for the issue, even one that is already merged", () => {
  for (const state of ["open", "merged"] as const) {
    const mine = linkTo(makePr({ number: 8, state, createdAt: daysAgo(0.2) }));
    const issue = makeIssue({ comments: [question] }, { linkedPullRequests: [mine] });
    expect(find(issue)).toBeUndefined();
  }
});

test("a review requested by someone else is not my answer", () => {
  const requested = { lastPushAt: daysAgo(1), reviewRequestedAt: daysAgo(0.2) };
  expect(find(makePr({ comments: [question] }, requested))).toBeDefined();
  const byMe = { ...requested, reviewRequestedByMeAt: daysAgo(0.2) };
  expect(find(makePr({ comments: [question] }, byMe))).toBeUndefined();
});

test("a mention on someone else's PR asks for a reply, never a fix", () => {
  const pr = makePr({
    author: person("sam"),
    myRoles: ["assignee"],
    assignees: [person(ME)],
    comments: [maintainerComment(`@${ME} can you check this?`, daysAgo(0.5))],
  });
  expect(evaluate(pr, testContext()).reasons.map((reason) => reason.label)).toEqual(["Reply"]);
});

test("on an assigned issue, only comments after I was assigned are for me", () => {
  const before = maintainerComment("Who wants to take this?", daysAgo(2));
  const note = maintainerComment(`Assigned to @${ME}, go ahead!`, daysAgo(0.9));
  expect(evaluate(makeIssue({ comments: [before, note] }), testContext()).reasons).toEqual([]);
  expect(find(makeIssue({ comments: [before, question] }))).toBeDefined();
});
