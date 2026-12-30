import { expect, test } from "vitest";
import { fetchFollowUpDays, medianResponseDays } from "./follow-up-days";
import type { RawResponseTimes } from "./raw";
import { bot, fakeGithub, nodes, NOW, user } from "./test-helpers";

/** Outside pull requests that a maintainer answered after the given days. */
function answeredAfter(...days: number[]): RawResponseTimes {
  const at = (day: number) => new Date(Date.UTC(2027, 0, 1) + day * 86_400_000).toISOString();
  return {
    pullRequests: nodes(
      ...days.map((day) => ({
        createdAt: at(0),
        author: user("newcomer"),
        authorAssociation: "NONE",
        comments: nodes(
          { author: bot("welcome"), authorAssociation: "MEMBER", createdAt: at(0) },
          { author: user("maya"), authorAssociation: "MEMBER", createdAt: at(day) },
        ),
        reviews: null,
      })),
    ),
  };
}

test("is the median first answer, ignoring bots", () => {
  expect(medianResponseDays(answeredAfter(1, 4, 6, 9, 30))).toBe(6);
});

test("needs 5 samples and stays between 3 and 21 days", () => {
  expect(medianResponseDays(answeredAfter(5, 5, 5, 5))).toBeNull();
  expect(medianResponseDays(answeredAfter(0, 0, 0, 0, 0))).toBe(3);
  expect(medianResponseDays(answeredAfter(60, 60, 60, 60, 60))).toBe(21);
});

test("leaves out pull requests by the team", () => {
  const raw = answeredAfter(5, 5, 5, 5, 5);
  raw.pullRequests.nodes![0]!.authorAssociation = "MEMBER";
  expect(medianResponseDays(raw)).toBeNull();
});

test("asks once a day per repo, and a failure is harmless", async () => {
  const { run, calls } = fakeGithub({
    PerRepo: () => ({ data: { r0: answeredAfter(5, 5, 5, 5, 5) } }),
  });
  const cache = new Map();
  expect(await fetchFollowUpDays(run, ["Example/App"], NOW, cache)).toEqual({ "example/app": 5 });
  await fetchFollowUpDays(run, ["Example/App"], NOW, cache);
  expect(calls).toHaveLength(1);

  const broken = fakeGithub({
    PerRepo: () => {
      throw new Error("down");
    },
  });
  expect(await fetchFollowUpDays(broken.run, ["example/other"], NOW, cache)).toEqual({});
});
