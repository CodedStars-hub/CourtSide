import type { FilterState } from "@/lib/types";
import { emptyFilters } from "./match";
import { actionLabels, progressNames, roleNames, sortNames } from "./words";

const MAX_TEXT = 200;
const MAX_VALUES = 50;

/** Reads filters from the page address. Anything it does not understand is ignored. */
export function parseFilters(params: URLSearchParams): FilterState {
  const kind = params.get("kind");
  const waiting = params.get("waiting");
  const sort = params.get("sort");
  const search = (params.get("q") ?? "").slice(0, MAX_TEXT);

  return {
    search: search.trim() ? search : "",
    kind: kind === "pr" || kind === "issue" ? kind : "all",
    labels: readList(params, "do", isOneOf(actionLabels)),
    projects: readList(params, "project", (value) => /^[\w.-]+(\/[\w.-]+)?$/.test(value)),
    programs: readList(params, "program", (value) => /^[\w-]+$/.test(value)),
    roles: readList(params, "role", isKeyOf(roleNames)),
    progress: readList(params, "progress", isKeyOf(progressNames)),
    waitingOver: waiting === "3" ? 3 : waiting === "7" ? 7 : waiting === "14" ? 14 : null,
    difficulty: readList(params, "difficulty", isText),
    githubLabels: readList(params, "label", isText),
    deadlineThisWeek: params.get("deadline") === "1",
    snoozed: params.get("snoozed") === "1",
    from: readDay(params.get("from")),
    to: readDay(params.get("to")),
    sort: sort && isKeyOf(sortNames)(sort) ? sort : emptyFilters.sort,
  };
}

/** Writes filters for the page address, always in the same order and without defaults. */
export function toSearchParams(f: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  const addAll = (key: string, values: string[]) =>
    values.forEach((value) => params.append(key, value));

  if (f.search.trim()) params.set("q", f.search);
  if (f.kind !== "all") params.set("kind", f.kind);
  addAll("do", f.labels);
  addAll("project", f.projects);
  addAll("program", f.programs);
  addAll("role", f.roles);
  addAll("progress", f.progress);
  if (f.waitingOver !== null) params.set("waiting", String(f.waitingOver));
  addAll("difficulty", f.difficulty);
  addAll("label", f.githubLabels);
  if (f.deadlineThisWeek) params.set("deadline", "1");
  if (f.snoozed) params.set("snoozed", "1");
  if (f.from) params.set("from", f.from);
  if (f.to) params.set("to", f.to);
  if (f.sort !== emptyFilters.sort) params.set("sort", f.sort);
  return params;
}

function readList<Value extends string>(
  params: URLSearchParams,
  key: string,
  isValid: (value: string) => value is Value,
): Value[];
function readList(
  params: URLSearchParams,
  key: string,
  isValid: (value: string) => boolean,
): string[];
function readList(params: URLSearchParams, key: string, isValid: (value: string) => boolean) {
  return [...new Set(params.getAll(key))].filter(isValid).slice(0, MAX_VALUES);
}

function isOneOf<Value extends string>(values: Value[]) {
  return (value: string): value is Value => (values as string[]).includes(value);
}

function isKeyOf<Key extends string>(names: Record<Key, string>) {
  // Object.hasOwn, so that "toString" and similar are not accepted.
  return (value: string): value is Key => Object.hasOwn(names, value);
}

function isText(value: string): boolean {
  return value.trim() !== "" && value.length <= MAX_TEXT;
}

/** Accepts only real days, so "2027-02-30" is ignored. */
function readDay(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  const isReal = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  return isReal ? value : null;
}
