import type { Failure, Progress, SyncEvent, WorkResult } from "./events";
import { isWorkData } from "./saved-work";

/** A little longer than the server's own limit, so a dead connection cannot block other tabs. */
const TIMEOUT_MS = 70_000;
const GITHUB_DOWN: Failure = { ok: false, error: "github-down" };
const ERRORS = ["signed-out", "rate-limited", "github-down"];

export type WorkAnswer = ({ ok: true } & WorkResult) | Failure;

export interface RequestOptions {
  signal: AbortSignal;
  onProgress: (progress: Progress) => void;
}

/** Asks our server for the work. Never throws: a stopped request counts as a failure. */
export async function requestWork(
  since: string | null,
  { signal, onProgress }: RequestOptions,
): Promise<WorkAnswer> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  signal.addEventListener("abort", abort);
  const timer = setTimeout(abort, TIMEOUT_MS);
  try {
    if (signal.aborted) return GITHUB_DOWN;
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    const response = await fetch(`/api/work${query}`, { cache: "no-store", signal: stop.signal });
    if (!response.ok || !response.body) return toFailure(await response.json());
    return await readAnswer(response.body, onProgress);
  } catch {
    return GITHUB_DOWN;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

/** Reads events until the result. A stream that ends without one was cut off. */
export async function readAnswer(
  body: ReadableStream<Uint8Array>,
  onProgress: (progress: Progress) => void,
): Promise<WorkAnswer> {
  for await (const line of readLines(body)) {
    const event = JSON.parse(line) as SyncEvent;
    if (event.type === "progress") onProgress({ open: event.open, finished: event.finished });
    if (event.type === "error") return toFailure(event);
    if (event.type === "result") {
      const { mode, data, gaps } = event;
      return isWorkData(data) ? { ok: true, mode, data, gaps } : GITHUB_DOWN;
    }
  }
  return GITHUB_DOWN;
}

/** The network can cut the text anywhere, also inside a letter. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  // Pieces are joined only at the end of a line, because one line can be megabytes long.
  let pieces: string[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    const [first, ...rest] = decoder.decode(value, { stream: !done }).split("\n");
    pieces.push(first);
    for (const next of rest) {
      const line = pieces.join("");
      if (line.trim()) yield line;
      pieces = [next];
    }
    if (done) break;
  }
  const last = pieces.join("");
  if (last.trim()) yield last;
}

function toFailure(answer: { error?: string; retryAt?: string }): Failure {
  if (!ERRORS.includes(answer.error ?? "")) return GITHUB_DOWN;
  const { error, retryAt } = answer as Failure;
  return { ok: false, error, ...(retryAt && { retryAt }) };
}
