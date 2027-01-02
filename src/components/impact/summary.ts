import type { Impact } from "@/lib/impact";
import { monthName } from "./months";
import { plural } from "./plural";

const MOST_PROJECTS = 5;

/** A few plain lines for a resume, with a link where anyone can check them. */
export function impactSummary(
  { total, projects, byMonth }: Impact,
  login: string,
  /** Merged PRs in these repos are not counted. */
  personalRepos: string[] = [],
): string {
  const listed = projects
    .slice(0, MOST_PROJECTS)
    .map(({ repo, count }) => `${repo.fullName} (${count})`);
  const left = projects.length - listed.length;
  if (left > 0) listed.push(`${left} more`);

  return [
    `Open source: ${plural(total, "pull request")} merged in ${plural(projects.length, "project")}${period(byMonth)}.`,
    `Projects: ${listed.join(", ")}.`,
    `See them on GitHub: ${mergedLink(login, personalRepos)}`,
  ].join("\n");
}

/** ", October 2026 to January 2027" or ", January 2027". */
function period(byMonth: Impact["byMonth"]): string {
  if (byMonth.length === 0) return "";
  const first = monthName(byMonth[0].month, "long");
  const last = monthName(byMonth[byMonth.length - 1].month, "long");
  return first === last ? `, ${first}` : `, ${first} to ${last}`;
}

/** Leaves out the personal projects, so GitHub shows the same total as we do. */
function mergedLink(login: string, personalRepos: string[]): string {
  const query = [
    `is:pr is:merged author:${login} -user:${login}`,
    ...personalRepos
      .filter((repo) => !repo.toLowerCase().startsWith(`${login.toLowerCase()}/`))
      .map((repo) => `-repo:${repo}`),
  ].join(" ");
  return `https://github.com/search?${new URLSearchParams({ q: query, type: "pullrequests" })}`;
}
