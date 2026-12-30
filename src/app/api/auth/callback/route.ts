import { getAuthEnv } from "@/lib/auth/env";
import { finishSignIn, statesMatch } from "@/lib/auth/oauth";
import { redirectTo, redirectWithError } from "@/lib/auth/redirect";
import { getSession, getSignInAttempt } from "@/lib/auth/session";

export async function GET(request: Request): Promise<Response> {
  const env = getAuthEnv();
  const session = await getSession();
  if (!env || !session) return redirectWithError("not-configured");

  const attempt = await getSignInAttempt(env);
  const { state, codeVerifier } = attempt;
  // Each attempt works once, whether it succeeds or not.
  attempt.destroy();

  const params = new URL(request.url).searchParams;
  // A wrong state means this sign-in was not started in this browser.
  if (!codeVerifier || !statesMatch(state, params.get("state"))) {
    return redirectWithError("sign-in-failed");
  }
  if (params.get("error") === "access_denied") return redirectWithError("access-denied");
  const code = params.get("code");
  if (!code) return redirectWithError("sign-in-failed");

  try {
    Object.assign(session, await finishSignIn(env, code, codeVerifier));
    await session.save();
  } catch {
    // Not logged: the error could contain the code or token.
    return redirectWithError("sign-in-failed");
  }
  return redirectTo("/needs-you");
}
