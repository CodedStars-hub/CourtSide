import { expect, test } from "vitest";
import { closingReferences, mentions } from "./text";

const numbers = (text: string) =>
  closingReferences(text, "example/app").map((r) => `${r.owner}/${r.name}#${r.number}`);

test("finds every closing word and form", () => {
  expect(numbers("Fixes #1, closes: #2 and RESOLVED other/repo.js#3")).toEqual([
    "example/app#1",
    "example/app#2",
    "other/repo.js#3",
  ]);
  expect(numbers("close https://github.com/other/lib/issues/9")).toEqual(["other/lib#9"]);
});

test("ignores template hints, code, plain numbers and look-alike words", () => {
  expect(numbers("<!-- Fixes #1 --> `fixes #2` see #3, prefixes #4, fixes #99999999999")).toEqual(
    [],
  );
});

test("mentions matches the whole login only", () => {
  expect(mentions("Hi @Octo-Student, ready?", "octo-student")).toBe(true);
  expect(mentions("(@octo-student)", "octo-student")).toBe(true);
  expect(mentions("@octo-student-2 a@octo-student.dev @octo-student/team", "octo-student")).toBe(
    false,
  );
  expect(mentions("> @octo-student said\n\n`@octo-student`", "octo-student")).toBe(false);
});
