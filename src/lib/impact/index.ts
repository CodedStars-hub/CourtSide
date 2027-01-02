import type { Repo, WorkItem } from "@/lib/types";

export interface ProjectCount {
  repo: Repo;
  count: number;
}

export interface Impact {
  total: number;
  /** Most merges first. */
  projects: ProjectCount[];
  /** "YYYY-MM" in UTC, oldest first, with empty months filled in. */
  byMonth: { month: string; count: number }[];
}

/** Counts the merged PRs I wrote in `items`. Pass only the projects that should count. */
export function getImpact(items: WorkItem[]): Impact {
  const merged = items.filter(
    (item) => item.pr && item.state === "merged" && item.myRoles.includes("author"),
  );
  return {
    total: merged.length,
    projects: countByProject(merged),
    byMonth: countByMonth(merged),
  };
}

const DAY_MS = 86_400_000;

export interface RecentMerges {
  total: number;
  /** Merges in the same number of days before that, to compare with. */
  before: number;
  /** Most merges first. */
  projects: ProjectCount[];
}

/** The past days instead of this month, so the number does not drop to 0 on the 1st. */
export function getRecentMerges(items: WorkItem[], now: string, days: number): RecentMerges {
  const daysSince = (item: WorkItem) => (Date.parse(now) - Date.parse(item.mergedAt!)) / DAY_MS;
  const merged = items.filter(
    (item) => item.pr && item.mergedAt && item.myRoles.includes("author"),
  );
  const recent = merged.filter((item) => daysSince(item) < days);
  const before = merged.filter((item) => daysSince(item) >= days && daysSince(item) < 2 * days);
  return { total: recent.length, before: before.length, projects: countByProject(recent) };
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
