import type { WorkData, WorkResponse } from "@/lib/types";
import { WorkCache } from "./cache";
import { createRunner } from "./client";
import { toGithubError } from "./errors";
import { fetchWork } from "./fetch-work";

/** Leaves time to answer before /api/work's own limit of 60 seconds. */
const LOAD_LIMIT_MS = 45_000;

export const workCache = new WorkCache();

export interface SignedInUser {
  userId: number;
  login: string;
  avatarUrl: string | null;
}

/** Loads a person's work, from memory when it is recent. Never throws. */
export async function getWork(
  token: string,
  user: SignedInUser,
  refresh: boolean,
): Promise<WorkResponse> {
  const load = (previous: WorkData | null) =>
    fetchWork(
      createRunner(token, { deadline: Date.now() + LOAD_LIMIT_MS }),
      user,
      new Date().toISOString(),
      { previous },
    );
  workCache.forgetIfRenamed(user.userId, user.login);
  try {
    return { ok: true, data: await workCache.get(user.userId, load, refresh) };
  } catch (error) {
    const { kind, retryAt } = toGithubError(error);
    if (kind === "unauthorized") return { ok: false, error: "signed-out" };
    if (kind === "rate-limited") {
      return { ok: false, error: "rate-limited", ...(retryAt && { retryAt }) };
    }
    return { ok: false, error: "github-down" };
  }
}
