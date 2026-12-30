import { GithubError } from "./errors";

const ENDPOINT = "https://api.github.com/graphql";
/** GitHub gives up after 10 seconds itself. */
const TIMEOUT_MS = 12_000;
const RETRY_DELAY_MS = 1_000;
/** GitHub's advice when a secondary limit does not say how long to wait. */
const DEFAULT_WAIT_SECONDS = 60;

export interface GraphqlError {
  type?: string;
  message: string;
  path?: (string | number)[];
}

/** GitHub can return data and errors together when only part of a query fails. */
export interface GraphqlResult<T> {
  data: T | null;
  errors?: GraphqlError[];
}

export interface RunOptions {
  /** false when the caller has its own way to try again. Default true. */
  retry?: boolean;
}

/** Sends one query. Passed in everywhere, so tests never need a token. */
export type GraphqlRunner = <T>(
  query: string,
  variables: Record<string, unknown>,
  options?: RunOptions,
) => Promise<GraphqlResult<T>>;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface TimeLimit {
  /** After this time every query fails at once. Milliseconds, like Date.now(). */
  deadline?: number;
  /** Stops everything, for example when the browser goes away. */
  signal?: AbortSignal;
  clock?: () => number;
}

export function createRunner(
  token: string,
  { deadline = Infinity, signal, clock = Date.now }: TimeLimit = {},
): GraphqlRunner {
  async function send<T>(query: string, variables: Record<string, unknown>) {
    const timeLeft = deadline - clock();
    if (timeLeft <= 0 || signal?.aborted) throw new GithubError("unavailable");

    const timeout = AbortSignal.timeout(Math.min(TIMEOUT_MS, timeLeft));
    let response: Response;
    try {
      response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "courtside",
        },
        body: JSON.stringify({ query, variables }),
        cache: "no-store",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      throw new GithubError("unavailable");
    }
    return readResponse<T>(response);
  }

  return async function run<T>(
    query: string,
    variables: Record<string, unknown>,
    { retry = true }: RunOptions = {},
  ) {
    try {
      return await send<T>(query, variables);
    } catch (error) {
      // Short outages are common. Anything else would fail again straight away.
      const isOutage = error instanceof GithubError && error.kind === "unavailable";
      if (!retry || !isOutage || signal?.aborted || clock() + RETRY_DELAY_MS >= deadline)
        throw error;
      await wait(RETRY_DELAY_MS);
      return send<T>(query, variables);
    }
  };
}

/** Turns GitHub's many ways of saying no into one GithubError. */
export async function readResponse<T>(response: Response): Promise<GraphqlResult<T>> {
  if (response.status === 401) throw new GithubError("unauthorized");

  const body = (await response.json().catch(() => null)) as
    (Partial<GraphqlResult<T>> & { message?: string }) | null;
  const errors = body?.errors ?? [];

  // The hourly limit answers 200 with an error. Secondary limits answer 200, 403 or 429.
  const isRateLimited =
    response.status === 429 ||
    errors.some((error) => error.type === "RATE_LIMITED" || /rate limit/i.test(error.message)) ||
    (response.status === 403 &&
      (response.headers.has("retry-after") || /rate limit/i.test(body?.message ?? "")));
  if (isRateLimited) throw new GithubError("rate-limited", retryTime(response.headers));

  if (!response.ok || !body?.data) throw new GithubError("unavailable");
  return { data: body.data, errors };
}

function retryTime(headers: Headers): string {
  const retryAfter = Number(headers.get("retry-after"));
  if (retryAfter > 0) return new Date(Date.now() + retryAfter * 1000).toISOString();

  const reset = Number(headers.get("x-ratelimit-reset"));
  if (headers.get("x-ratelimit-remaining") === "0" && reset > 0) {
    return new Date(reset * 1000).toISOString();
  }
  return new Date(Date.now() + DEFAULT_WAIT_SECONDS * 1000).toISOString();
}
