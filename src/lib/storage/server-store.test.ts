import { afterEach, describe, expect, it, vi } from "vitest";
import { serverStore } from "./server-store";
import { samplePreferences } from "./test-helpers";
import { ChangedElsewhereError, DifferentAccountError, LOGIN_HEADER } from "./types";

function stubFetch(respond: () => Response) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    respond(),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("serverStore", () => {
  it("loads preferences, or null when nothing is saved", async () => {
    stubFetch(() => Response.json({ ok: true, preferences: samplePreferences, revision: "r1" }));
    expect(await serverStore("sam").load()).toEqual({
      preferences: samplePreferences,
      revision: "r1",
    });
    stubFetch(() => Response.json({ ok: true, preferences: null, revision: null }));
    expect(await serverStore("sam").load()).toEqual({ preferences: null, revision: null });
  });

  it("says whose page it is with every request", async () => {
    const fetchMock = stubFetch(() => Response.json({ ok: true }));
    const store = serverStore("sam");
    await store.load();
    await store.save(samplePreferences, "r2", ["r1"]);
    await store.clear();
    const logins = fetchMock.mock.calls.map(([, init]) =>
      new Headers(init.headers).get(LOGIN_HEADER),
    );
    expect(logins).toEqual(["sam", "sam", "sam"]);
  });

  it("tells the two kinds of conflict apart", async () => {
    stubFetch(() => Response.json({ error: "different-account" }, { status: 409 }));
    await expect(serverStore("sam").load()).rejects.toThrow(DifferentAccountError);

    const current = { preferences: samplePreferences, revision: "r5" };
    stubFetch(() => Response.json({ error: "changed-elsewhere", ...current }, { status: 409 }));
    const save = serverStore("sam").save(samplePreferences, "r2", ["r1"]);
    await expect(save).rejects.toThrow(ChangedElsewhereError);
    await expect(save).rejects.toMatchObject({ current });
  });

  it("uses keepalive only when the body is small enough", async () => {
    const fetchMock = stubFetch(() => Response.json({ ok: true }));
    const store = serverStore("sam");
    await store.save(samplePreferences, "r2", ["r1"]);
    const notMyTurn = Object.fromEntries(
      Array.from({ length: 2000 }, (_, n) => [`acme/app#${n}`, "2027-01-02T10:00:00Z"]),
    );
    await store.save({ ...samplePreferences, notMyTurn }, "r3", ["r2"]);
    expect(fetchMock.mock.calls.map(([, init]) => init.keepalive)).toEqual([true, false]);
  });

  it("rejects when the server says no", async () => {
    stubFetch(() => Response.json({ ok: false }, { status: 503 }));
    await expect(serverStore("sam").load()).rejects.toThrow();
    await expect(serverStore("sam").save(samplePreferences, "r2", ["r1"])).rejects.toThrow();
    await expect(serverStore("sam").clear()).rejects.toThrow();
  });
});
