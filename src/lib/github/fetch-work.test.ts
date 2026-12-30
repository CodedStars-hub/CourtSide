import { afterEach, describe, expect, test, vi } from "vitest";
import { createRunner, type GraphqlRunner } from "./client";
import { GithubError } from "./errors";
import { fetchWork, type FetchOptions } from "./fetch-work";
import { readViewer } from "./viewer";
import type { RawRollup } from "./raw";
import {
  fakeGithub,
  lastPage,
  ME,
  nodes,
  NOW,
  rawIssue,
  rawLinked,
  rawListItem,
  rawPr,
  rawRun,
  rollup,
  searchHandler,
  searchPage,
  type Handler,
} from "./test-helpers";

const me = { login: ME, avatarUrl: null };
const read = (run: GraphqlRunner, options: FetchOptions = {}) =>
  fetchWork(run, me, NOW, { pause: async () => {}, followUpCache: new Map(), ...options });
const load = async (run: GraphqlRunner) => (await read(run)).data;

/** Answers each requested id from the given details. */
const detailsHandler =
  (...details: { id: string }[]): Handler =>
  ({ ids }) => ({
    data: { nodes: (ids as string[]).map((id) => details.find((d) => d.id === id) ?? null) },
  });

test("merges one issue found by several searches", async () => {
  const issue = rawListItem("Issue", 2, { assignees: nodes({ login: ME }) });
  const { run } = fakeGithub({
    Search: searchHandler({ "is:issue is:open": [issue] }),
    Details: detailsHandler(rawIssue(2)),
  });
  const { items, warnings } = await load(run);
  expect(items).toHaveLength(1);
  expect(items[0].myRoles).toEqual(["author", "assignee", "commenter"]);
  expect(items[0].mentionsMe).toBe(true);
  expect(warnings).toEqual([]);
});

test("an issue that only mentions me has no role", async () => {
  const issue = rawListItem("Issue", 2, { author: null });
  const { run } = fakeGithub({
    Search: searchHandler({ "mentions:": [issue] }),
    Details: detailsHandler(rawIssue(2)),
  });
  expect((await load(run)).items[0]).toMatchObject({ myRoles: [], mentionsMe: true });
});

test("knows the picture of the project", async () => {
  const { run } = fakeGithub({
    Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
    Details: detailsHandler(rawPr(1)),
  });
  expect((await load(run)).items[0].repo.avatarUrl).toBe("https://avatars.example/example/app");
});

test("every search asks for public items only", async () => {
  const seen: string[] = [];
  const { run } = fakeGithub({
    Search: ({ q }) => {
      seen.push(String(q));
      return searchPage([]);
    },
  });
  await load(run);
  expect(seen).toHaveLength(9);
  expect(seen.every((q) => q.includes("is:public"))).toBe(true);
});

test("reads every page of a search", async () => {
  const merged = (n: number) => rawListItem("PullRequest", n, { state: "MERGED" });
  const { run } = fakeGithub({
    Search: ({ q, after }) => {
      if (!String(q).includes("is:merged")) return searchPage([]);
      return after === "next" ? searchPage([merged(2)], 2) : searchPage([merged(1)], 2, "next");
    },
  });
  const { items } = await load(run);
  expect(items.map((item) => item.number)).toEqual([1, 2]);
  expect(items.every((item) => item.detail === "light")).toBe(true);
});

test("splits a merged history of more than 1,000 by date, without gaps or repeats", async () => {
  // One merge every two days from 2015.
  const history = Array.from({ length: 1_500 }, (_, i) =>
    rawListItem("PullRequest", i + 1, {
      state: "MERGED",
      mergedAt: new Date(Date.UTC(2015, 0, 1) + i * 2 * 86_400_000).toISOString(),
    }),
  );
  let resultsRead = 0;
  const { run } = fakeGithub({
    Search: ({ q, after, first }) => {
      if (!String(q).includes("is:merged")) return searchPage([]);
      const range = String(q).match(/merged:(\S+)\.\.(\S+)/);
      const found = history.filter(
        (pr) =>
          !range ||
          (Date.parse(pr.mergedAt!) >= Date.parse(range[1]) &&
            Date.parse(pr.mergedAt!) <= Date.parse(range[2])),
      );
      const start = Number(after ?? 0);
      const end = start + Number(first);
      resultsRead += found.slice(start, end).length;
      // GitHub stops at 1,000, whatever the count says.
      const more = end < Math.min(found.length, 1_000);
      return searchPage(found.slice(start, end), found.length, more ? String(end) : null);
    },
  });
  const { items } = await load(run);
  expect(items).toHaveLength(1_500);
  // Only the first page of a range that is still too long is read twice.
  expect(resultsRead).toBeLessThan(1_700);
});

