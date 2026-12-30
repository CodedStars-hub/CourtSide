import type { WorkItem } from "@/lib/types";

export interface RepoCount {
  fullName: string;
  count: number;
}

export interface Impact {
  /** Merged PRs in other people's repos. */
  total: number;
  organizations: number;
  byOrg: { owner: string; count: number; repos: RepoCount[] }[];
  /** "YYYY-MM" in UTC, oldest first, with empty months filled in. */
  byMonth: { month: string; count: number }[];
  /** Merged PRs in my own repos, kept apart so the total stays honest. */
  ownRepos: { total: number; repos: RepoCount[] };
}

export function getImpact(items: WorkItem[]): Impact {
  const merged = items.filter(
    (item) => item.pr && item.state === "merged" && item.myRoles.includes("author"),
  );
  const own = merged.filter((item) => item.repo.isMine);
  const others = merged.filter((item) => !item.repo.isMine);
  const byOrg = countByOrg(others);

  return {
    total: others.length,
    organizations: byOrg.length,
    byOrg,
    byMonth: countByMonth(others),
    ownRepos: { total: own.length, repos: countByRepo(own) },
  };
}

function countByOrg(items: WorkItem[]): Impact["byOrg"] {
  const groups = new Map<string, WorkItem[]>();
  for (const item of items) {
    groups.set(item.repo.owner, [...(groups.get(item.repo.owner) ?? []), item]);
  }
  return [...groups]
    .map(([owner, group]) => ({ owner, count: group.length, repos: countByRepo(group) }))
    .sort((a, b) => b.count - a.count || a.owner.localeCompare(b.owner));
}

function countByRepo(items: WorkItem[]): RepoCount[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.repo.fullName, (counts.get(item.repo.fullName) ?? 0) + 1);
  }
  return [...counts]
    .map(([fullName, count]) => ({ fullName, count }))
    .sort((a, b) => b.count - a.count || a.fullName.localeCompare(b.fullName));
}

function countByMonth(items: WorkItem[]): Impact["byMonth"] {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!item.mergedAt) continue;
    const month = new Date(item.mergedAt).toISOString().slice(0, 7);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  if (counts.size === 0) return [];

  const months = [...counts.keys()].sort();
  const last = months[months.length - 1];
  const result: Impact["byMonth"] = [];
  for (let month = months[0]; month <= last; month = nextMonth(month)) {
    result.push({ month, count: counts.get(month) ?? 0 });
  }
  return result;
}

function nextMonth(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 7);
}
