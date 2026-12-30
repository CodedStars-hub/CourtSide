import type { Card, FilterState, Program } from "@/lib/types";
import { emptyFilters } from "./match";
import { toSearchParams } from "./url";
import { kindNames, progressNames, roleNames } from "./words";

export interface Chip {
  key: string;
  label: string;
  /** The filters without this chip. */
  remove: FilterState;
}

type ListGroup =
  "labels" | "projects" | "programs" | "roles" | "progress" | "difficulty" | "githubLabels";

/** One removable chip for each active filter. Sorting is not a filter. */
export function getChips(f: FilterState, programs: Program[]): Chip[] {
  const chips: Chip[] = [];

  function addList<Group extends ListGroup>(
    group: Group,
    getLabel: (value: FilterState[Group][number]) => string,
  ) {
    const values: FilterState[Group][number][] = f[group];
    for (const value of values) {
      chips.push({
        key: `${group}:${value}`,
        label: getLabel(value),
        remove: { ...f, [group]: values.filter((other) => other !== value) },
      });
    }
  }

  function addOne(key: keyof FilterState, label: string) {
    chips.push({ key, label, remove: { ...f, [key]: emptyFilters[key] } });
  }

  const programName = (id: string) =>
    id === "none" ? "No program" : (programs.find((p) => p.id === id)?.shortName ?? id);

  if (f.search.trim()) addOne("search", `Search: ${f.search.trim()}`);
  if (f.kind !== "all") addOne("kind", kindNames[f.kind]);
  addList("labels", (label) => label);
  addList("projects", (project) => project);
  addList("programs", programName);
  addList("roles", (role) => roleNames[role]);
  addList("progress", (step) => progressNames[step]);
  if (f.waitingOver !== null) addOne("waitingOver", `Waiting over ${f.waitingOver} days`);
  addList("difficulty", (level) => level);
  addList("githubLabels", (label) => `Label: ${label}`);
  if (f.deadlineThisWeek) addOne("deadlineThisWeek", "Deadline this week");
  if (f.snoozed) addOne("snoozed", "Snoozed");
  if (f.from) addOne("from", `From ${f.from}`);
  if (f.to) addOne("to", `Until ${f.to}`);
  return chips;
}

export function isFiltering(f: FilterState): boolean {
  return toSearchParams({ ...f, sort: emptyFilters.sort }).toString() !== "";
}

/** How many Do now cards the filters are hiding. */
export function countHiddenDoNow(allCards: Card[], visibleCards: Card[]): number {
  const visible = new Set(visibleCards.map((card) => card.id));
  return allCards.filter((card) => card.verdict.lane === "do-now" && !visible.has(card.id)).length;
}
