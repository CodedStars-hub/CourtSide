import { describe, expect, test } from "vitest";
import { check, comment, linkTo, makeIssue, makePr } from "@/fixtures/builders";
import { evaluate } from "@/lib/rules/evaluate";
import type { PullRequestDetails, WorkItem } from "@/lib/types";
import type { Gaps } from "./events";
import { mergeWork } from "./merge";
import { changes, ME, savedWork, T1, T2, workData } from "./test-helpers";

const openPr = makePr({ number: 1 });
const merged = (number: number, extra: Partial<WorkItem> = {}) =>
  makePr({ number, state: "merged", mergedAt: T1, detail: "light", ...extra } as never);
const numbers = (items: WorkItem[]) => items.map((item) => item.number).sort((a, b) => a - b);
const gaps = (extra: Partial<Gaps>): Gaps => ({
  open: false,
  finished: false,
  links: false,
  ...extra,
});

test("a full read replaces everything", () => {
  const saved = savedWork([openPr, merged(2)]);
  const next = mergeWork(saved, { mode: "full", data: workData([merged(3)], { fetchedAt: T2 }) });
  expect(numbers(next.data.items)).toEqual([3]);
  expect(next).toMatchObject({ login: ME, syncedAt: T2, fullSyncAt: T2 });
});

test("changes update finished work, keep the rest and drop what is gone", () => {
  const saved = savedWork([
    openPr,
    makePr({ number: 2 }), // Merged since.
    makeIssue({ number: 3 }), // No longer assigned to me.
    merged(4),
    merged(5),
  ]);
  const incoming = changes([openPr, merged(2), merged(4, { labels: ["SWoC27"] })]);
  const next = mergeWork(saved, incoming);
  expect(numbers(next.data.items)).toEqual([1, 2, 4, 5]);
  const byNumber = new Map(next.data.items.map((item) => [item.number, item]));
  expect(byNumber.get(2)!.state).toBe("merged");
  expect(byNumber.get(4)!.labels).toEqual(["SWoC27"]);
  expect(next).toMatchObject({ syncedAt: T2, fullSyncAt: T1, data: { fetchedAt: T2 } });
});

test("does not change the copies it was given", () => {
  const issue = makeIssue({ number: 5 });
  const saved = savedWork([makePr({ number: 1 }, { closesIssues: [linkTo(issue)] }), issue]);
  const incoming = changes([makePr({ number: 1, detail: "partial" }), issue]);
  const before = structuredClone({ saved, incoming });
  mergeWork(saved, incoming);
  expect({ saved, incoming }).toEqual(before);
});

