import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createRunner } from "./client";

const NOW = "2027-01-20T12:00:00.000Z";
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });
const run = () => createRunner("fake-token")("query A { a }", {});

test("returns data together with partial errors", async () => {
  fetchMock.mockResolvedValue(json({ data: { a: 1 }, errors: [{ message: "part" }] }));
  expect(await run()).toEqual({ data: { a: 1 }, errors: [{ message: "part" }] });
});

test("401 means signed out, with no retry", async () => {
  fetchMock.mockResolvedValue(json({ message: "Bad credentials" }, 401));
  await expect(run()).rejects.toMatchObject({ kind: "unauthorized" });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("the hourly limit answers 200 and says when it resets", async () => {
  const reset = Date.parse("2027-01-20T12:30:00Z") / 1000;
  fetchMock.mockResolvedValue(
    json({ errors: [{ type: "RATE_LIMITED", message: "limit" }] }, 200, {
      "x-ratelimit-remaining": "0",
      "x-ratelimit-reset": String(reset),
    }),
  );
  await expect(run()).rejects.toMatchObject({
    kind: "rate-limited",
    retryAt: "2027-01-20T12:30:00.000Z",
  });
});

test("secondary limits use retry-after, or one minute", async () => {
  fetchMock.mockResolvedValueOnce(json({ message: "Slow down" }, 403, { "retry-after": "30" }));
  await expect(run()).rejects.toMatchObject({ retryAt: "2027-01-20T12:00:30.000Z" });
  fetchMock.mockResolvedValueOnce(
    json({ message: "You have exceeded a secondary rate limit" }, 403),
  );
  await expect(run()).rejects.toMatchObject({ retryAt: "2027-01-20T12:01:00.000Z" });
});

test("tries once more after a short outage or timeout", async () => {
  fetchMock.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(json({ data: {} }));
  const result = run();
  await vi.runAllTimersAsync();
  expect(await result).toMatchObject({ data: {} });

  fetchMock.mockImplementation(async () => new Response("<html>", { status: 502 }));
  const failure = expect(run()).rejects.toMatchObject({ kind: "unavailable" });
  await vi.runAllTimersAsync();
  await failure;
  expect(fetchMock).toHaveBeenCalledTimes(4);
});

test("does not repeat a query that the caller will split", async () => {
  fetchMock.mockImplementation(async () => new Response("<html>", { status: 502 }));
  const result = createRunner("fake-token")("query A { a }", {}, { retry: false });
  await expect(result).rejects.toMatchObject({ kind: "unavailable" });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test("after the deadline it fails at once, without asking GitHub", async () => {
  let time = 0;
  fetchMock.mockImplementation(async () => json({ data: {} }));
  const limited = createRunner("fake-token", { deadline: 45_000, clock: () => time });
  await limited("query A { a }", {});
  time = 45_000;
  await expect(limited("query A { a }", {})).rejects.toMatchObject({ kind: "unavailable" });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
