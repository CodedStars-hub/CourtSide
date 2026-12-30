import { getAuthEnv } from "@/lib/auth/env";
import { redirectTo } from "@/lib/auth/redirect";
import { getSession } from "@/lib/auth/session";
import { workCache } from "@/lib/github/work-service";

export async function POST(request: Request): Promise<Response> {
  const env = getAuthEnv();
  const session = await getSession();
  if (!env || !session) return redirectTo("/", 303);

  // Browsers always send Origin with a POST, so another site cannot sign people out.
  if (request.headers.get("origin") !== env.appUrl) {
    return new Response("Please sign out from the app itself.", { status: 403 });
  }

  if (session.userId) workCache.forget(session.userId);
  session.destroy();
  // 303 makes the browser load "/" with GET.
  return redirectTo("/", 303);
}