describe("when GitHub partly fails", () => {
  const openPr = rawListItem("PullRequest", 1);
  const mergedSearchFails: Handler = (variables, query) => {
    if (String(variables.q).includes("is:merged")) throw new GithubError("unavailable");
    return searchHandler({ "is:pr is:open": [openPr] })(variables, query);
  };

  test("keeps what worked and says what is missing", async () => {
    const { run } = fakeGithub({ Search: mergedSearchFails, Details: detailsHandler(rawPr(1)) });
    const { items, warnings } = await load(run);
    expect(items).toHaveLength(1);
    expect(warnings).toEqual(["We could not load all of your merged pull requests."]);
  });

  test("tries smaller batches, so one bad item does not spoil the rest", async () => {
    const good = detailsHandler(rawPr(1), rawPr(3));
    const { run } = fakeGithub({
      Search: searchHandler({
        "is:pr is:open": [openPr, rawListItem("PullRequest", 2), rawListItem("PullRequest", 3)],
      }),
      Details: (variables, query) => {
        if ((variables.ids as string[]).includes("PullRequest-2")) {
          throw new GithubError("unavailable");
        }
        return good(variables, query);
      },
    });
    const { items, warnings } = await load(run);
    expect(items.map((item) => item.detail)).toEqual(["full", "partial", "full"]);
    expect(warnings).toEqual(["We could not load everything about 1 item."]);
  });

  test("marks an item partial when GitHub reports an error inside it", async () => {
    const { run } = fakeGithub({
      Search: searchHandler({ "is:pr is:open": [openPr] }),
      Details: () => ({
        data: { nodes: [rawPr(1, { reviews: null })] },
        errors: [{ message: "hidden", path: ["nodes", 0, "reviews"] }],
      }),
    });
    expect((await load(run)).items[0].detail).toBe("partial");
  });

  test("says which part has gaps", async () => {
    const noGaps = { open: false, finished: false, links: false };
    const good = fakeGithub({ Search: searchHandler({}) });
    expect((await read(good.run)).gaps).toEqual(noGaps);

    const failing =
      (text: string): Handler =>
      (variables) => {
        if (String(variables.q).includes(text)) throw new GithubError("unavailable");
        return searchPage([]);
      };
    const noMerged = fakeGithub({ Search: failing("is:merged") });
    expect((await read(noMerged.run)).gaps).toEqual({ ...noGaps, finished: true });
    const noAssigned = fakeGithub({ Search: failing("is:open assignee:") });
    expect((await read(noAssigned.run)).gaps).toEqual({ ...noGaps, open: true });

    const noLinks = fakeGithub({
      Search: searchHandler({ "is:merged": [{ ...openPr, state: "MERGED", body: "Fixes #5" }] }),
      PerRepo: () => {
        throw new GithubError("unavailable");
      },
    });
    expect((await read(noLinks.run)).gaps).toEqual({ ...noGaps, links: true });
  });

  test("stops asking after a rate limit", async () => {
    let sent = 0;
    const { run } = fakeGithub({
      Search: searchHandler({
        "is:pr is:open": Array.from({ length: 100 }, (_, i) => rawListItem("PullRequest", i + 1)),
      }),
      Details: () => {
        sent++;
        throw new GithubError("rate-limited", NOW);
      },
    });
    const { items, warnings } = await load(run);
    expect(items).toHaveLength(100);
    expect(warnings).toContain("GitHub asked us to slow down. The rest will load a bit later.");
    // Only the requests already on their way, not all ten batches.
    expect(sent).toBeLessThanOrEqual(4);
  });

  test.each(["rate-limited", "unauthorized", "unavailable"] as const)(
    "throws when nothing loads: %s",
    async (kind) => {
      const { run } = fakeGithub({
        Search: () => {
          throw new GithubError(kind);
        },
      });
      await expect(load(run)).rejects.toMatchObject({ kind });
    },
  );

  test("throws when the sign-in stops working halfway", async () => {
    const { run } = fakeGithub({
      Search: searchHandler({ "is:pr is:open": [openPr] }),
      Details: () => {
        throw new GithubError("unauthorized");
      },
    });
    await expect(load(run)).rejects.toMatchObject({ kind: "unauthorized" });
  });
});

