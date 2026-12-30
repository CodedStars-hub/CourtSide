import type { Progress, WorkResult } from "@/lib/sync/events";
import type { LinkedItem, WorkData, WorkItem } from "@/lib/types";
import { wait, type GraphqlRunner } from "./client";
import { addDetails, toLightItem, toLinkedItem } from "./convert";
import { hasFailingCheck } from "./convert-checks";
import {
  fetchDefaultBranchFailures,
  fetchDetails,
  fetchIssues,
  referenceKey,
  retryMergeable,
} from "./details";
import { GithubError } from "./errors";
import { fetchFollowUpDays, type FollowUpCache } from "./follow-up-days";
import { linkMyPullRequests } from "./link";
import type { RawListItem } from "./raw";
import { buildSearches, runSearch, type SearchResult } from "./search";
import { closingReferences, type IssueReference } from "./text";

/** Follow-up times are nice to have, so the page does not wait long for them. */
const FOLLOW_UP_WAIT_MS = 6_000;
/** Only the newest pull requests' text is checked for "fixes #12". */
const MAX_TEXT_REFERENCES = 200;
const MAX_FINISHED_BODY = 300;

type SearchName = keyof ReturnType<typeof buildSearches>;
type SearchResults = Record<SearchName, SearchResult>;

const FINISHED_SEARCHES: SearchName[] = [
  "mergedPrs",
  "closedPrs",
  "closedIssues",
  "closedAssigned",
];
/** Issues I only commented on, or that only mention me, are not counted as my open work. */
const MY_OPEN_SEARCHES: SearchName[] = ["openPrs", "openIssues", "assigned"];

export interface FetchOptions {
  /** Read only finished work that changed after this. null or missing: read all of it. */
  since?: string | null;
  /** Called when the counts are known, and again when the lists are complete. */
  onProgress?: (progress: Progress) => void;
  /** Replaced in tests, so they do not really wait. */
  pause?: typeof wait;
  followUpCache?: FollowUpCache;
}

/**
 * Loads everything one person needs to see.
 *
 * 1. Searches give a light list of their items.
 * 2. Open items get full details, in batches.
 * 3. Whatever fails is described in `warnings` and `gaps`; the rest is still returned.
 *
 * Throws a GithubError only when nothing useful was loaded, or when GitHub no
 * longer accepts the sign-in.
 */
export async function fetchWork(
  sendQuery: GraphqlRunner,
  me: WorkData["me"],
  now: string,
  options: FetchOptions = {},
): Promise<WorkResult> {
  const { since = null, onProgress = () => {}, pause = wait, followUpCache } = options;
  const run = stopWhenRefused(sendQuery);
  const warnings: string[] = [];

  // ---------- 1. Lists ----------
  const results = await runSearches(run, buildSearches(me.login, now, since), now, onProgress);
  throwIfUseless(Object.values(results));

  const failed = Object.values(results).filter((result) => result.error);
  if (failed.length > 0) {
    warnings.push(`We could not load all of ${joinWords(failed.map((r) => r.words))}.`);
  }

  const commented = new Set(results.commented.items.map((item) => item.id));
  const mentioned = new Set(results.mentioned.items.map((item) => item.id));

  const raws = removeDuplicates(Object.values(results).flatMap((result) => result.items));
  const items = new Map<string, WorkItem>();
  for (const raw of raws) {
    const facts = { commentedByMe: commented.has(raw.id), mentionsMe: mentioned.has(raw.id) };
    items.set(raw.id, toLightItem(raw, me.login, facts));
  }

  // ---------- 2. Details ----------
  const open = raws.filter((raw) => raw.state === "OPEN");
  const openRepos = [...new Set(open.map((raw) => raw.repository.nameWithOwner))];
  const [detailsResult, textLinks, followUpDays] = await Promise.all([
    fetchDetails(
      run,
      open.map((raw) => raw.id),
    ),
    fetchIssuesFromText(run, raws),
    Promise.race([
      fetchFollowUpDays(run, openRepos, now, followUpCache),
      wait(FOLLOW_UP_WAIT_MS).then(() => ({})),
    ]),
  ]);
  const { details, incomplete, error } = detailsResult;
  if (error?.kind === "unauthorized") throw error;

  const failingRepos = open
    .filter((raw) => {
      const detail = details.get(raw.id);
      return detail?.__typename === "PullRequest" && hasFailingCheck(detail);
    })
    .map((raw) => raw.repository.nameWithOwner);
  // If either fails the page still works: those cards say "Checking…".
  const [branchFailures] = await Promise.all([
    fetchDefaultBranchFailures(run, [...new Set(failingRepos)]).catch(() => new Map()),
    retryMergeable(run, details.values(), pause).catch(() => undefined),
  ]);

  let missingDetails = 0;
  for (const raw of raws) {
    const light = items.get(raw.id)!;
    for (const issue of textLinks.issues.get(raw.id) ?? []) light.pr?.closesIssues.push(issue);
    if (raw.state !== "OPEN") {
      // Nothing reads long texts of finished work, and there can be hundreds.
      light.body = light.body.slice(0, MAX_FINISHED_BODY);
      continue;
    }

    const detail = details.get(raw.id);
    if (!detail) {
      missingDetails++;
      items.set(raw.id, { ...light, detail: "partial" });
      continue;
    }
    const item = addDetails(light, detail, {
      me: me.login,
      now,
      branchFailures: branchFailures.get(raw.repository.nameWithOwner),
    });
    if (incomplete.has(raw.id)) {
      missingDetails++;
      item.detail = "partial";
    }
    items.set(raw.id, item);
  }
  if (missingDetails > 0) {
    warnings.push(
      missingDetails === 1
        ? "We could not load everything about 1 item."
        : `We could not load everything about ${missingDetails} items.`,
    );
  }
  if ([error, ...failed.map((r) => r.error)].some((e) => e?.kind === "rate-limited")) {
    warnings.push("GitHub asked us to slow down. The rest will load a bit later.");
  }

  // ---------- 3. Put it together ----------
  const hasFailed = (name: string) => results[name as SearchName].error !== null;
  const isFinished = (name: string) => FINISHED_SEARCHES.includes(name as SearchName);
  const failedNames = Object.keys(results).filter(hasFailed);
  return {
    mode: since ? "changes" : "full",
    data: {
      me,
      items: linkMyPullRequests([...items.values()]),
      fetchedAt: now,
      warnings,
      followUpDays,
    },
    gaps: {
      open: failedNames.some((name) => !isFinished(name)),
      finished: failedNames.some(isFinished),
      links: textLinks.failed,
    },
  };
}

