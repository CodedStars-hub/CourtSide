import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles, inputStyles } from "@/components/ui/styles";
import { emptyFilters, type FilterOptions } from "@/lib/filters";
import type { FilterState } from "@/lib/types";
import { CheckboxGroup, Choice, groupTitle } from "./choices";
import { SavedViewList, SaveViewForm } from "./saved-views";

const column = "flex min-w-0 flex-col gap-5";

interface FilterPanelProps {
  titleId: string;
  filters: FilterState;
  onChange: (next: FilterState) => void;
  options: FilterOptions;
  variant: "needs-you" | "my-work";
  /** Such as "5 results". */
  results: string;
  canClear: boolean;
  onClose: () => void;
}

/** Everything behind the Filter button. Each choice applies at once. */
export function FilterPanel({
  titleId,
  filters,
  onChange,
  options,
  variant,
  results,
  canClear,
  onClose,
}: FilterPanelProps) {
  const progress =
    variant === "my-work"
      ? options.progress
      : options.progress.filter(({ value }) => value !== "merged" && value !== "closed");

  return (
    <div className="flex max-h-[inherit] flex-col">
      <div className="flex items-center justify-between border-b border-line py-1 pr-2 pl-4">
        <h2 id={titleId} className="font-semibold">
          Filters
        </h2>
        <button
          type="button"
          aria-label="Close filters"
          onClick={onClose}
          className="grid size-11 place-items-center rounded-lg hover:bg-sunken"
        >
          <Icon name="close" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:max-h-104">
        <SavedViewList filters={filters} onChange={onChange} />

        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 md:grid-cols-4">
          <div className={column}>
            <CheckboxGroup
              title="What to do"
              options={options.labels}
              chosen={filters.labels}
              onChange={(labels) => onChange({ ...filters, labels })}
            />
            <CheckboxGroup
              title="Program"
              options={options.programs}
              chosen={filters.programs}
              onChange={(programs) => onChange({ ...filters, programs })}
            />
          </div>
          <CheckboxGroup
            title="Progress"
            options={progress}
            chosen={filters.progress}
            onChange={(steps) => onChange({ ...filters, progress: steps })}
          />
          <div className={column}>
            <WaitingGroup filters={filters} onChange={onChange} options={options.waitingOver} />
            <CheckboxGroup
              title="My role"
              options={options.roles}
              chosen={filters.roles}
              onChange={(roles) => onChange({ ...filters, roles })}
            />
          </div>
          <div className={column}>
            <ProjectGroup filters={filters} onChange={onChange} options={options.projects} />
            {variant === "my-work" && <DateRange filters={filters} onChange={onChange} />}
          </div>
        </div>

        <MoreGroups filters={filters} onChange={onChange} options={options} />
        <SaveViewForm filters={filters} />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <button
          type="button"
          disabled={!canClear}
          onClick={() => onChange({ ...emptyFilters, sort: filters.sort })}
          className={`${buttonStyles.quiet} disabled:opacity-60`}
        >
          Clear all filters
        </button>
        <button type="button" onClick={onClose} className={buttonStyles.primary}>
          Show {results}
        </button>
      </div>
    </div>
  );
}

type GroupProps<Key extends keyof FilterOptions> = {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  options: FilterOptions[Key];
};

function WaitingGroup({ filters, onChange, options }: GroupProps<"waitingOver">) {
  return (
    <fieldset>
      <legend className={groupTitle}>Waiting for</legend>
      <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-1">
        <Choice
          type="radio"
          name="waiting"
          label="Any time"
          checked={filters.waitingOver === null}
          onChange={() => onChange({ ...filters, waitingOver: null })}
        />
        {options.map(({ value, label, count }) => (
          <Choice
            key={value}
            type="radio"
            name="waiting"
            label={label}
            count={count}
            checked={filters.waitingOver === value}
            onChange={() => onChange({ ...filters, waitingOver: value })}
          />
        ))}
      </div>
    </fieldset>
  );
}

function ProjectGroup({ filters, onChange, options }: GroupProps<"projects">) {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const found = options.filter(({ label }) => label.toLowerCase().includes(wanted));

  return (
    <CheckboxGroup
      title="Project"
      options={found}
      chosen={filters.projects}
      onChange={(projects) => onChange({ ...filters, projects })}
      isLong
      // Repos sit under their organization.
      isIndented={(value) => value.includes("/")}
      emptyText="No project with that name."
    >
      <input
        type="search"
        aria-label="Find a project"
        placeholder="Find a project"
        autoComplete="off"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className={`${inputStyles} mb-1`}
      />
    </CheckboxGroup>
  );
}

function DateRange({ filters, onChange }: Omit<GroupProps<"projects">, "options">) {
  const fields = [
    { key: "from", label: "From" },
    { key: "to", label: "Until" },
  ] as const;
  return (
    <fieldset>
      <legend className={groupTitle}>Merged or closed</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
        {fields.map(({ key, label }) => (
          <label key={key} className="min-w-0 text-sm">
            {label}
            <input
              type="date"
              value={filters[key] ?? ""}
              onChange={(event) => onChange({ ...filters, [key]: event.target.value || null })}
              className={`${inputStyles} mt-1 min-w-0`}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function MoreGroups({
  filters,
  onChange,
  options,
}: Omit<GroupProps<"projects">, "options"> & {
  options: FilterOptions;
}) {
  const activeCount =
    filters.difficulty.length +
    filters.githubLabels.length +
    Number(filters.deadlineThisWeek) +
    Number(filters.snoozed);

  return (
    <details className="group mt-5 border-t border-line pt-2">
      <summary className="flex min-h-11 list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <Icon name="chevron" className="size-4 group-open:rotate-180" />
        More
        {activeCount > 0 && <span className="font-normal text-muted">{activeCount} active</span>}
      </summary>
      <div className="mt-2 grid gap-x-8 gap-y-5 sm:grid-cols-2 md:grid-cols-3">
        <CheckboxGroup
          title="Difficulty"
          options={options.difficulty}
          chosen={filters.difficulty}
          onChange={(difficulty) => onChange({ ...filters, difficulty })}
        />
        <CheckboxGroup
          title="GitHub label"
          options={options.githubLabels}
          chosen={filters.githubLabels}
          onChange={(githubLabels) => onChange({ ...filters, githubLabels })}
          isLong
        />
        <fieldset>
          <legend className={groupTitle}>Other</legend>
          {options.deadlineThisWeek.map(({ label, count }) => (
            <Choice
              key={label}
              type="checkbox"
              label={label}
              count={count}
              checked={filters.deadlineThisWeek}
              onChange={(deadlineThisWeek) => onChange({ ...filters, deadlineThisWeek })}
            />
          ))}
          {options.snoozed.map(({ label, count }) => (
            <Choice
              key={label}
              type="checkbox"
              label={label}
              count={count}
              checked={filters.snoozed}
              onChange={(snoozed) => onChange({ ...filters, snoozed })}
            />
          ))}
        </fieldset>
      </div>
    </details>
  );
}
