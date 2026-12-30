import { getAuthEnv } from "@/lib/auth/env";
import { authorizeUrl, randomString } from "@/lib/auth/oauth";
import { redirectTo, redirectWithError } from "@/lib/auth/redirect";
import { getSignInAttempt } from "@/lib/auth/session";

export async function GET(): Promise<Response> {
  const env = getAuthEnv();
  if (!env) return redirectWithError("not-configured");

  const attempt = await getSignInAttempt(env);
  attempt.state = randomString();
  attempt.codeVerifier = randomString();
  await attempt.save();

  return redirectTo(authorizeUrl(env, attempt.state, attempt.codeVerifier));
}