describe("when GitHub leaves something out", () => {
  test("a failed list drops nothing, and finished work is read again next time", () => {
    const saved = savedWork([openPr, merged(2)]);
    const next = mergeWork(saved, changes([], { gaps: gaps({ open: true, finished: true }) }));
    expect(numbers(next.data.items)).toEqual([1, 2]);
    expect(next.data.items[0].staleSince).toBe(T1);
    expect(next.syncedAt).toBe(T1);

    const full = { ...changes([]), mode: "full", gaps: gaps({ finished: true }) } as const;
    const afterFull = mergeWork(saved, full);
    expect(numbers(afterFull.data.items)).toEqual([2]);
    expect(afterFull.fullSyncAt).toBe(T1);
  });

  test("a first read with gaps does not count as complete", () => {
    const first = mergeWork(null, { ...changes([]), mode: "full", gaps: gaps({ finished: true }) });
    expect(first).toMatchObject({ syncedAt: null, fullSyncAt: null });
  });

  test("a failed search does not take away what only it knows", () => {
    const issue = makeIssue({ myRoles: ["assignee", "commenter"], mentionsMe: true });
    const incoming = makeIssue({ myRoles: ["assignee"] });
    const [kept] = mergeWork(
      savedWork([issue]),
      changes([incoming], { gaps: gaps({ open: true }) }),
    ).data.items;
    expect(kept).toMatchObject({ myRoles: ["assignee", "commenter"], mentionsMe: true });
    expect(mergeWork(savedWork([issue]), changes([incoming])).data.items[0].myRoles).toEqual([
      "assignee",
    ]);
  });

  test("keeps the saved details and says how old they are", () => {
    const before = makePr(
      { title: "Old title", comments: [comment("maya-maintains", "Why?", T1)] },
      { reviewDecision: "approved", isDraft: true },
    );
    const partial = makePr(
      { title: "New title", detail: "partial" },
      { reviewDecision: null, mergeable: "unknown", isDraft: false },
    );
    const once = mergeWork(savedWork([before]), changes([partial]));
    expect(once.data.items[0]).toMatchObject({
      title: "New title",
      detail: "full",
      staleSince: T1,
      pr: { reviewDecision: "approved", mergeable: "yes", isDraft: false },
    });
    expect(once.data.items[0].comments).toHaveLength(1);

    // A second slow answer keeps the first date, and a good one removes it.
    const twice = mergeWork(once, changes([partial]));
    expect(twice.data.items[0].staleSince).toBe(T1);
    expect(mergeWork(twice, changes([openPr])).data.items[0].staleSince).toBeUndefined();
  });

  test("a reopened item without details does not pretend to have them", () => {
    const next = mergeWork(savedWork([merged(1)]), changes([makePr({ detail: "partial" })]));
    expect(next.data.items[0].detail).toBe("partial");
  });

  test("the card stays in its stage", () => {
    const failing = makePr({}, { checks: [check("test", "failing")] });
    const slow = [
      makePr({ detail: "partial" }, { checks: [], mergeable: "unknown", lastPushAt: null }),
      makePr({}, { ...failing.pr!, mergeable: "unknown" }),
      makePr({}, { checks: [check("test", "failing", { failsOnDefaultBranch: null })] }),
    ];
    const context = { me: ME, now: T2, followUpDays: {}, programs: [], programOverrides: {} };
    const turn = (item: WorkItem) => evaluate(item, context).state;
    expect(turn(failing)).toBe("your-turn");
    for (const item of slow) {
      const [next] = mergeWork(savedWork([failing]), changes([item])).data.items;
      expect(turn(next)).toBe("your-turn");
    }
  });

  const mergedPr = (before: Partial<PullRequestDetails>, now: Partial<PullRequestDetails>) =>
    mergeWork(savedWork([makePr({}, before)]), changes([makePr({}, now)])).data.items[0].pr!;

  test("keeps the conflict answer only until the next push", () => {
    const before = { mergeable: "conflict", lastPushAt: T1 } as const;
    const answer = (lastPushAt: string) =>
      mergedPr(before, { mergeable: "unknown", lastPushAt }).mergeable;
    expect(answer(T1)).toBe("conflict");
    expect(answer(T2)).toBe("unknown");
    expect(mergedPr(before, { mergeable: "yes", lastPushAt: T1 }).mergeable).toBe("yes");
  });

  test("keeps the default branch answer, unless two checks with that name disagree", () => {
    const test1 = (failsOnDefaultBranch: boolean | null) =>
      check("test", "failing", { failsOnDefaultBranch });
    const answer = (...before: (boolean | null)[]) =>
      mergedPr({ checks: before.map(test1) }, { checks: [test1(null)] }).checks[0]
        .failsOnDefaultBranch;
    expect(answer(true)).toBe(true);
    expect(answer(false)).toBe(false);
    expect(answer(true, false)).toBeNull();
    expect(answer()).toBeNull();
    expect(mergedPr({ checks: [test1(true)] }, { checks: [test1(false)] }).checks[0]).toMatchObject(
      { failsOnDefaultBranch: false },
    );
  });

  test("keeps links read from the text, and follow-up times", () => {
    const issue = linkTo(makeIssue({ number: 5 }));
    const saved = savedWork([makePr({}, { closesIssues: [issue] })]);
    saved.data.followUpDays = { "example/app": 4, "example/other": 9 };
    const incoming = changes([makePr()], { gaps: gaps({ links: true }) });
    incoming.data.followUpDays = { "example/app": 5 };
    const next = mergeWork(saved, incoming);
    expect(next.data.items[0].pr!.closesIssues).toEqual([issue]);
    expect(next.data.followUpDays).toEqual({ "example/app": 5, "example/other": 9 });
    expect(next.syncedAt).toBe(T1);
    // Without a gap, a link that is gone was really removed.
    expect(mergeWork(saved, changes([makePr()])).data.items[0].pr!.closesIssues).toEqual([]);
  });
});

test("links an open issue to a finished pull request from the saved copy", () => {
  const issue = makeIssue({ number: 5 });
  const saved = savedWork([
    makePr({ number: 2, state: "merged", detail: "light" }, { closesIssues: [linkTo(issue)] }),
  ]);
  const next = mergeWork(saved, changes([issue]));
  const links = next.data.items.find((item) => item.number === 5)!.issue!.linkedPullRequests;
  expect(links.map((link) => link.number)).toEqual([2]);
});

test("1,000 items merge quickly", () => {
  const history = Array.from({ length: 1_000 }, (_, i) => merged(i + 100));
  const started = performance.now();
  const next = mergeWork(savedWork([openPr, ...history]), changes([openPr, merged(100)]));
  expect(performance.now() - started).toBeLessThan(200);
  expect(next.data.items).toHaveLength(1_001);
  expect(new Set(next.data.items.map((item) => item.id)).size).toBe(1_001);
});
