import type { Check } from "@/lib/types";
import type { RawCheck, RawCheckRun, RawPrDetail, RawRollup } from "./raw";

/** GitHub conclusions that need nothing from anyone. */
const PASSING = ["SUCCESS", "NEUTRAL", "SKIPPED"];

function checkName(check: RawCheck): string {
  return check.__typename === "CheckRun" ? check.name : check.context;
}

/** Two workflows can both have a job called "build", so the workflow is part of the key. */
function checkKey(check: RawCheck): string {
  const workflow =
    check.__typename === "CheckRun" ? check.checkSuite?.workflowRun?.workflow.name : undefined;
  return `${workflow ?? ""}/${checkName(check)}`.toLowerCase();
}

function startedAt(check: RawCheck): string {
  // A run that has not started yet is newer than any that has.
  return (check.__typename === "CheckRun" ? check.startedAt : check.createdAt) ?? "9999";
}

/** Keeps the newest run of each check, because a re-run replaces the old result. */
function newestChecks(rollup: RawRollup | null | undefined): RawCheck[] {
  const newest = new Map<string, RawCheck>();
  for (const check of rollup?.contexts.nodes ?? []) {
    if (!check) continue;
    // One push can start the same job for "push" and "pull_request". Keep both.
    const event =
      check.__typename === "CheckRun" ? (check.checkSuite?.workflowRun?.event ?? "") : "";
    const key = `${checkKey(check)}/${event}`;
    const previous = newest.get(key);
    if (!previous || startedAt(check) >= startedAt(previous)) newest.set(key, check);
  }
  return [...newest.values()];
}

function checkRunState(run: RawCheckRun): Check["state"] {
  // WAITING means a person must approve a protected step.
  if (run.status === "WAITING") return "needs-approval";
  if (run.status !== "COMPLETED" || run.conclusion === null || run.conclusion === "STALE") {
    return "pending";
  }
  // ACTION_REQUIRED on a check run is a message for the contributor, such as
  // "sign the DCO". On a whole check suite it means a maintainer must approve.
  return PASSING.includes(run.conclusion) ? "passing" : "failing";
}

function checkState(check: RawCheck): Check["state"] {
  if (check.__typename === "CheckRun") return checkRunState(check);
  if (check.state === "SUCCESS") return "passing";
  return check.state === "FAILURE" || check.state === "ERROR" ? "failing" : "pending";
}

export interface BranchFailures {
  /** Check key -> fails on the default branch. null while it has not finished there. */
  results: Map<string, boolean | null>;
  /** GitHub had more checks than we read, so a missing one may still exist. */
  isCutOff: boolean;
}

/**
 * Reads the default branch's recent commits, newest first. For each check the
 * newest finished result counts.
 */
export function defaultBranchFailures(rollups: (RawRollup | null)[]): BranchFailures {
  const results: BranchFailures["results"] = new Map();
  for (const rollup of rollups) {
    const onThisCommit: BranchFailures["results"] = new Map();
    for (const check of newestChecks(rollup)) {
      const state = checkState(check);
      const key = checkKey(check);
      if (state !== "passing" && state !== "failing") {
        if (!onThisCommit.has(key)) onThisCommit.set(key, null);
        continue;
      }
      onThisCommit.set(key, state === "failing" || (onThisCommit.get(key) ?? false));
    }
    for (const [key, fails] of onThisCommit) {
      if ((results.get(key) ?? null) === null) results.set(key, fails);
    }
  }
  const isCutOff = rollups.some((rollup) => rollup?.contexts.pageInfo.hasNextPage);
  return { results, isCutOff };
}

function failsOnBranch(key: string, branchFailures: BranchFailures | undefined): boolean | null {
  if (!branchFailures) return null;
  // Many projects run checks only on pull requests. A check that never runs on
  // the default branch is not failing there.
  const { results, isCutOff } = branchFailures;
  if (!results.has(key)) return isCutOff ? null : false;
  return results.get(key) ?? null;
}

function toCheck(
  check: RawCheck,
  prUrl: string,
  branchFailures: BranchFailures | undefined,
): Check {
  const isRun = check.__typename === "CheckRun";
  const state = checkState(check);
  const url = isRun ? check.detailsUrl : check.targetUrl;
  const key = checkKey(check);
  return {
    name: checkName(check),
    state,
    url: url || `${prUrl}/checks`,
    completedAt: isRun ? check.completedAt : state === "pending" ? null : check.createdAt,
    failsOnDefaultBranch: failsOnBranch(key, branchFailures),
  };
}

function headCommit(raw: RawPrDetail) {
  return raw.headCommit.nodes?.[0]?.commit;
}

export function hasFailingCheck(raw: RawPrDetail): boolean {
  return newestChecks(headCommit(raw)?.statusCheckRollup).some(
    (check) => checkState(check) === "failing",
  );
}

export function convertChecks(
  raw: RawPrDetail,
  prUrl: string,
  branchFailures?: BranchFailures,
): Check[] {
  const head = headCommit(raw);
  const checks = newestChecks(head?.statusCheckRollup).map((check) =>
    toCheck(check, prUrl, branchFailures),
  );

  // Workflows from new contributors wait for a maintainer. They have no check
  // runs yet, so they appear only as check suites.
  const waiting = new Set<string>();
  for (const suite of head?.checkSuites?.nodes ?? []) {
    if (suite?.workflowRun && suite.conclusion === "ACTION_REQUIRED") {
      waiting.add(suite.workflowRun.workflow.name);
    }
  }
  for (const name of waiting) {
    checks.push({
      name,
      state: "needs-approval",
      url: `${prUrl}/checks`,
      completedAt: null,
      failsOnDefaultBranch: null,
    });
  }
  return checks;
}
