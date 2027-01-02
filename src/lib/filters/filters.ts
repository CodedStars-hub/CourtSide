import { finishedAt, inStage, STAGES, stageNames, type Contribution } from "@/lib/stages/stages";

import { getItemProgress } from "@/lib/stages/progress";
import type { MyRole, Program, Repo } from "@/lib/types";

export interface FilterOption {
  value: string;
  label: string;
  matches: (contribution: Contribution) => boolean;
}

export interface FilterGroup {
  /** Its name in the address, such as "review" in ?review=approved. */
  key: string;
  label: string;
  options: FilterOption[];
  /** Only one can be on at a time, such as "Last 7 days". */
  isSingle?: boolean;
}

/** What is switched on: group key -> option values. */
export type ChosenFilters = Record<string, string[]>;

/** Filters that only make sense for open work. */
export const OPEN_ONLY = ["step", "review", "problem"];

const DAY_MS = 86_400_000;
const MOST_LABELS = 12;

/** Every filter this work can use. Projects and labels come from the work itself. */
export function getFilterGroups(
  contributions: Contribution[],
  programs: Program[],
  isInProgram: (contribution: Contribution, programId: string) => boolean,
  now: string,
): FilterGroup[] {
  return [
    {
      key: "step",
      label: "Next step",
      options: (["turn", "waiting", "start"] as const).map((stage) =>
        option(stage, stageNames[stage], (contribution) => contribution.stage === stage),
      ),
    },
    {
      key: "role",
      label: "Your part",
      options: [
        option("author", "You opened it", hasRole("author")),
        option("assignee", "You are assigned", hasRole("assignee")),
        option("commenter", "You commented", hasRole("commenter")),
      ],
    },
    {
      key: "review",
      label: "Review",
      options: [
        option("draft", "Draft", ({ card: { main } }) => isOpenPr(main) && main.pr!.isDraft),
        option("waiting", "Not reviewed yet", hasReview("waiting")),
        option("changes", "Changes requested", hasReview("changes")),
        option("approved", "Approved", hasReview("approved")),
      ],
    },
    {
      key: "problem",
      label: "Problems",
      options: [
        option(
          "checks",
          "Failing checks",
          ({ card: { main } }) =>
            isOpenPr(main) && main.pr!.checks.some((check) => check.state === "failing"),
        ),
        option(
          "conflict",
          "Merge conflict",
          ({ card: { main } }) => isOpenPr(main) && main.pr!.mergeable === "conflict",
        ),
        option("quiet", "No reply for a while", ({ isReminderDue }) => isReminderDue),
      ],
    },
    {
      key: "updated",
      label: "Last activity",
      isSingle: true,
      options: [7, 30, 90].map((days) =>
        option(`${days}`, `Last ${days} days`, ({ card }) => {
          const age = Date.parse(now) - Date.parse(lastActivity(card.main));
          return age < days * DAY_MS;
        }),
      ),
    },
    {
      key: "program",
      label: "Program",
      options: programs.map(({ id, shortName }) =>
        option(id, shortName, (contribution) => isInProgram(contribution, id)),
      ),
    },
    {
      key: "project",
      label: "Project",
      options: mostCommon(contributions.map(({ card }) => [card.main.repo.fullName])).map((name) =>
        option(name, name, ({ card }) => card.main.repo.fullName === name),
      ),
    },
    {
      key: "label",
      label: "Label",
      options: mostCommon(contributions.map(labelsOf))
        .slice(0, MOST_LABELS)
        .map((label) =>
          option(label, label, (contribution) => labelsOf(contribution).includes(label)),
        ),
    },
  ];
}

/** Any choice within a group is enough, but every group with a choice has to match. */
export function matchesFilters(
  contribution: Contribution,
  groups: FilterGroup[],
  chosen: ChosenFilters,
): boolean {
  // Issues the user only commented on would drown the rest, so they have to be asked for.
  if (contribution.stage === null && !chosen.role?.includes("commenter")) return false;
  return groups.every(({ key, options }) => {
    const values = chosen[key] ?? [];
    if (values.length === 0) return true;
    return options.some(({ value, matches }) => values.includes(value) && matches(contribution));
  });
}

/** How many each option of a group would show, with the choices in the other groups kept. */
export function countOptions(
  contributions: Contribution[],
  groups: FilterGroup[],
  chosen: ChosenFilters,
  group: FilterGroup,
): Map<string, number> {
  return new Map(
    group.options.map(({ value }) => {
      const withOption = { ...chosen, [group.key]: [value] };
      return [value, contributions.filter((c) => matchesFilters(c, groups, withOption)).length];
    }),
  );
}

export type Order = "action" | "project" | "newest" | "oldest";

export const orderNames: Record<Order, string> = {
  action: "Needs action first",
  project: "Grouped by project",
  newest: "Newest first",
  oldest: "Oldest first",
};

export function orderContributions(contributions: Contribution[], order: Order): Contribution[] {
  if (order === "action") {
    return [
      ...STAGES.flatMap((stage) => inStage(contributions, stage)),
      ...contributions.filter(({ stage }) => stage === null),
    ];
  }
  const date = ({ card }: Contribution) =>
    Date.parse(card.main.state === "open" ? card.main.createdAt : finishedAt(card));
  const direction = order === "oldest" ? 1 : -1;
  return contributions.toSorted((a, b) => direction * (date(a) - date(b)));
}

export interface ProjectGroup {
  repo: Repo;
  contributions: Contribution[];
}

/**
 * One group for each project, so a busy week in one project cannot bury the others.
 * Open source comes first, then the projects with the most work.
 */
export function groupByProject(
  contributions: Contribution[],
  isOpenSource: (repo: Repo) => boolean,
): ProjectGroup[] {
  const groups = new Map<string, ProjectGroup>();
  for (const contribution of contributions) {
    const { repo } = contribution.card.main;
    const group = groups.get(repo.fullName) ?? { repo, contributions: [] };
    group.contributions.push(contribution);
    groups.set(repo.fullName, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(isOpenSource(b.repo)) - Number(isOpenSource(a.repo)) ||
      b.contributions.length - a.contributions.length ||
      a.repo.fullName.localeCompare(b.repo.fullName),
  );
}

type Item = Contribution["card"]["main"];

function option(
  value: string,
  label: string,
  matches: (contribution: Contribution) => boolean,
): FilterOption {
  return { value, label, matches };
}

function isOpenPr(item: Item): boolean {
  return item.state === "open" && item.pr !== null;
}

/** For finished work, comments after the end do not count as activity. */
function lastActivity(item: Item): string {
  return item.state === "open"
    ? item.updatedAt
    : (item.mergedAt ?? item.closedAt ?? item.updatedAt);
}

/** An issue you were assigned to shares a card with the pull request that fixes it. */
function hasRole(role: MyRole) {
  return ({ card }: Contribution) =>
    [card.main, ...card.related].some((item) => item.myRoles.includes(role));
}

function hasReview(wanted: "waiting" | "changes" | "approved") {
  return ({ card: { main } }: Contribution) => {
    if (!isOpenPr(main) || main.pr!.isDraft) return false;
    const [progress] = getItemProgress(main);
    if (progress === "changes-requested") return wanted === "changes";
    if (progress === "approved") return wanted === "approved";
    return wanted === "waiting";
  };
}

function labelsOf({ card }: Contribution): string[] {
  return [...new Set([card.main, ...card.related].flatMap((item) => item.labels))];
}

/** Each name once, the most used first. */
function mostCommon(lists: string[][]): string[] {
  const counts = new Map<string, number>();
  for (const name of lists.flat()) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .map(([name]) => name);
}
