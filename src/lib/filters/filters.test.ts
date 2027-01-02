import { describe, expect, it } from "vitest";
import { check, daysAgo, linkTo, makeIssue, makePr, ME, NOW, review } from "@/fixtures/builders";
import { buildCards } from "@/lib/rules";
import { getContributions } from "@/lib/stages/stages";
import { isInTab, TABS } from "@/lib/stages/tabs";
import type { WorkItem } from "@/lib/types";
import {
  countOptions,
  getFilterGroups,
  matchesFilters,
  groupByProject,
  orderContributions,
  type ChosenFilters,
} from "./filters";

function setUp(items: WorkItem[]) {
  const cards = buildCards(items, {
    me: ME,
    now: NOW,
    followUpDays: {},
    programs: [],
    programOverrides: {},
  });
  const list = getContributions(cards, { snoozes: {}, notMyTurn: {} }, NOW);
  const groups = getFilterGroups(list, [], () => false, NOW);
  const find = (chosen: ChosenFilters) =>
    list
      .filter((c) => matchesFilters(c, groups, chosen))
      .map(({ card }) => card.main.number)
      .sort((a, b) => a - b);
  return { list, groups, find };
}

const old = { createdAt: daysAgo(70), updatedAt: daysAgo(60) };
const { list, groups, find } = setUp([
  makePr({ number: 1, labels: ["bug"], createdAt: daysAgo(3) }),
  makePr({ number: 2, createdAt: daysAgo(4) }, { isDraft: true }),
  makePr({ number: 3, ...old, state: "merged", mergedAt: daysAgo(60), closedAt: daysAgo(60) }),
  makePr({ number: 4, repo: "acme/web", state: "closed", closedAt: daysAgo(2) }),
  makeIssue({ number: 5, labels: ["bug", "Easy"], createdAt: daysAgo(5) }),
  makePr(
    { number: 6, createdAt: daysAgo(6) },
    {
      reviewDecision: "changes-requested",
      reviews: [review("changes-requested", daysAgo(1))],
      checks: [check("test", "failing")],
      mergeable: "conflict",
    },
  ),
  makePr({ number: 7, createdAt: daysAgo(7) }, { reviewDecision: "approved" }),
]);

describe("filters", () => {
  it.each<[string, ChosenFilters, number[]]>([
    ["nothing chosen", {}, [1, 2, 3, 4, 5, 6, 7]],
    ["waiting for others", { step: ["waiting"] }, [1, 7]],
    ["assigned, not started", { step: ["start"] }, [5]],
    ["draft", { review: ["draft"] }, [2]],
    ["assigned to me", { role: ["assignee"] }, [5]],
    ["not reviewed yet", { review: ["waiting"] }, [1]],
    ["changes requested", { review: ["changes"] }, [6]],
    ["approved", { review: ["approved"] }, [7]],
    ["failing checks", { problem: ["checks"] }, [6]],
    ["merge conflict", { problem: ["conflict"] }, [6]],
    ["last 30 days", { updated: ["30"] }, [1, 2, 4, 5, 6, 7]],
    ["one project", { project: ["acme/web"] }, [4]],
    ["one label", { label: ["Easy"] }, [5]],
  ])("%s", (_, chosen, numbers) => {
    expect(find(chosen)).toEqual(numbers);
  });

  it("two choices in one group show either, two groups must both match", () => {
    expect(find({ review: ["draft", "approved"] })).toEqual([2, 7]);
    expect(find({ label: ["bug"], role: ["author"] })).toEqual([1]);
  });

  it("an unknown choice from an old link matches nothing", () => {
    expect(find({ project: ["no/such"] })).toEqual([]);
  });

  it("an issue counts as assigned to me on the card of the pull request that fixes it", () => {
    const issue = makeIssue({ number: 8 });
    const pr = makePr({ number: 9 }, { closesIssues: [linkTo(issue)] });
    expect(setUp([issue, pr]).find({ role: ["assignee"] })).toEqual([9]);
  });

  it("issues I only commented on show up only when asked for", () => {
    const talk = makeIssue(
      { number: 8, myRoles: ["commenter"], assignees: [] },
      { assignedToMeAt: null },
    );
    const { find } = setUp([talk]);
    expect(find({})).toEqual([]);
    expect(find({ role: ["commenter"] })).toEqual([8]);
  });

  it("counts what each option would show, next to the choices in other groups", () => {
    const review = groups.find(({ key }) => key === "review")!;
    const counts = countOptions(list, groups, { review: ["draft"], label: ["bug"] }, review);
    expect(Object.fromEntries(counts)).toEqual({ draft: 0, waiting: 1, changes: 0, approved: 0 });
  });
});

describe("order", () => {
  it("sorts by the day it was opened, or finished", () => {
    const numbers = (order: Parameters<typeof orderContributions>[1]) =>
      orderContributions(list, order).map(({ card }) => card.main.number);
    expect(numbers("newest")[0]).toBe(4);
    expect(numbers("oldest")[0]).toBe(3);
    expect(orderContributions(list, "action")[0].stage).toBe("turn");
    expect(orderContributions(list, "action").at(-1)!.stage).toBe("done");
  });

  it("groups by project: open source first, then the biggest", () => {
    const { list } = setUp([
      ...[1, 2, 3].map((number) => makePr({ repo: "me/busy", number })),
      makePr({ repo: "acme/small", number: 1 }),
      ...[1, 2].map((number) => makePr({ repo: "acme/big", number })),
    ]);
    const projects = groupByProject(list, (repo) => repo.owner === "acme");
    expect(projects.map(({ repo, contributions }) => [repo.name, contributions.length])).toEqual([
      ["big", 2],
      ["small", 1],
      ["busy", 3],
    ]);
  });
});

describe("tabs", () => {
  it("each contribution is in one tab, and in All", () => {
    const tabOf = (number: number) =>
      TABS.filter((tab) =>
        isInTab(
          list.find(({ card }) => card.main.number === number)!,
          tab,
        ),
      );
    expect(tabOf(1)).toEqual(["open", "all"]);
    expect(tabOf(2)).toEqual(["open", "all"]);
    expect(tabOf(3)).toEqual(["merged", "all"]);
    expect(tabOf(4)).toEqual(["closed", "all"]);
    expect(tabOf(5)).toEqual(["issues", "all"]);
  });
});
