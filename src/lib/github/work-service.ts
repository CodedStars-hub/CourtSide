import type { Failure, SyncEvent } from "@/lib/sync/events";
import type { WorkData } from "@/lib/types";
import { createRunner, type GraphqlRunner } from "./client";
import { toGithubError } from "./errors";
import { fetchWork } from "./fetch-work";
import { readViewer } from "./viewer";

/** Leaves time to answer before /api/work's own limit of 60 seconds. */
const LOAD_LIMIT_MS = 45_000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Older than this, everything is read again. */
const MAX_CHANGES_DAYS = 7;
/** GitHub's search can be a few minutes behind, so changes are read with some overlap. */
const OVERLAP_MS = 5 * 60 * 1000;

export type StartedWork =
  { ok: true; me: WorkData["me"]; events: ReadableStream<Uint8Array> } | Failure;

/**
 * Checks the sign-in, then reads the person's work as a stream of events.
 * Nothing about them stays in this server's memory. Never throws.
 */
export async function startWork(
  token: string,
  userId: number,
  since: string | null,
): Promise<StartedWork> {
  const stop = new AbortController();
  const deadline = Date.now() + LOAD_LIMIT_MS;
  const run = createRunner(token, { deadline, signal: stop.signal });
  try {
    const me = await readViewer(run, userId);
    return { ok: true, me, events: workEvents(run, me, since, stop) };
  } catch (error) {
    return toFailure(error);
  }
}

/** One JSON object per line. When the browser goes away, `stop` ends the reading too. */
function workEvents(
  run: GraphqlRunner,
  me: WorkData["me"],
  since: string | null,
  stop: AbortController,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      const send = (event: SyncEvent) => {
        if (stop.signal.aborted) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const now = new Date().toISOString();
        const result = await fetchWork(run, me, now, {
          since: changesSince(since, now),
          onProgress: (progress) => send({ type: "progress", ...progress }),
        });
        send({ type: "result", ...result });
      } catch (error) {
        const { error: kind, retryAt } = toFailure(error);
        send({ type: "error", error: kind, ...(retryAt && { retryAt }) });
      }
      if (!stop.signal.aborted) controller.close();
    },
    cancel() {
      stop.abort();
    },
  });
}

/** From when finished work must be read again, or null to read all of it. */
export function changesSince(since: string | null, now: string): string | null {
  const time = Date.parse(since ?? "");
  const age = Date.parse(now) - time;
  // A date that is not one gives NaN, which fails both comparisons.
  if (!(age >= 0 && age <= MAX_CHANGES_DAYS * DAY_MS)) return null;
  return new Date(time - OVERLAP_MS).toISOString();
}

function toFailure(error: unknown): Failure {
  const { kind, retryAt } = toGithubError(error);
  if (kind === "unauthorized") return { ok: false, error: "signed-out" };
  if (kind === "rate-limited") {
    return { ok: false, error: "rate-limited", ...(retryAt && { retryAt }) };
  }
  return { ok: false, error: "github-down" };
}
