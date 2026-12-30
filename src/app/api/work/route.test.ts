import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  ME,
  rawListItem,
  rawPr,
  searchHandler,
  searchPage,
  type Handler,
} from "@/lib/github/test-helpers";
import type { SyncEvent } from "@/lib/sync/events";
import { GET } from "./route";

const session = {
  token: "fake-token",
  userId: 42,
  login: ME,
  avatarUrl: "a.png",
  save: vi.fn(),
  destroy: vi.fn(),
};
vi.mock("@/lib/auth/session", () => ({
  getSession: async () => session,
  isSignedIn: () => true,
}));

const NOW = "2027-01-20T12:00:00.000Z";
/** The queries sent to the pretend GitHub, by name. */
let sent: { name: string; variables: Record<string, unknown> }[];

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW), toFake: ["Date"] });
  vi.clearAllMocks();
  sent = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const viewer = { login: ME, databaseId: 42, avatarUrl: "a.png" };

function github(handlers: Record<string, Handler | (() => Promise<Response> | Response)>) {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    const name = query.match(/query (\w+)/)![1];
    sent.push({ name, variables });
    const handler = handlers[name] ?? (name === "Viewer" ? () => ({ data: { viewer } }) : null);
    const answer = await (handler as Handler)?.(variables, query);
    return answer instanceof Response ? answer : Response.json(answer ?? { data: {} });
  });
}

const ask = (query = "") => GET(new Request(`http://localhost:3000/api/work${query}`));
async function eventsOf(response: Response): Promise<SyncEvent[]> {
  const text = await response.text();
  expect(text.endsWith("\n")).toBe(true);
  return text
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line));
}
const nothing: Handler = () => searchPage([]);

test("streams the counts, then the work", async () => {
  github({
    Search: searchHandler({
      "is:pr is:open": [rawListItem("PullRequest", 1)],
      "is:merged": [rawListItem("PullRequest", 2, { state: "MERGED" })],
    }),
    Details: () => ({ data: { nodes: [rawPr(1)] } }),
  });
  const response = await ask();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/x-ndjson");
  expect(response.headers.get("cache-control")).toBe("private, no-store");

  const events = await eventsOf(response);
  expect(events[0]).toEqual({ type: "progress", open: 1, finished: 1 });
  expect(events.at(-1)).toMatchObject({
    type: "result",
    mode: "full",
    data: { me: { login: ME }, items: [{ number: 1 }, { number: 2 }] },
  });
});

describe("problems before the stream are normal answers", () => {
  test.each([
    [new Response("{}", { status: 401 }), 401, "signed-out"],
    [new Response("{}", { status: 429, headers: { "retry-after": "60" } }), 429, "rate-limited"],
    [Response.json({ data: { viewer: null } }), 502, "github-down"],
    [Response.json({ data: { viewer: { ...viewer, databaseId: 7 } } }), 401, "signed-out"],
  ] as const)("%#", async (answer, status, error) => {
    github({ Viewer: () => answer.clone() });
    const response = await ask();
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ ok: false, error });
    expect(session.destroy).toHaveBeenCalledTimes(error === "signed-out" ? 1 : 0);
    expect(sent.map(({ name }) => name)).toEqual(["Viewer"]);
  });
});

test("a problem during the stream becomes its last event", async () => {
  github({
    Search: () => new Response("{}", { status: 429, headers: { "retry-after": "60" } }),
  });
  expect((await eventsOf(await ask())).at(-1)).toEqual({
    type: "error",
    error: "rate-limited",
    retryAt: "2027-01-20T12:01:00.000Z",
  });
});

describe("since", () => {
  const modeFor = async (since: string) => {
    github({ Search: nothing });
    const events = await eventsOf(await ask(`?since=${encodeURIComponent(since)}`));
    return events.at(-1);
  };

  test("reads changes, with five minutes of overlap", async () => {
    expect(await modeFor("2027-01-20T10:00:00.000Z")).toMatchObject({ mode: "changes" });
    const queries = sent.map(({ variables }) => String(variables.q));
    expect(queries.filter((q) => q.includes("updated:>=2027-01-20T09:55:00Z"))).toHaveLength(4);
  });

  test.each(["", "yesterday", "2027-01-13T11:59:59.000Z", "2027-01-20T12:00:01.000Z"])(
    "reads everything for %j",
    async (since) => {
      expect(await modeFor(since)).toMatchObject({ mode: "full" });
      expect(sent.some(({ variables }) => String(variables.q).includes("updated:"))).toBe(false);
    },
  );
});

test("two requests share nothing: each one asks GitHub again", async () => {
  github({ Search: nothing });
  await (await ask()).text();
  const first = sent.length;
  await (await ask()).text();
  expect(sent).toHaveLength(first * 2);
});

test("stops asking GitHub when the browser goes away", async () => {
  let answerSearch = () => {};
  const waiting = new Promise<void>((resolve) => (answerSearch = resolve));
  github({
    Search: async () => {
      await waiting;
      return Response.json(searchPage([rawListItem("PullRequest", 1)]));
    },
  });
  const response = await ask();
  await response.body!.cancel();
  answerSearch();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(sent.some(({ name }) => name === "Details")).toBe(false);
});