test("asks again when GitHub has not worked out conflicts yet", async () => {
  const answers = ["UNKNOWN", "CONFLICTING"];
  const { run, calls } = fakeGithub({
    Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
    Details: detailsHandler(rawPr(1, { mergeable: "UNKNOWN" })),
    Mergeable: () => ({ data: { nodes: [{ id: "PullRequest-1", mergeable: answers.shift() }] } }),
  });
  const { items } = await load(run);
  expect(items[0].pr!.mergeable).toBe("conflict");
  expect(calls.filter((name) => name === "Mergeable")).toHaveLength(2);
});

test("reads 'Fixes #5' from the text and links both ways", async () => {
  const { run } = fakeGithub({
    Search: searchHandler({
      "is:pr is:open": [rawListItem("PullRequest", 1, { body: "Fixes #5 and fixes #404" })],
      "is:issue is:open assignee": [rawListItem("Issue", 5, { assignees: nodes({ login: ME }) })],
    }),
    Details: detailsHandler(rawPr(1), rawIssue(5)),
    PerRepo: (variables, query) =>
      query.includes("issue(number") ? { data: { r0: { issue: rawLinked(5) } } } : { data: {} },
  });
  const { items } = await load(run);
  expect(items[0].pr!.closesIssues.map((issue) => issue.id)).toEqual(["example/app#5"]);
  expect(items[1].issue!.linkedPullRequests.map((pr) => pr.id)).toEqual(["example/app#1"]);
});

describe("a failing check compared with the default branch", () => {
  const failing = rawRun("test", { conclusion: "FAILURE" });
  const running = rawRun("test", { status: "IN_PROGRESS", conclusion: null });

  /** `commits` is newest first. null means the default branch could not be read. */
  async function failsThere(commits: (RawRollup | null)[] | null) {
    const { run } = fakeGithub({
      Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
      Details: detailsHandler(rawPr(1, {}, { statusCheckRollup: rollup(failing) })),
      PerRepo: (variables, query) => {
        if (!query.includes("defaultBranchRef")) return { data: {} };
        if (!commits) throw new GithubError("unavailable");
        const history = nodes(...commits.map((statusCheckRollup) => ({ statusCheckRollup })));
        return { data: { r0: { defaultBranchRef: { target: { history } } } } };
      },
    });
    return (await load(run)).items[0].pr!.checks[0].failsOnDefaultBranch;
  }

  test("the newest finished result counts", async () => {
    expect(await failsThere([rollup(running), rollup(failing)])).toBe(true);
    expect(await failsThere([rollup(rawRun("test")), rollup(failing)])).toBe(false);
  });

  test("a check that never runs there is not failing there", async () => {
    expect(await failsThere([rollup(rawRun("deploy"))])).toBe(false);
    expect(await failsThere([null])).toBe(false);
  });

  test("we cannot tell when the list of checks there was cut off", async () => {
    const cut = rollup(rawRun("deploy"));
    cut.contexts.pageInfo = { hasNextPage: true, endCursor: "next" };
    expect(await failsThere([cut])).toBeNull();
    // Its own result was in the part we read, so that still counts.
    cut.contexts.nodes.push(failing);
    expect(await failsThere([cut])).toBe(true);
  });

  test("we cannot tell if it is still running there or the branch is unreadable", async () => {
    expect(await failsThere([rollup(running)])).toBeNull();
    expect(await failsThere(null)).toBeNull();
  });
});

test("reads further pages of checks", async () => {
  const first = rollup(rawRun("a"));
  first.contexts.pageInfo = { hasNextPage: true, endCursor: "next" };
  const { run } = fakeGithub({
    Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
    Details: detailsHandler(rawPr(1, {}, { statusCheckRollup: first })),
    MoreChecks: () => ({
      data: { node: rawPr(1, {}, { statusCheckRollup: rollup(rawRun("b")) }) },
    }),
  });
  expect((await load(run)).items[0].pr!.checks.map((c) => c.name)).toEqual(["a", "b"]);
});

describe("review threads", () => {
  const thread = (id: string) => ({
    id,
    isResolved: false,
    isOutdated: false,
    path: "a.ts",
    comments: nodes<never>(),
  });
  const olderThreads = { ...lastPage, hasPreviousPage: true, startCursor: "older" };
  const github = (MoreThreads: Handler) =>
    fakeGithub({
      Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
      Details: detailsHandler(
        rawPr(1, { reviewThreads: { ...nodes(thread("new")), pageInfo: olderThreads } }),
      ),
      MoreThreads,
    });

  test("reads older pages, oldest first", async () => {
    const reviewThreads = { ...nodes(thread("old")), pageInfo: lastPage };
    const { run } = github(() => ({ data: { node: { reviewThreads } } }));
    const [item] = (await load(run)).items;
    expect(item.pr!.threads.map((t) => t.id)).toEqual(["old", "new"]);
    expect(item.detail).toBe("full");
  });

  test("an item is partial when older threads are missing", async () => {
    const failing = github(() => {
      throw new GithubError("unavailable");
    });
    expect((await load(failing.run)).items[0].detail).toBe("partial");

    const reviewThreads = { ...nodes(thread("old")), pageInfo: olderThreads };
    const endless = github(() => ({ data: { node: { reviewThreads } } }));
    expect((await load(endless.run)).items[0].detail).toBe("partial");
  });
});

