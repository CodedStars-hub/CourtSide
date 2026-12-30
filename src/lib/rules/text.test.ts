import { expect, test } from "vitest";
import {
  isAssignmentNote,
  isCommandOnly,
  isForSomeoneElse,
  isPraiseOnly,
  mentions,
  needsAnAnswer,
  quote,
  quoteFrom,
  stripCodeAndQuotes,
} from "./text";

const ME = "octo-student";

test.each([
  "Thanks! 🎉",
  "thanks",
  "Thank you so much for the quick fix!",
  "LGTM",
  "LGTM 👍",
  "👍",
  ":tada:",
  "+1",
  "Looks good to me!",
  "Great work, @octo-student!",
  "Thanks for the PR. I'll review it this week.",
  "Fix looks good, thanks!",
  "Change looks good to me",
  "Update looks great!",
])("praise only: %s", (body) => {
  expect(isPraiseOnly(body)).toBe(true);
  expect(needsAnAnswer(body, ME)).toBe(false);
});

test.each([
  "thanks, can you also add a test?",
  "Thanks! Please add a test.",
  "Great work. Add a test and we can merge.",
  "Thanks, could you rebase",
  "LGTM, you need to update the docs",
  "@octo-student can you look at the discussion above",
  "@octo-student Fix the typo in the title.",
  "@sam thanks. @octo-student, could you add a test?",
])("needs an answer: %s", (body) => {
  expect(isPraiseOnly(body)).toBe(false);
  expect(needsAnAnswer(body, ME)).toBe(true);
});

test.each([
  "Thanks for the PR but it overlaps with another one.",
  "I'll merge this once the release is out.",
  "Not good.",
  "This is the one.",
  "We decided to wait for version 2.",
  // A mention alone is not a question.
  "@octo-student",
  "Changed the title, @octo-student, so this can be worked on again.",
  "It is yours, @octo-student, and welcome! The outline is complete. Two hints: start small, and keep the old tests.",
  "Really nice plan, @octo-student. The first pull request covers only the parser.",
  "Thank you, @sam. One option per file is the right way, and this issue is assigned to @octo-student.",
  // The question is for Sam.
  "Thank you, @sam. Could you share your notes? This issue is assigned to @octo-student.",
])("neither praise nor a clear request: %s", (body) => {
  expect(isPraiseOnly(body)).toBe(false);
  expect(needsAnAnswer(body, ME)).toBe(false);
});

test("ignores questions inside code, quoted lines, links and hidden comments", () => {
  const body = [
    "> Can you fix this?",
    "```js",
    "const a = b ? 1 : 2; // please",
    "```",
    "See `x ? y : z` and https://example.com/?page=2",
    "<!-- please ignore? -->",
  ].join("\n");
  expect(needsAnAnswer(body, ME)).toBe(false);
  expect(stripCodeAndQuotes("> old\nnew")).toBe("new");
  expect(stripCodeAndQuotes("before\n```\nnever closed")).toBe("before");
});

test("finds whole user names only", () => {
  expect(mentions("Hi @Octo-Student!", ME)).toBe(true);
  expect(mentions("Hi @octo-student-2", ME)).toBe(false);
  expect(mentions("mail me@octo-student", ME)).toBe(false);
  expect(mentions("`@octo-student`", ME)).toBe(false);
});

test("knows when a comment is for someone else", () => {
  expect(isForSomeoneElse("@sam what do you think?", ME)).toBe(true);
  expect(isForSomeoneElse("What do you think, @sam?", ME)).toBe(true);
  expect(isForSomeoneElse("@sam @octo-student thoughts?", ME)).toBe(false);
  expect(isForSomeoneElse("As @sam said, can you add a test?", ME)).toBe(false);
  expect(isForSomeoneElse("Can you add a test? cc @sam", ME)).toBe(false);
  expect(isForSomeoneElse("Can you add a test? cc @sam, @leo", ME)).toBe(false);
  expect(isForSomeoneElse("Could you check this with @sam?", ME)).toBe(false);
  expect(isForSomeoneElse("Please coordinate with @sam", ME)).toBe(false);
  expect(isForSomeoneElse("Please rebase on the branch from @sam.", ME)).toBe(false);
  expect(isForSomeoneElse("@sam's branch has this. Can you rebase?", ME)).toBe(false);
  expect(isForSomeoneElse("@types/node needs an update", ME)).toBe(false);
});

test("recognizes assignment notes", () => {
  expect(isAssignmentNote("Assigned to @octo-student, go ahead!")).toBe(true);
  expect(isAssignmentNote("Assigned. Can you finish it by Friday?")).toBe(false);
});

test("quotes the first 140 characters on one line", () => {
  expect(quote("a\n\nb  c")).toBe("a b c");
  expect(quote("x".repeat(140))).toBe("x".repeat(140));
  expect(quote("🎉".repeat(200))).toBe(`${"🎉".repeat(139)}…`);
  expect(quote("> only a quote")).toBeNull();
  expect(quoteFrom("maya", "```\ncode\n```")).toBe("@maya left a comment.");
});

test("recognizes comments that only give commands to a bot", () => {
  expect(isCommandOnly("/ok to test 1a2b3c")).toBe(true);
  expect(isCommandOnly("/lgtm\n\n/retest")).toBe(true);
  expect(isCommandOnly("/lgtm\nCan you add a test?")).toBe(false);
  expect(isCommandOnly("/usr/bin/env is missing")).toBe(false);
  expect(isCommandOnly("")).toBe(false);
});
