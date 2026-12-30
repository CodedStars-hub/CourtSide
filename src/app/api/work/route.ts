import { getSession, isSignedIn } from "@/lib/auth/session";
import { getWork } from "@/lib/github/work-service";
import type { WorkResponse } from "@/lib/types";

/** Seconds. Loading stops itself after 45, so there is always time to answer. */
export const maxDuration = 60;

const STATUS = { "signed-out": 401, "rate-limited": 429, "github-down": 502 } as const;

function reply(body: WorkResponse): Response {
  return Response.json(body, {
    status: body.ok ? 200 : STATUS[body.error],
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request): Promise<Response> {
  const session = await getSession();
  if (!isSignedIn(session)) return reply({ ok: false, error: "signed-out" });

  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const me = { userId: session.userId, login: session.login, avatarUrl: session.avatarUrl ?? null };
  const result = await getWork(session.token, me, refresh);

  // GitHub no longer accepts the token, so signing in again is the only way on.
  if (!result.ok && result.error === "signed-out") session.destroy();

  if (result.ok) {
    // After a rename on GitHub, pages must learn the new login too.
    const { login, avatarUrl } = result.data.me;
    if (login !== session.login || avatarUrl !== session.avatarUrl) {
      Object.assign(session, { login, avatarUrl });
      await session.save();
    }
  }
  return reply(result);
}
