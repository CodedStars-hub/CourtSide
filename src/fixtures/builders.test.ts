import { expect, test } from "vitest";
import { makeIssue, makePr } from "./builders";

test("each item is either a PR or an issue, never both", () => {
  expect(makePr().issue).toBeNull();
  expect(makeIssue().pr).toBeNull();
});
