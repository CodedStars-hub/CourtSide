import { describe, expect, it } from "vitest";
import { demoWork } from "@/fixtures/demo";
import {
  daysAgo,
  linkTo,
  maintainerComment,
  makeIssue,
  makePr,
  ME,
  NOW,
  review,
} from "@/fixtures/builders";
import { buildCards } from "@/lib/rules";
import type { Preferences, WorkItem } from "@/lib/types";
import { getJourney } from "./journey";
import { countStages, getContributions, inStage, matchesSearch } from "./stages";

type Choices = Pick<Preferences, "snoozes" | "notMyTurn">;

function contributions(items: WorkItem[], choices: Partial<Choices> = {}) {
  const cards = buildCards(items, {
    me: ME,
    now: NOW,
    followUpDays: {},
    programs: [],
    programOverrides: {},
  });
  return getContributions(cards, { snoozes: {}, notMyTurn: {}, ...choices }, NOW);
}
const only = (item: WorkItem, choices?: Partial<Choices>) => contributions([item], choices)[0];

describe("stages", () => {
  it("is your turn when a maintainer asks something", () => {
    const pr = makePr({ comments: [maintainerComment("Can you add a test?", daysAgo(0.5))] });
    expect(only(pr)).toMatchObject({ stage: "turn", next: "Reply to maya-maintains" });
  });

  it("is waiting when someone else moves next, and says who", () => {
    expect(only(makePr())).toMatchObject({
      stage: "waiting",
      next: "maya-maintains will review it",
      isReminderDue: false,
    });
  });

  it("keeps quiet work in waiting, with a reminder", () => {
    const old = { createdAt: daysAgo(12), updatedAt: daysAgo(10) };
    const quiet = makePr(old, { reviewRequestedAt: daysAgo(10), lastPushAt: daysAgo(10) });
    expect(only(quiet)).toMatchObject({ stage: "waiting", isReminderDue: true });
  });

  it("is to start when it is assigned to you without a pull request", () => {
    expect(only(makeIssue())).toMatchObject({ stage: "start", next: "Open a draft pull request" });
    const old = makeIssue({}, { assignedToMeAt: daysAgo(9) });
    expect(only(old)).toMatchObject({ stage: "start" });
  });

  it("needs your action while it is your own draft", () => {
    expect(only(makePr({}, { isDraft: true })).stage).toBe("turn");
  });

  it("is done when merged or closed", () => {
    expect(only(makePr({ state: "merged", mergedAt: NOW }))).toMatchObject({ stage: "done" });
    expect(only(makeIssue({ state: "closed", closedAt: NOW }))).toMatchObject({ stage: "done" });
  });

  it("has no stage when you only commented", () => {
    const talk = makeIssue({ myRoles: ["commenter"], assignees: [] }, { assignedToMeAt: null });
    expect(only(talk).stage).toBeNull();
  });

  it("moves to waiting when you put it away, until something new happens", () => {
    const pr = makePr({ comments: [maintainerComment("Can you add a test?", daysAgo(0.5))] });
    const [{ id, card }] = contributions([pr]);
    expect(only(pr, { notMyTurn: { [id]: card.main.updatedAt } })).toMatchObject({
      stage: "waiting",
      putAway: { snooze: null },
    });
    expect(only(pr, { notMyTurn: { [id]: daysAgo(5) } }).stage).toBe("turn");
  });

  it("a fresh draft can be put away too", () => {
    const draft = makePr({}, { isDraft: true });
    const { id, card } = only(draft);
    expect(only(draft, { notMyTurn: { [id]: card.main.updatedAt } }).stage).toBe("waiting");
  });

  it("counts every contribution once", () => {
    const all = contributions(demoWork(NOW).items);
    const counts = countStages(all);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(total).toBe(all.filter((c) => c.stage !== null).length);
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    expect(Math.min(...Object.values(counts))).toBeGreaterThan(0);
  });

  it("shows due reminders first in waiting", () => {
    const list = inStage(contributions(demoWork(NOW).items), "waiting");
    const firstOther = list.findIndex((c) => !c.isReminderDue);
    expect(list.slice(firstOther).some((c) => c.isReminderDue)).toBe(false);
  });

  it("gives every next step in a few plain words", () => {
    for (const { next } of contributions(demoWork(NOW).items)) {
      expect(next).not.toMatch(/@|\.$/);
      expect(next.length).toBeGreaterThan(3);
      expect(next.length).toBeLessThan(60);
    }
  });

  it("finds work by title, project, number and person", () => {
    const [pr] = contributions([makePr({ title: "Handle empty input", number: 6 })]);
    expect(matchesSearch(pr, "empty example")).toBe(true);
    expect(matchesSearch(pr, "#6")).toBe(true);
    expect(matchesSearch(pr, "empty nothing")).toBe(false);
  });
});

describe("journey", () => {
  const now = (item: WorkItem) =>
    getJourney(only(item).card).find((step) => step.state === "current")?.name;

  it("follows a pull request", () => {
    expect(now(makePr({}, { isDraft: true }))).toBe("Draft");
    expect(now(makePr())).toBe("Review");
    const asked = review("changes-requested", daysAgo(1));
    expect(now(makePr({}, { reviewDecision: "changes-requested", reviews: [asked] }))).toBe(
      "Changes asked",
    );
    const approved = review("approved", daysAgo(1));
    expect(now(makePr({}, { reviewDecision: "approved", reviews: [approved] }))).toBe("Approved");
    expect(now(makePr({ state: "merged", mergedAt: NOW }))).toBeUndefined();
  });

  it("follows an issue", () => {
    expect(now(makeIssue())).toBe("Assigned to you");
    const link = linkTo(makePr({ number: 9 }));
    expect(now(makeIssue({}, { linkedPullRequests: [link] }))).toBe("Pull request");
  });

  it("never dates a step that has not happened", () => {
    for (const { card } of contributions(demoWork(NOW).items)) {
      for (const step of getJourney(card)) if (step.state === "ahead") expect(step.at).toBeNull();
    }
  });
});
