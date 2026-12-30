export type SignInError = "not-configured" | "sign-in-failed" | "access-denied";

/** A redirect that is never cached, because it depends on cookies. */
export function redirectTo(location: string, status: 302 | 303 = 302): Response {
  return new Response(null, {
    status,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

export function redirectWithError(error: SignInError): Response {
  return redirectTo(`/?error=${error}`);
}
