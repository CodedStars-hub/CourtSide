import { expect, test } from "vitest";
import {
  comment,
  daysAgo,
  makeIssue,
  makePr,
  maintainerComment,
  ME,
  review,
} from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const remark = maintainerComment("This overlaps with the new parser.", daysAgo(0.5), "maya");
const find = (...comments: (typeof remark)[]) =>
  findReason("unclear-comment", makePr({ comments }));

test("fires when a comment is neither a request nor praise", () => {
  expect(find(remark)).toMatchObject({
    lane: "do-soon",
    label: "Take a look",
    text: '@maya wrote: "This overlaps with the new parser."',
  });
});

test("stays quiet for praise, questions and notes that come with an approval", () => {
  expect(find(maintainerComment("LGTM", daysAgo(0.5)))).toBeUndefined();
  expect(find(maintainerComment("Why is this needed?", daysAgo(0.5)))).toBeUndefined();
  const approval = review("approved", daysAgo(0.5), { body: "The new parser handles this well." });
  expect(findReason("unclear-comment", makePr({}, { reviews: [approval] }))).toBeUndefined();
});

test("clears when I reply", () => {
  expect(find(remark, comment(ME, "Good point.", daysAgo(0.2)))).toBeUndefined();
});

test("a mention without a question is worth a look, not a reply", () => {
  const body = `Changed the title, @${ME}, so this can be worked on again.`;
  const issue = makeIssue(
    { assignees: [], myRoles: ["commenter"], comments: [maintainerComment(body, daysAgo(0.5))] },
    { assignedToMeAt: null },
  );
  const { lane, label } = evaluate(issue, testContext());
  expect({ lane, label }).toEqual({ lane: "do-soon", label: "Take a look" });
});
