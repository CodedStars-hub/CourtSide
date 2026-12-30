import type { GraphqlRunner } from "./client";
import { isMaintainer, present, toPerson } from "./convert";
import { inBatches, splitName } from "./details";
import { responseTimesQuery } from "./queries";
import type { RawResponseTimes } from "./raw";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const REPOS_PER_QUERY = 3;
const OUTSIDE_PRS = 20;
const MIN_SAMPLES = 5;
const MIN_DAYS = 3;
const MAX_DAYS = 21;
const MAX_REPOS_REMEMBERED = 2_000;

/** Remembered for a day and shared by everyone, because it is about the repo, not the user. */
export type FollowUpCache = Map<string, { days: number | null; savedAt: number }>;
const sharedCache: FollowUpCache = new Map();

/** Median days until a maintainer first answered, or null with too few samples. */
export function medianResponseDays(raw: RawResponseTimes): number | null {
  const outside = present(raw.pullRequests)
    .filter((pr) => {
      const author = toPerson(pr.author);
      return !author.isBot && !isMaintainer(author, pr.authorAssociation);
    })
    .slice(0, OUTSIDE_PRS);

  const waits: number[] = [];
  for (const pr of outside) {
    const answers = [
      ...present(pr.comments)
        .filter((c) => isMaintainer(toPerson(c.author), c.authorAssociation))
        .map((c) => c.createdAt),
      ...present(pr.reviews)
        .filter(
          (r) =>
            r.authorCanPushToRepository || isMaintainer(toPerson(r.author), r.authorAssociation),
        )
        .filter((r) => !toPerson(r.author).isBot)
        .map((r) => r.submittedAt),
    ].flatMap((date) => (date ? [Date.parse(date)] : []));
    if (answers.length > 0) {
      waits.push((Math.min(...answers) - Date.parse(pr.createdAt)) / ONE_DAY_MS);
    }
  }
  if (waits.length < MIN_SAMPLES) return null;

  waits.sort((a, b) => a - b);
  const middle = Math.floor(waits.length / 2);
  const median = waits.length % 2 ? waits[middle] : (waits[middle - 1] + waits[middle]) / 2;
  return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round(median)));
}

/** Days by repo in lower case. Repos that fail or have few samples are left out. */
export async function fetchFollowUpDays(
  run: GraphqlRunner,
  repos: string[],
  now: string,
  cache: FollowUpCache = sharedCache,
): Promise<Record<string, number>> {
  const time = Date.parse(now);
  const isFresh = (repo: string) => {
    const saved = cache.get(repo.toLowerCase());
    return saved !== undefined && time - saved.savedAt < ONE_DAY_MS;
  };

  await inBatches(
    repos.filter((repo) => !isFresh(repo)),
    REPOS_PER_QUERY,
    async (batch) => {
      const { query, variables } = responseTimesQuery(batch.map(splitName));
      try {
        const { data } = await run<Record<string, RawResponseTimes | null>>(query, variables);
        batch.forEach((repo, i) => {
          const raw = data?.[`r${i}`];
          if (!raw) return;
          if (cache.size >= MAX_REPOS_REMEMBERED) cache.clear();
          cache.set(repo.toLowerCase(), { days: medianResponseDays(raw), savedAt: time });
        });
      } catch {
        // Nice to have. Without it the rules wait 7 days.
      }
    },
  );

  const result: Record<string, number> = {};
  for (const repo of repos) {
    const days = cache.get(repo.toLowerCase())?.days;
    if (days) result[repo.toLowerCase()] = days;
  }
  return result;
}
