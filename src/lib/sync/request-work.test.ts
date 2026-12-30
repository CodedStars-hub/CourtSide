import { afterEach, describe, expect, test, vi } from "vitest";
import { makePr } from "@/fixtures/builders";
import { readAnswer, requestWork } from "./request-work";
import { workData } from "./test-helpers";

const line = (event: unknown) => `${JSON.stringify(event)}\n`;
const result = {
  type: "result",
  mode: "full",
  data: workData([makePr({ title: "Fix “déjà vu” 🎾" })]),
};
const progress = { type: "progress", open: 17, finished: 100 };

/** A body that arrives in pieces of `size` bytes. */
function pieces(text: string, size: number): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size));
      controller.close();
    },
  });
}

test.each([1, 7, 64, 1_000_000])("reads lines cut every %i bytes", async (size) => {
  const onProgress = vi.fn();
  const answer = await readAnswer(pieces(line(progress) + "\n" + line(result), size), onProgress);
  expect(onProgress.mock.calls).toEqual([[{ open: 17, finished: 100 }]]);
  expect(answer).toMatchObject({ ok: true, mode: "full", data: result.data });
});

test("the last line needs no line break", async () => {
  const answer = await readAnswer(pieces(JSON.stringify(result), 50), () => {});
  expect(answer.ok).toBe(true);
});

test("reads 1,000 items in small pieces", async () => {
  const items = Array.from({ length: 1_000 }, (_, i) => makePr({ number: i + 1 }));
  const text = line({ ...result, data: workData(items) });
  const answer = await readAnswer(pieces(text, 16_384), () => {});
  expect(answer.ok && answer.data.items).toHaveLength(1_000);
});

test("passes on an error event", async () => {
  const error = { type: "error", error: "rate-limited", retryAt: "2027-01-20T12:30:00Z" };
  expect(await readAnswer(pieces(line(progress) + line(error), 9), () => {})).toEqual({
    ok: false,
    error: "rate-limited",
    retryAt: "2027-01-20T12:30:00Z",
  });
});

describe("requestWork", () => {
  afterEach(() => vi.unstubAllGlobals());
  const down = { ok: false, error: "github-down" };
  const ask = (answer: () => Response | Promise<Response>, since: string | null = null) => {
    const fetchMock = vi.fn(async () => answer());
    vi.stubGlobal("fetch", fetchMock);
    const { signal } = new AbortController();
    return { fetchMock, answer: requestWork(since, { signal, onProgress: () => {} }) };
  };

  test("sends the time to continue from", async () => {
    const asked = ask(() => new Response(line(result)), "2027-01-20T10:00:00.000Z");
    expect((await asked.answer).ok).toBe(true);
    expect(asked.fetchMock).toHaveBeenCalledWith(
      "/api/work?since=2027-01-20T10%3A00%3A00.000Z",
      expect.anything(),
    );
  });

  test("understands a refused request", async () => {
    const refused = { ok: false, error: "signed-out" };
    expect(await ask(() => Response.json(refused, { status: 401 })).answer).toEqual(refused);
  });

  test.each([
    ["a cut stream", () => new Response(line(progress) + line(result).slice(0, 200))],
    ["a stream without a result", () => new Response(line(progress))],
    ["damaged data", () => new Response(line({ ...result, data: { items: [{}] } }))],
    ["an error page", () => new Response("<html>", { status: 500 })],
    ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("%s counts as a failure", async (_name, answer) => {
    expect(await ask(answer).answer).toEqual(down);
  });
});
