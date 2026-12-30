import { wait, type GraphqlRunner } from "./client";
import { defaultBranchFailures, type BranchFailures } from "./convert-checks";
import { GithubError, toGithubError } from "./errors";
import {
  defaultBranchChecksQuery,
  DETAILS_QUERY,
  issuesByNumberQuery,
  MERGEABLE_QUERY,
  MORE_CHECKS_QUERY,
  MORE_THREADS_QUERY,
} from "./queries";
import type { RawDefaultBranch, RawDetail, RawLinked, RawPrDetail } from "./raw";
import type { IssueReference } from "./text";

const DETAILS_PER_QUERY = 10;
const REPOS_PER_QUERY = 5;
const ISSUES_PER_QUERY = 40;
const PARALLEL = 4;
const MAX_EXTRA_PAGES = 3;
const MERGEABLE_WAITS_MS = [1_000, 2_000];

/** Runs `work` on each batch, a few at a time, so GitHub does not slow us down. */
export async function inBatches<T>(
  items: T[],
  size: number,
  work: (batch: T[]) => Promise<void>,
): Promise<void> {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  async function worker() {
    for (let batch = batches.shift(); batch; batch = batches.shift()) await work(batch);
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}

export interface DetailsResult {
  /** By GitHub node id. Items that failed are absent. */
  details: Map<string, RawDetail>;
  /** Node ids whose details have gaps. */
  incomplete: Set<string>;
  error: GithubError | null;
}

export async function fetchDetails(run: GraphqlRunner, ids: string[]): Promise<DetailsResult> {
  const result: DetailsResult = { details: new Map(), incomplete: new Set(), error: null };

  async function load(batch: string[]): Promise<void> {
    let missing = batch;
    try {
      const { data, errors } = await run<{ nodes: (RawDetail | null)[] }>(
        DETAILS_QUERY,
        { ids: batch },
        // A failed batch is split below, so trying it again first only wastes time.
        { retry: batch.length === 1 },
      );
      data?.nodes.forEach((node, index) => {
        if (!node?.id) return;
        result.details.set(node.id, node);
        // An error path looks like ["nodes", 3, "reviews"].
        if (errors?.some((error) => error.path?.[1] === index)) result.incomplete.add(node.id);
      });
      missing = batch.filter((id) => !result.details.has(id));
    } catch (error) {
      result.error = toGithubError(error);
      if (result.error.kind !== "unavailable") return;
    }
    if (missing.length === 0) return;
    if (batch.length === 1) {
      result.error ??= new GithubError("unavailable");
      return;
    }
    // One very busy item can time out a whole batch, so try smaller ones.
    const half = Math.ceil(missing.length / 2);
    await load(missing.slice(0, half));
    if (missing.length > half) await load(missing.slice(half));
  }

  await inBatches(ids, DETAILS_PER_QUERY, load);
  await inBatches([...result.details.values()].filter(isPr), 1, async ([pr]) => {
    try {
      await loadMoreThreads(run, pr);
      await loadMoreChecks(run, pr);
      if (pr.latestOpinionatedReviews?.pageInfo.hasNextPage) result.incomplete.add(pr.id);
    } catch (error) {
      if (toGithubError(error).kind === "unauthorized") throw error;
      result.incomplete.add(pr.id);
    }
  });
  return result;
}

function isPr(raw: RawDetail): raw is RawPrDetail {
  return raw.__typename === "PullRequest";
}

/** Old threads can still be open. Throws if some stay missing. */
async function loadMoreThreads(run: GraphqlRunner, pr: RawPrDetail): Promise<void> {
  const threads = pr.reviewThreads;
  for (let page = 0; threads.pageInfo.hasPreviousPage; page++) {
    if (page === MAX_EXTRA_PAGES) throw new GithubError("unavailable");
    const { data } = await run<{ node: Pick<RawPrDetail, "reviewThreads"> | null }>(
      MORE_THREADS_QUERY,
      { id: pr.id, before: threads.pageInfo.startCursor },
    );
    const older = data?.node?.reviewThreads;
    if (!older) throw new GithubError("unavailable");
    threads.nodes = [...(older.nodes ?? []), ...(threads.nodes ?? [])];
    threads.pageInfo = older.pageInfo;
  }
}

/** Big projects run more than 100 checks. Throws if some stay missing: one could be failing. */
async function loadMoreChecks(run: GraphqlRunner, pr: RawPrDetail): Promise<void> {
  const contexts = pr.headCommit.nodes?.[0]?.commit.statusCheckRollup?.contexts;
  if (!contexts) return;
  for (let page = 0; contexts.pageInfo.hasNextPage; page++) {
    if (page === MAX_EXTRA_PAGES) throw new GithubError("unavailable");
    const { data } = await run<{ node: Pick<RawPrDetail, "headCommit"> | null }>(
      MORE_CHECKS_QUERY,
      { id: pr.id, after: contexts.pageInfo.endCursor },
    );
    const next = data?.node?.headCommit.nodes?.[0]?.commit.statusCheckRollup?.contexts;
    if (!next) throw new GithubError("unavailable");
    contexts.nodes = [...(contexts.nodes ?? []), ...(next.nodes ?? [])];
    contexts.pageInfo = next.pageInfo;
  }
}

/** GitHub works out `mergeable` only when asked, so ask again shortly after. */
export async function retryMergeable(
  run: GraphqlRunner,
  details: Iterable<RawDetail>,
  pause: typeof wait = wait,
): Promise<void> {
  let unknown = [...details].filter(isPr).filter((pr) => pr.mergeable === "UNKNOWN");
  for (const ms of MERGEABLE_WAITS_MS) {
    // Closed pull requests stay UNKNOWN forever.
    unknown = unknown.filter((pr) => pr.mergeable === "UNKNOWN" && pr.state === "OPEN");
    if (unknown.length === 0) return;
    await pause(ms);
    const byId = new Map(unknown.map((pr) => [pr.id, pr]));
    await inBatches([...byId.keys()], 50, async (ids) => {
      const { data } = await run<{ nodes: (Pick<RawPrDetail, "id" | "mergeable"> | null)[] }>(
        MERGEABLE_QUERY,
        { ids },
      );
      for (const node of data?.nodes ?? []) {
        const pr = node && byId.get(node.id);
        if (pr) pr.mergeable = node.mergeable;
      }
    });
  }
}

/** By repo full name. */
export async function fetchDefaultBranchFailures(
  run: GraphqlRunner,
  repos: string[],
): Promise<Map<string, BranchFailures>> {
  const failures = new Map<string, BranchFailures>();
  await inBatches(repos, REPOS_PER_QUERY, async (batch) => {
    const { query, variables } = defaultBranchChecksQuery(batch.map(splitName));
    const { data } = await run<Record<string, RawDefaultBranch | null>>(query, variables);
    batch.forEach((repo, i) => {
      const commits = data?.[`r${i}`]?.defaultBranchRef?.target?.history?.nodes;
      // Left out when unreadable, which means "we could not tell".
      if (!commits) return;
      failures.set(repo, defaultBranchFailures(commits.map((c) => c?.statusCheckRollup ?? null)));
    });
  });
  return failures;
}

/** Loads issues by number. Numbers that are not issues are left out. */
export async function fetchIssues(
  run: GraphqlRunner,
  references: IssueReference[],
): Promise<Map<string, RawLinked>> {
  const issues = new Map<string, RawLinked>();
  await inBatches(references, ISSUES_PER_QUERY, async (batch) => {
    const { query, variables } = issuesByNumberQuery(batch);
    const { data } = await run<Record<string, { issue: RawLinked | null } | null>>(
      query,
      variables,
    );
    batch.forEach((reference, i) => {
      const issue = data?.[`r${i}`]?.issue;
      if (issue) issues.set(referenceKey(reference), issue);
    });
  });
  return issues;
}

export function referenceKey({ owner, name, number }: IssueReference): string {
  return `${owner}/${name}#${number}`.toLowerCase();
}

export function splitName(fullName: string) {
  const [owner, name] = fullName.split("/");
  return { owner, name };
}
