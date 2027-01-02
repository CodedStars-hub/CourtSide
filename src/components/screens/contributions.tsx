"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useContributions } from "@/components/app/contributions-provider";
import { HiddenActions, ScopeSwitch } from "@/components/app/scope-switch";
import { useWork } from "@/components/app/work-provider";
import { CardGrid } from "@/components/contributions/card-grid";
import { ActiveFilters, FilterPanel, FilterRow } from "@/components/contributions/filter-panel";
import { tabColors } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { Icon } from "@/components/ui/icon";
import { Page } from "@/components/ui/page";
import { buttonStyles, inputStyles, sectionTitle } from "@/components/ui/styles";
import {
  getFilterGroups,
  groupByProject,
  matchesFilters,
  OPEN_ONLY,
  orderContributions,
  orderNames,
  type ChosenFilters,
  type Order,
  type ProjectGroup,
} from "@/lib/filters/filters";
import { matchesSearch, type Contribution } from "@/lib/stages/stages";
import { isInTab, tabHints, tabNames, TABS, type Tab } from "@/lib/stages/tabs";
import { usePreferences } from "@/lib/storage/use-preferences";
import { programsOf } from "@/programs/scoring";

const ORDERS = Object.keys(orderNames) as Order[];
/** Enough to see what a project is about. Its own link shows the rest. */
const CARDS_PER_PROJECT = 4;

/** One row that slides sideways on phones, so the first card stays in view. */
const scrollRow =
  "flex max-md:-mx-5 max-md:max-w-[100vw] max-md:overflow-x-auto max-md:px-5 max-md:py-1 md:flex-wrap";

/** Everything, one plain tab at a time. The choices live in the address, so Back and links work. */
export function ContributionsScreen() {
  const state = useContributions();
  const { basePath } = useWork();
  const { preferences } = usePreferences();
  const params = useSearchParams();

  const [isFiltering, setIsFiltering] = useState(false);

  /** Changes the address without loading the page again. */
  function set(key: string, values: string[]) {
    const next = new URLSearchParams(window.location.search);
    next.delete(key);
    for (const value of values) if (value) next.append(key, value);
    window.history.replaceState(null, "", next.size > 0 ? `?${next}` : window.location.pathname);
  }

  if (!state) {
    return (
      <Page title="Contributions">
        <WorkLoading />
      </Page>
    );
  }

  const { programs, now, kindOf, scope } = state;
  const groups = getFilterGroups(
    state.contributions,
    programs,
    ({ card }, programId) =>
      programsOf(card, programs, preferences.programOverrides).some(({ id }) => id === programId),
    now,
  );
  const chosen: ChosenFilters = Object.fromEntries(
    groups.map(({ key }) => [key, params.getAll(key)]),
  );
  const chosenCount = Object.values(chosen).flat().length;
  const search = params.get("q") ?? "";
  const isNarrowed = Boolean(search.trim() || chosenCount > 0);

  const tab = TABS.find((t) => t === params.get("tab")) ?? "open";
  const isOpenTab = tab === "open" || tab === "issues";
  const order = ORDERS.find((o) => o === params.get("order")) ?? (isOpenTab ? "action" : "project");

  /** The work in a tab, before the filters. */
  const inTab = (list: Contribution[], t: Tab) =>
    list.filter((c) => isInTab(c, t) && matchesSearch(c, search.trim()));
  // Another tab opens without the filters that only fit open work, so count it like that too.
  const forOtherTabs = Object.fromEntries(
    Object.entries(chosen).filter(([key]) => !OPEN_ONLY.includes(key)),
  );
  const countTab = (t: Tab) =>
    inTab(state.contributions, t).filter((c) =>
      matchesFilters(c, groups, t === tab ? chosen : forOtherTabs),
    ).length;

  const here = inTab(state.contributions, tab);
  const shown = orderContributions(
    here.filter((c) => matchesFilters(c, groups, chosen)),
    order,
  );
  const withoutProject = { ...chosen, project: [] };
  const anywhere = inTab(state.everything, tab).filter((c) =>
    matchesFilters(c, groups, withoutProject),
  );
  const openSourceCount = anywhere.filter(
    ({ card }) => kindOf(card.main.repo) === "open-source",
  ).length;
  const projects = groupByProject(shown, (repo) => kindOf(repo) === "open-source");

  const row = { isSliding: true, contributions: here, groups, chosen, onChange: set };
  const projectFilter = groups.find(({ key }) => key === "project")!;
  const stepFilter = groups.find(({ key }) => key === "step")!;
  // Starts the grid again at its first page whenever the choices change.
  const gridKey = `${tab} ${order} ${scope} ${JSON.stringify(chosen)}`;

  return (
    <Page
      title="Contributions"
      aside={
        <div className="relative w-full sm:w-85">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Search contributions"
            placeholder="Search"
            autoComplete="off"
            maxLength={200}
            defaultValue={search}
            onChange={(event) => set("q", [event.target.value])}
            className={`${inputStyles} pl-12`}
          />
        </div>
      }
    >
      <WorkNotices />
      <nav aria-label="Kinds of work" className={`gap-1 border-b border-line pb-3 ${scrollRow}`}>
        {TABS.map((t) => (
          <TabLink key={t} tab={t} count={countTab(t)} isCurrent={t === tab} />
        ))}
      </nav>
      <p className="mt-4 mb-6 text-muted max-md:sr-only">{tabHints[tab]}</p>

      <div className="mb-5 space-y-4 max-md:mt-5 max-md:space-y-3">
        <FilterRow {...row} group={projectFilter}>
          <ScopeSwitch
            counts={{
              all: anywhere.length,
              "open-source": openSourceCount,
              personal: anywhere.length - openSourceCount,
            }}
            // The chosen project may not be part of the new choice.
            onSwitch={() => set("project", [])}
          />
        </FilterRow>
        {(isOpenTab || tab === "all") && <FilterRow {...row} group={stepFilter} />}
      </div>

      <div className="mb-7 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={isFiltering}
          aria-controls="filters"
          onClick={() => setIsFiltering(!isFiltering)}
          className={buttonStyles.secondary}
        >
          <Icon name="filter" className="size-5" />
          More filters
        </button>
        <select
          aria-label="Order"
          value={order}
          onChange={(event) => set("order", [event.target.value])}
          className="min-h-11 rounded-xl bg-surface px-4"
        >
          {ORDERS.map((o) => (
            <option key={o} value={o}>
              {orderNames[o]}
            </option>
          ))}
        </select>
        <ActiveFilters groups={groups} chosen={chosen} onChange={set} />
        {chosenCount > 0 && (
          <button
            type="button"
            onClick={() => groups.forEach(({ key }) => set(key, []))}
            className={`px-2 ${buttonStyles.quiet}`}
          >
            Clear all
          </button>
        )}
      </div>
      {isFiltering && (
        <FilterPanel
          id="filters"
          contributions={here}
          groups={groups}
          chosen={chosen}
          onChange={set}
        />
      )}
      <p role="status" className="sr-only">
        {shown.length} shown
      </p>

      {shown.length === 0 ? (
        <div className="py-14">
          <h2 className={sectionTitle}>{isNarrowed ? "Nothing here matches" : emptyText[tab]}</h2>
          {isNarrowed && (
            <Link
              href={`${basePath}/contributions?tab=${tab}`}
              // The search box keeps its own text, so a new page is the simplest way to clear it.
              onClick={() => {
                const box = document.querySelector<HTMLInputElement>("main input[type=search]");
                if (box) box.value = "";
              }}
              className={`mt-5 ${buttonStyles.secondary}`}
            >
              Clear search and filters
            </Link>
          )}
        </div>
      ) : order === "project" && projects.length > 1 ? (
        <div className="space-y-12">
          {projects.map((project) => (
            <ProjectSection
              key={project.repo.fullName}
              project={project}
              onOpen={() => set("project", [project.repo.fullName])}
            />
          ))}
        </div>
      ) : (
        <CardGrid key={gridKey} contributions={shown} />
      )}
      {(isOpenTab || tab === "all") && <HiddenActions />}
    </Page>
  );
}

