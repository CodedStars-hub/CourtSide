import { expect, test } from "vitest";
import { check, makePr } from "@/fixtures/builders";
import { findReason } from "../test-helpers";

const find = (name: string, state: Parameters<typeof check>[1]) =>
  findReason("cla-needed", makePr({}, { checks: [check(name, state)] }));

test("fires when an agreement check fails", () => {
  expect(find("license/cla", "failing")).toMatchObject({ lane: "do-now", label: "Fix" });
  expect(find("EasyCLA", "failing")).toBeDefined();
  expect(find("DCO", "failing")?.text).toContain("sign-off");
});

test("is not reported a second time as a failing check", () => {
  const pr = makePr({}, { checks: [check("license/cla", "failing")] });
  expect(findReason("checks-failing", pr)).toBeUndefined();
});

test("stays quiet for names that only look similar", () => {
  expect(find("clang-build", "failing")).toBeUndefined();
  expect(find("class-tests", "failing")).toBeUndefined();
});

test("clears when it passes", () => {
  expect(find("license/cla", "passing")).toBeUndefined();
});

test("CLA Assistant shows an unsigned agreement as pending", () => {
  expect(find("license/cla", "pending")?.text).toContain("Sign the contributor agreement");
  // Elsewhere, pending only means the check is still running.
  expect(find("DCO", "pending")).toBeUndefined();
  expect(find("cla-tests", "pending")).toBeUndefined();
});
