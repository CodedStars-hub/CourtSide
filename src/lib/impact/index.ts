import type { Repo, WorkItem } from "@/lib/types";

export interface ProjectCount {
  repo: Repo;
  count: number;
}

export interface Impact {
  /** Merged PRs in other people's repos. */
  total: number;
  /** Most merges first. */
  projects: ProjectCount[];
  /** "YYYY-MM" in UTC, oldest first, with empty months filled in. */
  byMonth: { month: string; count: number }[];
  /** Merged PRs in my own repos, kept apart so the total stays honest. */
  own: { total: number; projects: ProjectCount[] };
}

export function getImpact(items: WorkItem[]): Impact {
  const merged = items.filter(
    (item) => item.pr && item.state === "merged" && item.myRoles.includes("author"),
  );
  const own = merged.filter((item) => item.repo.isMine);
  const others = merged.filter((item) => !item.repo.isMine);

  return {
    total: others.length,
    projects: countByProject(others),
    byMonth: countByMonth(others),
    own: { total: own.length, projects: countByProject(own) },
  };
}

function countByProject(items: WorkItem[]): ProjectCount[] {
  const projects = new Map<string, ProjectCount>();
  for (const { repo } of items) {
    const count = projects.get(repo.fullName)?.count ?? 0;
    projects.set(repo.fullName, { repo, count: count + 1 });
  }
  return [...projects.values()].sort(
    (a, b) => b.count - a.count || a.repo.fullName.localeCompare(b.repo.fullName),
  );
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
