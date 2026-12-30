export type GithubErrorKind = "unauthorized" | "rate-limited" | "unavailable";

/** The only error this folder throws on purpose. Its message never contains user data. */
export class GithubError extends Error {
  constructor(
    readonly kind: GithubErrorKind,
    /** When a rate limit ends, as an ISO string. */
    readonly retryAt: string | null = null,
  ) {
    super(`GitHub request failed: ${kind}`);
    this.name = "GithubError";
  }
}

export function toGithubError(error: unknown): GithubError {
  return error instanceof GithubError ? error : new GithubError("unavailable");
}
