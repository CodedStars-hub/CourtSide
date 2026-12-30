import type { BrowserContext } from "@playwright/test";
import { sealData } from "iron-session";

export const testSessionSecret = "only-for-browser-tests-0123456789abcdef";

/** Gives the browser a valid session cookie for a made-up user with a made-up token. */
export async function signIn(context: BrowserContext, baseURL: string) {
  const value = await sealData(
    { token: "not-a-real-token", userId: 1, login: "octo-student", avatarUrl: null },
    { password: testSessionSecret },
  );
  await context.addCookies([{ name: "courtside_session", value, url: baseURL, httpOnly: true }]);
}