describe("who is signed in", () => {
  const viewer = { login: ME, databaseId: 42, avatarUrl: "new.png" };

  test("reads the current login and picture", async () => {
    const { run } = fakeGithub({ Viewer: () => ({ data: { viewer } }) });
    expect(await readViewer(run, 42)).toEqual({ login: ME, avatarUrl: "new.png" });
  });

  test("refuses a token that belongs to someone else", async () => {
    const { run } = fakeGithub({ Viewer: () => ({ data: { viewer } }) });
    await expect(readViewer(run, 7)).rejects.toMatchObject({ kind: "unauthorized" });
  });

  test("does not guess when GitHub does not say", async () => {
    const { run } = fakeGithub({});
    await expect(readViewer(run, 42)).rejects.toMatchObject({ kind: "unavailable" });
  });
});

describe("reading only changes", () => {
  test("limits finished work by date and always reads all open work", async () => {
    const seen: string[] = [];
    const { run } = fakeGithub({
      Search: ({ q }) => {
        seen.push(String(q));
        return searchPage([]);
      },
    });
    const { mode } = await read(run, { since: "2027-01-19T08:00:00.000Z" });
    expect(mode).toBe("changes");
    const limited = seen.filter((q) => q.includes("updated:>=2027-01-19T08:00:00Z"));
    expect(limited).toHaveLength(4);
    expect(limited.every((q) => q.includes("is:merged") || q.includes("is:closed"))).toBe(true);
    expect(seen.filter((q) => q.includes("is:open"))).toHaveLength(5);
  });

  test("reads the details of open items that did not change", async () => {
    const { run } = fakeGithub({
      Search: searchHandler({ "is:pr is:open": [rawListItem("PullRequest", 1)] }),
      Details: detailsHandler(rawPr(1, {}, { statusCheckRollup: rollup(rawRun("a")) })),
    });
    const { data } = await read(run, { since: NOW });
    expect(data.items[0].detail).toBe("full");
  });
});

test("tells the counts early, then exactly", async () => {
  const mine = rawListItem("Issue", 2, { assignees: nodes({ login: ME }) });
  const { run } = fakeGithub({
    Search: ({ q, after }) => {
      const text = String(q);
      if (text.includes("is:merged")) {
        const page = Array.from({ length: 50 }, (_, i) =>
          rawListItem("PullRequest", i + (after ? 150 : 100), { state: "MERGED" }),
        );
        return after ? searchPage(page.slice(0, 20), 70) : searchPage(page, 70, "next");
      }
      // Found by two searches, but it is one issue.
      if (text.includes("is:open author") || text.includes("is:open assignee")) {
        return searchPage(text.includes("is:issue") ? [mine] : []);
      }
      // Issues I only commented on are not my open work.
      return searchPage(text.includes("commenter:") ? [rawListItem("Issue", 3)] : []);
    },
  });
  const seen: unknown[] = [];
  await read(run, { onProgress: (progress) => seen.push(progress) });
  expect(seen).toEqual([
    { open: 1, finished: 70 },
    { open: 1, finished: 70 },
  ]);
});

describe("an outage that starts after the searches", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("ends by the deadline and still returns the list", async () => {
    vi.useFakeTimers({ now: new Date(NOW) });
    const search = searchHandler({
      "is:pr is:open": Array.from({ length: 50 }, (_, i) => rawListItem("PullRequest", i + 1)),
    });
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body));
      if (query.includes("query Search")) return Response.json(search(variables, query));
      // GitHub gives up after 10 seconds.
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      return new Response("", { status: 504 });
    });

    const started = Date.now();
    let finishedAfter = 0;
    const run = createRunner("fake-token", { deadline: started + 45_000 });
    const loading = load(run).then((work) => {
      finishedAfter = Date.now() - started;
      return work;
    });
    await vi.advanceTimersByTimeAsync(200_000);
    const { items, warnings } = await loading;
    expect(items).toHaveLength(50);
    expect(warnings).toEqual(["We could not load everything about 50 items."]);
    expect(finishedAfter).toBeLessThanOrEqual(56_000);
  });
});