const emptyText: Record<Tab, string> = {
  open: "You have no open pull requests",
  merged: "Nothing merged yet",
  closed: "No pull request was closed without merging",
  issues: "No open issues",
  "closed-issues": "No closed issues",
  all: "Nothing here yet",
};

function TabLink({ tab, count, isCurrent }: { tab: Tab; count: number; isCurrent: boolean }) {
  const { basePath } = useWork();
  const params = new URLSearchParams(useSearchParams());
  if (!isCurrent) for (const key of [...OPEN_ONLY, "order"]) params.delete(key);
  params.set("tab", tab);
  return (
    <Link
      href={`${basePath}/contributions?${params}`}
      aria-current={isCurrent ? "page" : undefined}
      scroll={false}
      className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-4 text-[1.0625rem] font-medium transition-colors ${
        isCurrent ? "bg-raised" : "text-muted hover:text-ink"
      }`}
    >
      {tabNames[tab]}
      <span className={`font-semibold tabular-nums ${tabColors[tab]}`}>{count}</span>
    </Link>
  );
}

/** A few cards of one project, and a way to see only that project. */
function ProjectSection({ project, onOpen }: { project: ProjectGroup; onOpen: () => void }) {
  const { repo, contributions } = project;
  return (
    <section aria-label={repo.fullName}>
      <div className="mb-5 flex items-center gap-3.5">
        <ProjectTile repo={repo} isSmall />
        <h2 className={`min-w-0 wrap-anywhere ${sectionTitle}`}>
          {repo.name} <span className="text-muted tabular-nums">{contributions.length}</span>
        </h2>
        {contributions.length > CARDS_PER_PROJECT && (
          <button
            type="button"
            onClick={() => {
              onOpen();
              window.scrollTo({ top: 0 });
            }}
            className={`ml-auto shrink-0 ${buttonStyles.secondary}`}
          >
            See all {contributions.length}
            <span className="sr-only"> in {repo.name}</span>
          </button>
        )}
      </div>
      <CardGrid contributions={contributions.slice(0, CARDS_PER_PROJECT)} />
    </section>
  );
}
