import type { WorkData } from "@/lib/types";
import type { GraphqlRunner } from "./client";
import { GithubError } from "./errors";
import { VIEWER_QUERY } from "./queries";
import type { RawViewer } from "./raw";

/**
 * The account's current login, which may have been renamed since signing in.
 * Throws a GithubError when the token does not belong to `userId`.
 */
export async function readViewer(run: GraphqlRunner, userId: number): Promise<WorkData["me"]> {
  const { data } = await run<{ viewer?: RawViewer }>(VIEWER_QUERY, {});
  if (!data?.viewer) throw new GithubError("unavailable");
  const { login, databaseId, avatarUrl } = data.viewer;
  if (databaseId && databaseId !== userId) throw new GithubError("unauthorized");
  return { login, avatarUrl };
}
