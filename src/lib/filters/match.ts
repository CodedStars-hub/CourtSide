import type { Card, FilterState, Program, ProgramOverrides, WorkItem } from "@/lib/types";
import { findLevels, getSeasonPhase, isInProgram } from "@/programs/scoring";
import { dayInTimeZone } from "@/programs/dates";
import { getItemProgress } from "./progress";
import { matchesSearch } from "./search";
import { sortCards } from "./sort";

export interface FilterContext {
  now: string;
  /** The visitor's time zone, so "from 1 Jan" means their 1 Jan. */
  timeZone: string;
  me: string;
  /** Joined programs. */
  programs: Program[];
  programOverrides: ProgramOverrides;
  /** Card ids. */
  snoozedIds: string[];
}

export const emptyFilters: FilterState = {
  search: "",
  kind: "all",
  labels: [],
  projects: [],
  programs: [],
  roles: [],
  progress: [],
  waitingOver: null,
  difficulty: [],
  githubLabels: [],
  deadlineThisWeek: false,
  snoozed: false,
  from: null,
  to: null,
  sort: "urgent",
};

const DAY_MS = 86_400_000;

type Matcher = (card: Card, f: FilterState, ctx: FilterContext) => boolean;

/** One check per group. A group with nothing chosen lets every card through. */
const matchers = {
  search: (card, f) => matchesSearch(card, f.search),

  kind: (card, f) =>
    f.kind === "all" || itemsOf(card).some((item) => (item.pr ? "pr" : "issue") === f.kind),

  labels: (card, f) =>
    f.labels.length === 0 || card.verdict.reasons.some((reason) => f.labels.includes(reason.label)),

  projects: (card, f) => {
    if (f.projects.length === 0) return true;
    const chosen = f.projects.map((project) => project.toLowerCase());
    return itemsOf(card).some(
      ({ repo }) =>
        chosen.includes(repo.owner.toLowerCase()) || chosen.includes(repo.fullName.toLowerCase()),
    );
  },

  programs: (card, f, ctx) => {
    if (f.programs.length === 0) return true;
    const joined = programsOf(card, ctx).map((program) => program.id);
    if (joined.length === 0) return f.programs.includes("none");
    return joined.some((id) => f.programs.includes(id));
  },

  roles: (card, f) =>
    f.roles.length === 0 ||
    itemsOf(card).some((item) => item.myRoles.some((role) => f.roles.includes(role))),

  progress: (card, f) =>
    f.progress.length === 0 ||
    itemsOf(card).some((item) => getItemProgress(item).some((step) => f.progress.includes(step))),

  waitingOver: (card, f, ctx) => {
    if (f.waitingOver === null) return true;
    const waited = Date.parse(ctx.now) - Date.parse(card.verdict.since);
    return card.verdict.state !== "finished" && waited > f.waitingOver * DAY_MS;
  },

  difficulty: (card, f, ctx) =>
    f.difficulty.length === 0 ||
    itemsOf(card).some((item) =>
      ctx.programs.some((program) =>
        findLevels(program, item.labels).some((level) => f.difficulty.includes(level.name)),
      ),
    ),

  githubLabels: (card, f) => {
    if (f.githubLabels.length === 0) return true;
    const chosen = f.githubLabels.map((label) => label.toLowerCase());
    return itemsOf(card).some((item) =>
      item.labels.some((label) => chosen.includes(label.toLowerCase())),
    );
  },

  deadlineThisWeek: (card, f, ctx) =>
    !f.deadlineThisWeek ||
    (card.verdict.state !== "finished" &&
      programsOf(card, ctx).some((program) => {
        const { phase, daysLeft } = getSeasonPhase(program, ctx.now);
        return phase === "running" && daysLeft <= 7;
      })),

  snoozed: (card, f, ctx) => !f.snoozed || ctx.snoozedIds.includes(card.id),

  dates: (card, f, ctx) => {
    if (!f.from && !f.to) return true;
    return itemsOf(card).some((item) => {
      const finishedAt = item.mergedAt ?? item.closedAt;
      if (!finishedAt) return false;
      const day = dayInTimeZone(finishedAt, ctx.timeZone);
      return (!f.from || day >= f.from) && (!f.to || day <= f.to);
    });
  },
} satisfies Record<string, Matcher>;

export type FilterGroup = keyof typeof matchers;

/** Does the card pass every group, leaving out `except`? Counts beside choices need that. */
export function matchesFilters(
  card: Card,
  f: FilterState,
  ctx: FilterContext,
  except?: FilterGroup,
): boolean {
  return Object.entries<Matcher>(matchers).every(
    ([group, matcher]) => group === except || matcher(card, f, ctx),
  );
}

export function matchesGroup(
  group: FilterGroup,
  card: Card,
  f: FilterState,
  ctx: FilterContext,
): boolean {
  const matcher: Matcher = matchers[group];
  return matcher(card, f, ctx);
}

export function applyFilters(cards: Card[], f: FilterState, ctx: FilterContext): Card[] {
  return sortCards(
    cards.filter((card) => matchesFilters(card, f, ctx)),
    f.sort,
  );
}

export function itemsOf(card: Card): WorkItem[] {
  return [card.main, ...card.related];
}

function programsOf(card: Card, ctx: FilterContext): Program[] {
  return ctx.programs.filter((program) =>
    itemsOf(card).some((item) => isInProgram(program, item, ctx.programOverrides)),
  );
}
