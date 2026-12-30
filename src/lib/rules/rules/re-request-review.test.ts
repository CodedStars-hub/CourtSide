import { expect, test } from "vitest";
import {
  comment,
  daysAgo,
  makePr,
  maintainerComment,
  ME,
  review,
  thread,
} from "@/fixtures/builders";
import type { PullRequestDetails } from "@/lib/types";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const find = (extra: Partial<PullRequestDetails> = {}) =>
  findReason(
    "re-request-review",
    makePr(
      {},
      {
        reviews: [review("changes-requested", daysAgo(2))],
        lastPushAt: daysAgo(1),
        requestedReviewers: [],
        ...extra,
      },
    ),
  );

test("fires when I pushed but asked nobody to look again", () => {
  expect(find()).toMatchObject({ lane: "do-soon", label: "Follow up", since: daysAgo(1) });
  expect(find()?.text).toContain("@maya-maintains");
});

test("stays quiet before I push, or while a thread still waits for me", () => {
  expect(find({ lastPushAt: daysAgo(3) })).toBeUndefined();
  const open = thread([maintainerComment("And this one?", daysAgo(2))]);
  expect(find({ threads: [open] })).toBeUndefined();
});

test("clears when a review is requested or the reviewer approves", () => {
  expect(find({ requestedReviewers: ["maya-maintains"] })).toBeUndefined();
  const reviews = [review("changes-requested", daysAgo(2)), review("approved", daysAgo(0.5))];
  expect(find({ reviews })).toBeUndefined();
});

test("clears when I comment after pushing, and waits for the same reviewer", () => {
  const pr = makePr(
    { comments: [comment(ME, "Done, ready for another look.", daysAgo(0.5))] },
    {
      reviews: [review("changes-requested", daysAgo(2))],
      lastPushAt: daysAgo(1),
      requestedReviewers: [],
    },
  );
  expect(evaluate(pr, testContext())).toMatchObject({
    state: "their-turn",
    nextActor: "@maya-maintains",
    since: daysAgo(0.5),
  });
});

test("still asks the reviewer when only someone else is requested", () => {
  expect(find({ requestedReviewers: ["sam"] })?.text).toContain("@maya-maintains");
  // They may be in the team, so we do not guess.
  expect(find({ requestedReviewers: ["a team"] })).toBeUndefined();
});

test("stays quiet for a request from someone who is not a maintainer", () => {
  const visitor = review("changes-requested", daysAgo(2), { isMaintainer: false });
  expect(find({ reviews: [visitor] })).toBeUndefined();
});
