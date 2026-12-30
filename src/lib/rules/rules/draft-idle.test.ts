import { expect, test } from "vitest";
import { comment, daysAgo, makePr, ME } from "@/fixtures/builders";
import { findReason } from "../test-helpers";

const draft = (days: number, extra: Parameters<typeof makePr>[0] = {}, isDraft = true) =>
  makePr(
    { createdAt: daysAgo(20), ...extra },
    { isDraft, lastPushAt: daysAgo(days), reviewRequestedAt: null },
  );

test("fires at exactly 7 days, not before", () => {
  expect(findReason("draft-idle", draft(6.99))).toBeUndefined();
  expect(findReason("draft-idle", draft(7))).toMatchObject({ lane: "do-soon", label: "Fix" });
});

test("stays quiet when the PR is not a draft", () => {
  expect(findReason("draft-idle", draft(9, {}, false))).toBeUndefined();
});

test("clears when I push or comment", () => {
  expect(findReason("draft-idle", draft(0))).toBeUndefined();
  const comments = [comment(ME, "Back on this tomorrow.", daysAgo(1))];
  expect(findReason("draft-idle", draft(9, { comments }))).toBeUndefined();
});
