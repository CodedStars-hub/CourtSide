import type {
  Card,
  Program,
  ProgramEntry,
  ProgramLevel,
  ProgramOverrides,
  ProgramProgress,
  WorkItem,
} from "@/lib/types";
import { dayInTimeZone, daysBetween, formatDay } from "./dates";

/** Where we are in the season. On the last day it is still "running", with 0 days left. */
export function getSeasonPhase(
  program: Program,
  now: string,
): Pick<ProgramProgress, "phase" | "daysLeft"> {
  const today = dayInTimeZone(now, program.timeZone);
  if (today < program.startDate) {
    return { phase: "upcoming", daysLeft: daysBetween(today, program.startDate) };
  }
  if (today <= program.endDate) {
    return { phase: "running", daysLeft: daysBetween(today, program.endDate) };
  }
  return { phase: "ended", daysLeft: 0 };
}

/** True if a PR or issue belongs to the program. A manual choice wins over the project list. */
export function isInProgram(
  program: Program,
  item: WorkItem,
  overrides: ProgramOverrides,
): boolean {
  const choice = overrides[program.id]?.[item.id];
  if (choice) return choice === "include";
  return includesRepo(program.projects, item.repo.fullName);
}

/** The program's levels found in these labels, lowest points first. */
export function findLevels(program: Program, labels: string[], isIndustry = false): ProgramLevel[] {
  return program.levels
    .filter((level) => labels.some((label) => matches(level.pattern, label)))
    .sort((a, b) => pointsFor(a, isIndustry) - pointsFor(b, isIndustry));
}

/** How one PR scores in a program, or null if it is not part of it. */
export function getProgramEntry(
  program: Program,
  item: WorkItem,
  overrides: ProgramOverrides,
  now: string,
): ProgramEntry | null {
  if (!item.pr || !isInProgram(program, item, overrides)) return null;
  const isManual = overrides[program.id]?.[item.id] === "include";
  // Points go to the person who wrote the PR, so skip ones I only commented on.
  if (!isManual && !item.myRoles.includes("author")) return null;

  const isIndustry = includesRepo(program.industryProjects, item.repo.fullName);
  const levels = findLevels(program, item.labels, isIndustry);
  const lowest = levels.at(0);
  const status = getStatus(program, item, now);
  const entry: ProgramEntry = {
    item,
    status,
    level: lowest?.name ?? null,
    points: 0,
    possiblePoints: 0,
    warnings: [],
    isManual,
  };

  if (status === "closed") return entry;
  if (status === "outside-season") {
    entry.warnings.push(
      `Only merges from ${formatDay(program.startDate)} to ${formatDay(program.endDate)} count.`,
    );
    return entry;
  }
  if (item.repo.isMine) {
    entry.warnings.push("PRs on your own project earn nothing.");
    return entry;
  }

  // What it could earn: the PR's own level, or the linked issue's if the PR has none that helps.
  const issueLabels = item.pr.closesIssues.flatMap((issue) => issue.labels);
  const issueLevels = findLevels(program, issueLabels, isIndustry);
  const earnsPoints = (level: ProgramLevel) => pointsFor(level, isIndustry) >= 0;
  const target = levels.find(earnsPoints) ?? issueLevels.find(earnsPoints);
  entry.possiblePoints = target ? pointsFor(target, isIndustry) : null;

  const hasProgramLabel = item.labels.some((label) => matches(program.labelPattern, label));
  const needsProgramLabel = program.labelRequired && !hasProgramLabel;
  const needsLevel = program.levels.length > 0 && !lowest;
  if (status === "counts" && lowest && !needsProgramLabel) {
    entry.points = pointsFor(lowest, isIndustry);
  }

  // Negative labels first: they are the only thing that can lose points.
  for (const level of levels.filter((level) => !earnsPoints(level))) {
    const lost = Math.abs(pointsFor(level, isIndustry));
    entry.warnings.push(
      `The ${level.name} label takes away ${lost} points on this project. Ask a maintainer to remove it.`,
    );
  }
  if (levels.length > 1) {
    const names = joinWords(levels.map((level) => level.name));
    entry.warnings.push(
      `This PR has more than one level label (${names}). Only the lowest counts.`,
    );
  }
  if (needsProgramLabel || needsLevel) {
    const missing: string[] = [];
    if (needsProgramLabel) missing.push(`the ${program.shortName} label`);
    if (needsLevel) missing.push(target ? `the ${target.name} label` : "a level label");
    const could =
      entry.possiblePoints === null ? "" : ` Once labelled, it could earn ${entry.possiblePoints}.`;
    entry.warnings.push(
      `Ask a maintainer to add ${joinWords(missing)}. Without ${missing.length > 1 ? "both" : "it"}, this PR earns 0 points.${could}`,
    );
  }
  if (needsLevel && !target && issueLevels.length > 0) {
    const [level] = issueLevels;
    const lost = Math.abs(pointsFor(level, isIndustry));
    entry.warnings.push(
      `The linked issue is marked ${level.name}. On this project that label would take away ${lost} points.`,
    );
  }
  if (status === "open" && getSeasonPhase(program, now).phase === "upcoming") {
    entry.warnings.push(
      `The season starts on ${formatDay(program.startDate)}. A merge before then does not count.`,
    );
  }
  return entry;
}

function getStatus(program: Program, item: WorkItem, now: string): ProgramEntry["status"] {
  if (item.state === "closed") return "closed";
  if (item.state === "open") {
    return getSeasonPhase(program, now).phase === "ended" ? "outside-season" : "open";
  }
  const mergedAt = item.mergedAt ?? item.closedAt;
  if (!mergedAt) return "outside-season";
  const day = dayInTimeZone(mergedAt, program.timeZone);
  return day >= program.startDate && day <= program.endDate ? "counts" : "outside-season";
}

function pointsFor(level: ProgramLevel, isIndustry: boolean): number {
  return isIndustry ? (level.industryPoints ?? level.points) : level.points;
}

function matches(pattern: string, label: string): boolean {
  return new RegExp(pattern, "i").test(label);
}

function joinWords(words: string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

// Project lists are long and checked for every item, so keep each one as a lower-case Set.
const repoSets = new WeakMap<string[], Set<string>>();

function includesRepo(projects: string[], fullName: string): boolean {
  let repos = repoSets.get(projects);
  if (!repos) {
    repos = new Set(projects.map((project) => project.toLowerCase()));
    repoSets.set(projects, repos);
  }
  return repos.has(fullName.toLowerCase());
}

/** The joined programs that any part of this card belongs to. */
export function programsOf(
  card: Card,
  programs: Program[],
  overrides: ProgramOverrides,
): Program[] {
  return programs.filter((program) =>
    [card.main, ...card.related].some((item) => isInProgram(program, item, overrides)),
  );
}