async function runSearches(
  run: GraphqlRunner,
  searches: ReturnType<typeof buildSearches>,
  now: string,
  onProgress: (progress: Progress) => void,
): Promise<SearchResults> {
  const started: Partial<SearchResults> = {};
  const names = Object.keys(searches) as SearchName[];
  await Promise.all(
    names.map((name) =>
      runSearch(run, searches[name], now, (result) => {
        started[name] = result;
        if (names.every((other) => started[other])) onProgress(count(started as SearchResults));
      }),
    ),
  );
  const results = started as SearchResults;
  onProgress(count(results));
  return results;
}

/** One issue can be in two searches. What is not read yet is counted from GitHub's totals. */
function count(results: SearchResults): Progress {
  function countIn(names: SearchName[]): number {
    const lists = names.map((name) => results[name]);
    const read = new Set(lists.flatMap((list) => list.items.map((item) => item.id)));
    const unread = lists.map((list) =>
      list.error ? 0 : Math.max(0, list.total - list.items.length),
    );
    return unread.reduce((sum, n) => sum + n, read.size);
  }
  return { open: countIn(MY_OPEN_SEARCHES), finished: countIn(FINISHED_SEARCHES) };
}

/** After a rate limit or a refused token, more requests only make things worse. */
function stopWhenRefused(run: GraphqlRunner): GraphqlRunner {
  let refusal: GithubError | null = null;
  return async (query, variables, options) => {
    if (refusal) throw refusal;
    try {
      return await run(query, variables, options);
    } catch (error) {
      if (error instanceof GithubError && error.kind !== "unavailable") refusal = error;
      throw error;
    }
  };
}

function throwIfUseless(results: SearchResult[]): void {
  const errors = results.flatMap((result) => (result.error ? [result.error] : []));
  const refused = errors.find((error) => error.kind === "unauthorized");
  if (refused) throw refused;

  const nothingLoaded = results.every((result) => result.error && result.items.length === 0);
  if (nothingLoaded) throw errors.find((error) => error.kind === "rate-limited") ?? errors[0];
}

function joinWords(words: string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** One item can be in several searches. Keeps the most recent copy. */
function removeDuplicates(raws: RawListItem[]): RawListItem[] {
  const byId = new Map<string, RawListItem>();
  for (const raw of raws) {
    const other = byId.get(raw.id);
    if (!other || Date.parse(raw.updatedAt) > Date.parse(other.updatedAt)) byId.set(raw.id, raw);
  }
  return [...byId.values()];
}

/**
 * GitHub lists the issues a pull request closes only if it targets the default
 * branch. So we also read "Fixes #12" in its text. Returns issues by pull request id.
 */
async function fetchIssuesFromText(
  run: GraphqlRunner,
  raws: RawListItem[],
): Promise<{ issues: Map<string, LinkedItem[]>; failed: boolean }> {
  const wanted: { prId: string; reference: IssueReference }[] = [];
  const prs = raws
    .filter((raw) => raw.__typename === "PullRequest" && raw.state !== "CLOSED")
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  for (const pr of prs) {
    const seen = new Set(
      (pr.closingIssuesReferences?.nodes ?? []).flatMap((issue) =>
        issue ? [`${issue.repository.nameWithOwner}#${issue.number}`.toLowerCase()] : [],
      ),
    );
    for (const reference of closingReferences(pr.body, pr.repository.nameWithOwner)) {
      if (seen.has(referenceKey(reference))) continue;
      seen.add(referenceKey(reference));
      wanted.push({ prId: pr.id, reference });
    }
  }

  const unique = new Map(wanted.map(({ reference }) => [referenceKey(reference), reference]));
  const result = new Map<string, LinkedItem[]>();
  try {
    const issues = await fetchIssues(run, [...unique.values()].slice(0, MAX_TEXT_REFERENCES));
    for (const { prId, reference } of wanted) {
      const issue = issues.get(referenceKey(reference));
      if (issue) result.set(prId, [...(result.get(prId) ?? []), toLinkedItem(issue)]);
    }
    return { issues: result, failed: false };
  } catch {
    // The main links came with the search, so carry on without these.
    return { issues: result, failed: true };
  }
}
