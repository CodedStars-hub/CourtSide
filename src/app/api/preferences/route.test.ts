import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { users } from "@/lib/storage/db/schema";
import { createTestDatabase, samplePreferences } from "@/lib/storage/test-helpers";
import { LOGIN_HEADER } from "@/lib/storage/types";
import { DELETE, GET, PUT } from "./route";

const mocks = vi.hoisted(() => ({
  session: {} as { token?: string; login?: string; userId?: number },
  getDatabase: vi.fn(),
  isDatabaseConfigured: vi.fn(),
}));
vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/session")>()),
  getSession: async () => mocks.session,
}));
vi.mock("@/lib/storage/db/client", () => ({
  getDatabase: mocks.getDatabase,
  isDatabaseConfigured: mocks.isDatabaseConfigured,
}));

let database: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.client.close());
beforeEach(async () => {
  await database.db.delete(users);
  mocks.session = { token: "synthetic", login: "sam", userId: 101 };
  mocks.getDatabase.mockReturnValue(database.db);
  mocks.isDatabaseConfigured.mockReturnValue(true);
  vi.stubEnv("APP_URL", "https://courtside.example");
});

const REVISION = "a".repeat(32);

const validBody = JSON.stringify({
  revision: REVISION,
  replaces: [null],
  preferences: samplePreferences,
});

function request(
  method: string,
  body?: string,
  origin: string | null = "http://localhost:3000",
  login = "Sam",
) {
  return new Request("http://localhost:3000/api/preferences", {
    method,
    body,
    headers: { [LOGIN_HEADER]: login, ...(origin && { Origin: origin }) },
  });
}

describe("/api/preferences", () => {
  it("saves, loads and deletes", async () => {
    expect((await PUT(request("PUT", validBody))).status).toBe(200);
    const loaded = await GET(request("GET"));
    expect(loaded.headers.get("Cache-Control")).toBe("no-store");
    expect(await loaded.json()).toEqual({
      ok: true,
      preferences: samplePreferences,
      revision: REVISION,
    });
    expect((await DELETE(request("DELETE"))).status).toBe(200);
    expect(await (await GET(request("GET"))).json()).toEqual({
      ok: true,
      preferences: null,
      revision: null,
    });
  });

  it("never shares data between two user ids, even with the same login", async () => {
    await PUT(request("PUT", validBody));

    mocks.session = { token: "synthetic", login: "sam", userId: 102 };
    expect(await (await GET(request("GET"))).json()).toEqual({
      ok: true,
      preferences: null,
      revision: null,
    });
    await DELETE(request("DELETE"));

    mocks.session = { token: "synthetic", login: "renamed-sam", userId: 101 };
    expect(await (await GET(request("GET", undefined, null, "renamed-sam"))).json()).toEqual({
      ok: true,
      preferences: samplePreferences,
      revision: REVISION,
    });
  });

  it("answers 409 to a page opened for another account, and changes nothing", async () => {
    await PUT(request("PUT", validBody));
    const origin = "http://localhost:3000";
    const noLogin = new Request("http://localhost:3000/api/preferences");
    const responses = [
      await GET(noLogin),
      await GET(request("GET", undefined, origin, "alex")),
      await PUT(request("PUT", validBody, origin, "alex")),
      await DELETE(request("DELETE", undefined, origin, "alex")),
    ];
    for (const response of responses) {
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ ok: false, error: "different-account" });
    }
    expect(await (await GET(request("GET"))).json()).toMatchObject({ revision: REVISION });
  });

  it("answers 409 with the current copy when it changed elsewhere", async () => {
    await PUT(request("PUT", validBody));
    const stale = validBody.replace(REVISION, "b".repeat(32));
    const response = await PUT(request("PUT", stale));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      ok: false,
      error: "changed-elsewhere",
      preferences: samplePreferences,
      revision: REVISION,
    });
  });

  it("answers 401 to a session from before user ids were stored", async () => {
    mocks.session = { token: "synthetic", login: "sam" };
    expect((await GET(request("GET"))).status).toBe(401);
  });

  it("answers 401 when signed out", async () => {
    mocks.session = {};
    const responses = [
      await GET(request("GET")),
      await PUT(request("PUT", validBody)),
      await DELETE(request("DELETE")),
    ];
    expect(responses.map((response) => response.status)).toEqual([401, 401, 401]);
  });

  it("answers 404 without a database", async () => {
    mocks.isDatabaseConfigured.mockReturnValue(false);
    const response = await GET(request("GET"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ ok: false, error: "no-database" });
  });

  it.each([null, "https://evil.example", "null"])(
    "refuses writes from origin %s",
    async (origin) => {
      expect((await PUT(request("PUT", validBody, origin))).status).toBe(403);
      expect((await DELETE(request("DELETE", undefined, origin))).status).toBe(403);
    },
  );

  it("accepts the public address when behind a proxy", async () => {
    const response = await PUT(request("PUT", validBody, "https://courtside.example"));
    expect(response.status).toBe(200);
  });

  it.each(["", "{not json", "{}", validBody.replace('"followUpDays":{', '"followUpDays":{"":0,')])(
    "refuses an invalid body",
    async (body) => {
      expect((await PUT(request("PUT", body))).status).toBe(400);
    },
  );

  it("refuses a very large body", async () => {
    expect((await PUT(request("PUT", "x".repeat(1_000_001)))).status).toBe(413);
  });

  it("hides the details when the database fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getDatabase.mockImplementation(() => {
      throw new Error("password=secret");
    });
    const response = await GET(request("GET"));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("secret");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });
});
