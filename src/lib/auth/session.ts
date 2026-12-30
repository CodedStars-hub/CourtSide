import { getIronSession, type IronSession, type SessionOptions } from "iron-session";
// next/headers only works on the server, so importing this file from a client
// component fails the build. That keeps the token out of the browser bundle.
import { cookies } from "next/headers";
import { getAuthEnv, type AuthEnv } from "./env";

export interface SessionData {
  token: string;
  /** GitHub's numeric id. Saved data uses it, because logins can be renamed and reused. */
  userId: number;
  login: string;
  avatarUrl: string | null;
}

/** Kept only between leaving for GitHub and coming back. */
interface SignInAttempt {
  state: string;
  codeVerifier: string;
}

export interface Viewer {
  login: string;
  avatarUrl: string | null;
}

const TWO_WEEKS = 14 * 24 * 60 * 60;
const TEN_MINUTES = 10 * 60;

function options(env: AuthEnv, cookieName: string, ttl: number, path: string): SessionOptions {
  return {
    cookieName,
    password: env.sessionSecret,
    ttl,
    cookieOptions: {
      httpOnly: true,
      // "lax" still sends the cookie when GitHub redirects back to us.
      sameSite: "lax",
      secure: env.appUrl.startsWith("https:"),
      path,
    },
  };
}

/** The encrypted session cookie, or null when sign-in is not configured. Holds the token. */
export async function getSession(): Promise<IronSession<SessionData> | null> {
  // Read cookies before anything else. It tells Next.js to render the page for each
  // visit. Returning early would let a build without settings save "signed out" for everyone.
  const cookieStore = await cookies();
  const env = getAuthEnv();
  if (!env) return null;
  return getIronSession<SessionData>(
    cookieStore,
    options(env, "courtside_session", TWO_WEEKS, "/"),
  );
}

export async function getSignInAttempt(env: AuthEnv): Promise<IronSession<SignInAttempt>> {
  return getIronSession<SignInAttempt>(
    await cookies(),
    options(env, "courtside_sign_in", TEN_MINUTES, "/api/auth"),
  );
}

/** False for a missing, expired or older session, which means signed out. */
export function isSignedIn(
  session: IronSession<SessionData> | null,
): session is IronSession<SessionData> & SessionData {
  return Boolean(session?.token && session.userId && session.login);
}

/** Who is signed in, for pages. Never includes the token. */
export async function getViewer(): Promise<Viewer | null> {
  const session = await getSession();
  if (!isSignedIn(session)) return null;
  return { login: session.login, avatarUrl: session.avatarUrl ?? null };
}
