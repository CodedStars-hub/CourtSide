import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as callback } from "@/app/api/auth/callback/route";
import { GET as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as work } from "@/app/api/work/route";
import { workCache } from "@/lib/github/work-service";
import { getAuthEnv } from "./env";
import { codeChallenge } from "./oauth";
import { getSession, getViewer } from "./session";

/** A pretend browser cookie jar, used in place of Next's cookies(). */
const jar = new Map<string, { value: string; options: Record<string, unknown> }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
    set: (name: string, value: string, options: Record<string, unknown>) =>
      options.maxAge === 0 ? jar.delete(name) : jar.set(name, { value, options }),
  }),
}));

const fetchMock = vi.fn<typeof fetch>();
const ENV = {
  GITHUB_CLIENT_ID: "client-id",
  GITHUB_CLIENT_SECRET: "client-secret",
  SESSION_SECRET: "x".repeat(32),
  APP_URL: "http://localhost:3000",
};

beforeEach(() => {
  jar.clear();
  workCache.forget(42);
  for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const location = (response: Response) => response.headers.get("location");
const returnFromGithub = (query: Record<string, string>) =>
  callback(new Request(`http://localhost:3000/api/auth/callback?${new URLSearchParams(query)}`));

async function startSignIn() {
  return new URL(location(await login())!).searchParams;
}

async function signIn() {
  const sent = await startSignIn();
  fetchMock
    .mockResolvedValueOnce(Response.json({ access_token: "fake-token", scope: "" }))
    .mockResolvedValueOnce(Response.json({ id: 42, login: "octo-student", avatar_url: "a.png" }));
  return { sent, response: await returnFromGithub({ code: "abc", state: sent.get("state")! }) };
}

test("env is optional, and a short secret counts as not configured", () => {
  expect(getAuthEnv({})).toBeNull();
  expect(getAuthEnv({ ...ENV, SESSION_SECRET: "short" })).toBeNull();
  expect(getAuthEnv({ ...ENV, APP_URL: "https://app.test/" })?.appUrl).toBe("https://app.test");
});

test("without env, sign-in says so and nothing crashes", async () => {
  vi.stubEnv("GITHUB_CLIENT_ID", "");
  expect(location(await login())).toBe("/?error=not-configured");
  expect(await getViewer()).toBeNull();
  expect((await work(new Request("http://localhost:3000/api/work"))).status).toBe(401);
});

test("asks GitHub for no scopes, with state and PKCE", async () => {
  const sent = await startSignIn();
  expect(sent.has("scope")).toBe(false);
  expect(sent.get("state")!.length).toBeGreaterThan(40);
  expect(sent.get("code_challenge")).toHaveLength(43);
  expect(sent.get("code_challenge_method")).toBe("S256");
  expect(sent.get("redirect_uri")).toBe("http://localhost:3000/api/auth/callback");
});

test("signs in, and keeps the token encrypted and away from pages", async () => {
  const { sent, response } = await signIn();
  expect(location(response)).toBe("/needs-you");

  const exchange = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(codeChallenge(exchange.code_verifier)).toBe(sent.get("code_challenge"));

  expect([...jar.keys()]).toEqual(["courtside_session"]);
  const cookie = jar.get("courtside_session")!;
  expect(cookie.value).not.toContain("fake-token");
  expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: "lax", secure: false });
  expect((await getSession())?.userId).toBe(42);
  expect(await getViewer()).toEqual({ login: "octo-student", avatarUrl: "a.png" });
});

test("the cookie is secure on https", async () => {
  vi.stubEnv("APP_URL", "https://app.test");
  await startSignIn();
  expect(jar.get("courtside_sign_in")!.options.secure).toBe(true);
});

test("refuses a wrong, missing or reused state", async () => {
  const state = (await startSignIn()).get("state")!;
  expect(location(await returnFromGithub({ code: "abc", state: "wrong" }))).toBe(
    "/?error=sign-in-failed",
  );
  // The failed try used up the attempt.
  expect(location(await returnFromGithub({ code: "abc", state }))).toBe("/?error=sign-in-failed");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("says when the person pressed Cancel on GitHub", async () => {
  const state = (await startSignIn()).get("state")!;
  const response = await returnFromGithub({ error: "access_denied", state });
  expect(location(response)).toBe("/?error=access-denied");
});

test("a refused code does not sign anyone in", async () => {
  const state = (await startSignIn()).get("state")!;
  fetchMock.mockResolvedValueOnce(Response.json({ error: "bad_verification_code" }));
  expect(location(await returnFromGithub({ code: "old", state }))).toBe("/?error=sign-in-failed");
  expect(await getViewer()).toBeNull();
});

test("a session without a user id counts as signed out", async () => {
  const session = (await getSession())!;
  Object.assign(session, { token: "fake-token", login: "octo-student" });
  await session.save();
  expect(await getViewer()).toBeNull();
  expect((await work(new Request("http://localhost:3000/api/work"))).status).toBe(401);
});

test("signs out only from the app itself", async () => {
  await signIn();
  const post = (origin?: string) =>
    logout(
      new Request("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: origin ? { origin } : {},
      }),
    );
  expect((await post("https://evil.test")).status).toBe(403);
  expect((await post()).status).toBe(403);
  expect(await getViewer()).not.toBeNull();

  const response = await post("http://localhost:3000");
  expect([response.status, location(response)]).toEqual([303, "/"]);
  expect(await getViewer()).toBeNull();
});

test("the work route is private, and a refused token ends the session", async () => {
  await signIn();
  fetchMock.mockImplementation(async () => new Response("{}", { status: 401 }));
  const response = await work(new Request("http://localhost:3000/api/work?refresh=1"));
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({ ok: false, error: "signed-out" });
  expect(await getViewer()).toBeNull();
});

/** Answers GitHub's API for an account with no work, under the given name and id. */
function githubSays(login: string, databaseId = 42) {
  fetchMock.mockImplementation(async (_url, init) => {
    const { query } = JSON.parse(String(init?.body));
    const viewer = { login, databaseId, avatarUrl: "a.png" };
    const search = {
      issueCount: 0,
      pageInfo: { hasNextPage: false, endCursor: null },
      nodes: [],
    };
    return Response.json({ data: query.includes("query Viewer") ? { viewer } : { search } });
  });
}
const askForWork = async () => (await work(new Request("http://localhost:3000/api/work"))).json();

test("a rename on GitHub updates the cookie in the same answer", async () => {
  await signIn();
  githubSays("new-name");
  expect((await askForWork()).data.me.login).toBe("new-name");
  expect(await getViewer()).toEqual({ login: "new-name", avatarUrl: "a.png" });
  expect((await getSession())?.token).toBe("fake-token");
});

test("remembered data under an old name never replaces a newer name", async () => {
  await signIn();
  githubSays("old-name");
  await askForWork();
  const session = (await getSession())!;
  session.login = "newest-name";
  await session.save();
  githubSays("newest-name");
  expect((await askForWork()).data.me.login).toBe("newest-name");
  expect((await getViewer())?.login).toBe("newest-name");
});

test("a token of another account ends the session", async () => {
  await signIn();
  githubSays("someone-else", 7);
  expect(await askForWork()).toEqual({ ok: false, error: "signed-out" });
  expect(await getViewer()).toBeNull();
});
