import { expect, test } from "vitest";
import { daysAgo, makePr, person, review } from "@/fixtures/builders";
import { evaluate } from "../index";
import { findReason, testContext } from "../test-helpers";

const asked = review("changes-requested", daysAgo(2), { body: "Please split this function." });
const lastPushAt = daysAgo(3);

test("fires when a reviewer asks for changes", () => {
  const pr = makePr({}, { reviews: [asked], lastPushAt });
  expect(findReason("changes-requested", pr)).toMatchObject({
    lane: "do-now",
    label: "Fix",
    text: '@maya-maintains asked for changes: "Please split this function."',
    url: asked.url,
    since: asked.submittedAt,
  });
});

test("a later plain comment from the reviewer does not cancel the request", () => {
  const later = review("commented", daysAgo(1), { body: "Nice!" });
  const pr = makePr({}, { reviews: [asked, later], lastPushAt });
  expect(findReason("changes-requested", pr)).toBeDefined();
});

test("stays quiet after the reviewer approves or the review is dismissed", () => {
  const approved = makePr({}, { reviews: [asked, review("approved", daysAgo(1))], lastPushAt });
  expect(findReason("changes-requested", approved)).toBeUndefined();
  const dismissed = makePr({}, { reviews: [review("dismissed", daysAgo(2))], lastPushAt });
  expect(findReason("changes-requested", dismissed)).toBeUndefined();
});

test("one reviewer's approval does not hide another reviewer's request", () => {
  const approval = review("approved", daysAgo(1), { author: person("sam") });
  const pr = makePr({}, { reviews: [asked, approval], lastPushAt });
  expect(findReason("changes-requested", pr)?.text).toContain("@maya-maintains");
});

test("stays quiet on someone else's PR", () => {
  const pr = makePr(
    { author: person("sam"), myRoles: ["commenter"] },
    { reviews: [asked], lastPushAt },
  );
  expect(evaluate(pr, testContext())).toMatchObject({ lane: "none", reasons: [] });
});

test("clears when I push, and comes back after a new review", () => {
  const pushed = { lastPushAt: daysAgo(1) };
  expect(findReason("changes-requested", makePr({}, { reviews: [asked], ...pushed }))).toBe(
    undefined,
  );
  const again = review("changes-requested", daysAgo(0.5));
  const pr = makePr({}, { reviews: [asked, again], ...pushed });
  expect(findReason("changes-requested", pr)?.since).toBe(again.submittedAt);
});

test("shows Checking when the push time is unknown", () => {
  const verdict = evaluate(makePr({}, { reviews: [asked], lastPushAt: null }), testContext());
  expect(verdict.isChecking).toBe(true);
  expect(verdict.reasons).toEqual([]);
});

test("a request from someone who is not a maintainer is only worth a look", () => {
  const visitor = review("changes-requested", daysAgo(2), {
    author: person("visitor"),
    isMaintainer: false,
  });
  const find = (reviews: (typeof visitor)[], pr = {}) =>
    findReason("changes-requested", makePr({}, { reviews, lastPushAt, ...pr }));
  expect(find([visitor])).toMatchObject({ lane: "do-soon", label: "Take a look" });
  // A maintainer's request is the headline, even if the visitor wrote later.
  expect(find([{ ...asked, submittedAt: daysAgo(2.5) }, visitor])).toMatchObject({
    lane: "do-now",
    label: "Fix",
  });
  // Once maintainers are happy, it does not matter.
  expect(find([visitor, review("approved", daysAgo(1))])).toBeUndefined();
  expect(find([visitor], { reviewDecision: "approved" })).toBeUndefined();
});
