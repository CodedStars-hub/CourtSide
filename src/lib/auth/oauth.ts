import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { AuthEnv } from "./env";
import type { SessionData } from "./session";

/**
 * GitHub's OAuth web flow, written by hand so it is clear that we ask for no
 * scopes. Auth libraries often add "read:user" and "user:email" by default.
 * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
 */

const TIMEOUT_MS = 10_000;

const tokenResponse = z.object({ access_token: z.string().min(1) });
const userResponse = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  avatar_url: z.string().nullish(),
});

export function randomString(): string {
  return randomBytes(32).toString("base64url");
}

/** PKCE: GitHub gets this hash first, and the original only with the code. */
export function codeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function callbackUrl(env: AuthEnv): string {
  return `${env.appUrl}/api/auth/callback`;
}

export function authorizeUrl(env: AuthEnv, state: string, codeVerifier: string): string {
  const url = new URL("https://github.com/login/oauth/authorize");
  // No "scope": without it GitHub gives read access to public information only.
  url.search = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: callbackUrl(env),
    // Many people have two accounts. Without this GitHub quietly uses the one in the browser.
    prompt: "select_account",
    state,
    code_challenge: codeChallenge(codeVerifier),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

/** Compares in constant time, so response times reveal nothing about the state. */
export function statesMatch(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Swaps the one-time code for a token, then asks GitHub whose token it is. */
export async function finishSignIn(
  env: AuthEnv,
  code: string,
  codeVerifier: string,
): Promise<SessionData> {
  const exchange = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      code,
      redirect_uri: callbackUrl(env),
      code_verifier: codeVerifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // A bad code gives status 200 with an "error" field, which the schema rejects.
  const token = tokenResponse.parse(await exchange.json()).access_token;

  const user = await fetch("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "courtside",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!user.ok) throw new Error("GitHub did not return the user");
  const { id, login, avatar_url } = userResponse.parse(await user.json());
  return { token, userId: id, login, avatarUrl: avatar_url ?? null };
}
