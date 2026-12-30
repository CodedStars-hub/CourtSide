import type { Card, FilterState, ItemKind, Label, MyRole, Progress } from "@/lib/types";
import {
  itemsOf,
  matchesFilters,
  matchesGroup,
  type FilterContext,
  type FilterGroup,
} from "./match";
import { actionLabels, kindNames, progressNames, roleNames } from "./words";

export interface FilterOption<Value> {
  value: Value;
  label: string;
  /** Cards you would see from this choice, given the other groups' filters. */
  count: number;
}

export interface FilterOptions {
  kind: FilterOption<"all" | ItemKind>[];
  labels: FilterOption<Label>[];
  /** Each organization, followed by its repos. */
  projects: FilterOption<string>[];
  /** Empty when no program is joined. */
  programs: FilterOption<string>[];
  roles: FilterOption<MyRole>[];
  progress: FilterOption<Progress>[];
  waitingOver: FilterOption<3 | 7 | 14>[];
  difficulty: FilterOption<string>[];
  githubLabels: FilterOption<string>[];
  deadlineThisWeek: FilterOption<true>[];
  snoozed: FilterOption<true>[];
}

/** The choices in every group. Ones with a count of 0 are kept, so they can be greyed out. */
export function getOptions(cards: Card[], f: FilterState, ctx: FilterContext): FilterOptions {
  /** `choose` returns the filters as if only this value were picked in its group. */
  function count<Value>(
    group: FilterGroup,
    choices: { value: Value; label: string }[],
    choose: (value: Value) => Partial<FilterState>,
  ): FilterOption<Value>[] {
    const others = cards.filter((card) => matchesFilters(card, f, ctx, group));
    return choices.map((choice) => {
      const chosen = { ...f, ...choose(choice.value) };
      const matching = others.filter((card) => matchesGroup(group, card, chosen, ctx));
      return { ...choice, count: matching.length };
    });
  }

  const programChoices = ctx.programs.map(({ id, name }) => ({ value: id, label: name }));
  if (programChoices.length > 0) programChoices.push({ value: "none", label: "No program" });
  const levelNames = ctx.programs.flatMap((program) => program.levels.map((level) => level.name));

  return {
    kind: count("kind", fromNames(kindNames), (kind) => ({ kind })),
    labels: count("labels", fromValues(actionLabels), (label) => ({ labels: [label] })),
    projects: count("projects", fromValues(listProjects(cards)), (name) => ({ projects: [name] })),
    programs: count("programs", programChoices, (id) => ({ programs: [id] })),
    roles: count("roles", fromNames(roleNames), (role) => ({ roles: [role] })),
    progress: count("progress", fromNames(progressNames), (step) => ({ progress: [step] })),
    waitingOver: count(
      "waitingOver",
      ([3, 7, 14] as const).map((days) => ({ value: days, label: `Over ${days} days` })),
      (days) => ({ waitingOver: days }),
    ),
    difficulty: count("difficulty", fromValues([...new Set(levelNames)]), (name) => ({
      difficulty: [name],
    })),
    githubLabels: count("githubLabels", fromValues(listGithubLabels(cards)), (label) => ({
      githubLabels: [label],
    })),
    deadlineThisWeek: count(
      "deadlineThisWeek",
      [{ value: true as const, label: "Deadline this week" }],
      () => ({ deadlineThisWeek: true }),
    ),
    snoozed: count("snoozed", [{ value: true as const, label: "Snoozed" }], () => ({
      snoozed: true,
    })),
  };
}

function fromValues<Value extends string>(values: Value[]) {
  return values.map((value) => ({ value, label: value as string }));
}

function fromNames<Value extends string>(names: Record<Value, string>) {
  return fromValues(Object.keys(names) as Value[]).map(({ value }) => ({
    value,
    label: names[value],
  }));
}

function listProjects(cards: Card[]): string[] {
  const repos = cards.flatMap(itemsOf).map((item) => item.repo);
  const owners = sortNames(repos.map((repo) => repo.owner));
  return owners.flatMap((owner) => [
    owner,
    ...sortNames(repos.filter((repo) => repo.owner === owner).map((repo) => repo.fullName)),
  ]);
}

/** Labels that differ only in upper and lower case are one choice. */
function listGithubLabels(cards: Card[]): string[] {
  const labels = new Map<string, string>();
  for (const label of cards.flatMap(itemsOf).flatMap((item) => item.labels)) {
    if (!labels.has(label.toLowerCase())) labels.set(label.toLowerCase(), label);
  }
  return sortNames([...labels.values()]);
}

function sortNames(names: string[]): string[] {
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}
