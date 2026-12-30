"use client";

import { useSearchParams } from "next/navigation";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { CardGrid } from "@/components/contributions/card-grid";
import { stageText } from "@/components/contributions/paths";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { Icon } from "@/components/ui/icon";
import { Page } from "@/components/ui/page";
import { buttonStyles, inputStyles, sectionTitle } from "@/components/ui/styles";
import {
  countStages,
  finishedAt,
  inStage,
  matchesSearch,
  STAGES,
  stageNames,
  type Contribution,
  type Stage,
} from "@/lib/stages/stages";
import { usePreferences } from "@/lib/storage/use-preferences";
import { programsOf } from "@/programs/scoring";
import Link from "next/link";

type Tab = Stage | "all";
const TABS: Tab[] = [...STAGES, "all"];

/** One row that slides sideways on phones, so the first card stays in view. */
const scrollRow =
  "flex max-md:-mx-5 max-md:max-w-[100vw] max-md:overflow-x-auto max-md:px-5 max-md:py-1 md:flex-wrap";

/** Everything, one stage at a time. The choices live in the address, so Back and links work. */
export function ContributionsScreen() {
  const state = useContributions();
  const { basePath } = useWork();
  const { preferences } = usePreferences();
  const params = useSearchParams();

  const search = params.get("q") ?? "";
  const project = params.get("project") ?? "";
  const type = params.get("type") ?? "";
  const program = params.get("program") ?? "";
  const isNarrowed = Boolean(search.trim() || project || type || program);

  /** Changes the address without loading the page again. */
  function set(key: string, value: string) {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", next.size > 0 ? `?${next}` : window.location.pathname);
  }

  if (!state) {
    return (
      <Page title="Contributions">
        <WorkLoading />
      </Page>
    );
  }

  const matching = state.contributions.filter(
    (contribution) =>
      (!project || contribution.card.main.repo.fullName === project) &&
      (!type || (type === "pr") === (contribution.card.main.pr !== null)) &&
      (!program ||
        programsOf(contribution.card, state.programs, preferences.programOverrides).some(
          ({ id }) => id === program,
        )) &&
      matchesSearch(contribution, search.trim()),
  );
  const counts = countStages(matching);
  const total = STAGES.reduce((sum, stage) => sum + counts[stage], 0);
  const asked = params.get("stage");
  // Without a choice, open the first stage that has something in it.
  const tab = TABS.find((t) => t === asked) ?? TABS.find((t) => t === "all" || counts[t] > 0)!;
  const shown =
    tab !== "all"
      ? inStage(matching, tab)
      : [
          ...STAGES.flatMap((stage) => inStage(matching, stage)),
          // Issues the user only commented on would drown the rest, so they need a search.
          ...(search.trim() ? matching.filter(({ stage }) => stage === null) : []),
        ];
  const projects = [...new Set(state.contributions.map((c) => c.card.main.repo.fullName))].sort();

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
            onChange={(event) => set("q", event.target.value)}
            className={`${inputStyles} pl-12`}
          />
        </div>
      }
    >
      <WorkNotices />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <nav aria-label="Stages" className={`gap-1 ${scrollRow}`}>
          {TABS.map((t) => {
            const next = new URLSearchParams(params);
            next.set("stage", t);
            return (
              <Link
                key={t}
                href={`${basePath}/contributions?${next}`}
                aria-current={t === tab ? "page" : undefined}
                scroll={false}
                className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-4 text-[1.0625rem] font-medium transition-colors ${
                  t === tab ? "bg-raised" : "text-muted hover:text-ink"
                }`}
              >
                {t === "all" ? "Everything" : stageNames[t]}
                <span className={`font-semibold tabular-nums ${t === "all" ? "" : stageText[t]}`}>
                  {t === "all" ? total : counts[t]}
                </span>
              </Link>
            );
          })}
        </nav>
        <div className={`gap-2 ${scrollRow}`}>
          <Choice label="Project" value={project} onChange={(value) => set("project", value)}>
            <option value="">Every project</option>
            {projects.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Choice>
          <Choice label="Type" value={type} onChange={(value) => set("type", value)}>
            <option value="">PRs and issues</option>
            <option value="pr">Pull requests</option>
            <option value="issue">Issues</option>
          </Choice>
          {state.programs.length > 0 && (
            <Choice label="Program" value={program} onChange={(value) => set("program", value)}>
              <option value="">Any program</option>
              {state.programs.map(({ id, shortName }) => (
                <option key={id} value={id}>
                  {shortName}
                </option>
              ))}
            </Choice>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">
        {shown.length} shown
      </p>

      {shown.length === 0 ? (
        <div className="py-14">
          <h2 className={sectionTitle}>{isNarrowed ? "Nothing here matches" : emptyText[tab]}</h2>
          {isNarrowed && (
            <Link
              href={`${basePath}/contributions?stage=${tab}`}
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
      ) : tab === "done" ? (
        <DoneByMonth contributions={shown} />
      ) : (
        <CardGrid key={tab} contributions={shown} />
      )}
    </Page>
  );
}

const emptyText: Record<Tab, string> = {
  turn: "Nothing needs you right now",
  start: "Nothing to start",
  waiting: "You are not waiting for anyone",
  done: "Nothing finished yet",
  all: "Nothing here yet",
};

function Choice({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-h-12 max-w-52 shrink-0 rounded-xl bg-surface px-4 text-base"
    >
      {children}
    </select>
  );
}

function DoneByMonth({ contributions }: { contributions: Contribution[] }) {
  const months = new Map<string, Contribution[]>();
  for (const contribution of contributions) {
    const month = finishedAt(contribution.card).slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), contribution]);
  }
  return (
    <div className="space-y-11">
      {[...months].map(([month, list]) => (
        <section key={month}>
          <h2 className={`mb-5 ${sectionTitle}`}>
            {new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </h2>
          <CardGrid contributions={list} pageSize={8} />
        </section>
      ))}
    </div>
  );
}
