import { getSession, isSignedIn } from "@/lib/auth/session";
import { startWork } from "@/lib/github/work-service";
import type { Failure } from "@/lib/sync/events";

/** Seconds. Loading stops itself after 45, so there is always time to answer. */
export const maxDuration = 60;

const STATUS = { "signed-out": 401, "rate-limited": 429, "github-down": 502 } as const;
const headers = { "Cache-Control": "private, no-store" };

function refuse(failure: Failure): Response {
  return Response.json(failure, { status: STATUS[failure.error], headers });
}

/**
 * Streams the person's work, one JSON object per line (see src/lib/sync/events.ts).
 * With ?since=<date> it sends only the finished work that changed after it.
 */
export async function GET(request: Request): Promise<Response> {
  const session = await getSession();
  if (!isSignedIn(session)) return refuse({ ok: false, error: "signed-out" });

  const since = new URL(request.url).searchParams.get("since");
  const work = await startWork(session.token, session.userId, since);
  if (!work.ok) {
    // GitHub no longer accepts the token, so signing in again is the only way on.
    if (work.error === "signed-out") session.destroy();
    return refuse(work);
  }

  // After a rename on GitHub, pages must learn the new login too. Cookies can
  // only be set before the stream starts.
  const { login, avatarUrl } = work.me;
  if (login !== session.login || avatarUrl !== session.avatarUrl) {
    Object.assign(session, { login, avatarUrl });
    await session.save();
  }
  return new Response(work.events, {
    headers: {
      ...headers,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      // Tells proxies such as nginx to pass each line on at once.
      "X-Accel-Buffering": "no",
    },
  });
}
