"use client";

import Link from "next/link";
import { useState } from "react";
import { useProjectColor } from "@/components/app/project-colors";
import { useWork } from "@/components/app/work-provider";
import { Icon } from "@/components/ui/icon";
import { buttonStyles, linkStyles, panelStyles } from "@/components/ui/styles";
import { countOptions, type ChosenFilters, type FilterGroup } from "@/lib/filters/filters";
import type { Contribution } from "@/lib/stages/stages";

const ALWAYS_SHOWN = ["project", "step"];
const MOST_OPTIONS = 8;

interface FilterProps {
  groups: FilterGroup[];
  chosen: ChosenFilters;
  onChange: (key: string, values: string[]) => void;
}

/** The filters that are not needed every day. The two main ones are always on the page. */
export function FilterPanel({
  id,
  contributions,
  groups,
  chosen,
  onChange,
}: FilterProps & { id: string; contributions: Contribution[] }) {
  const { basePath } = useWork();
  return (
    <section id={id} aria-label="Filters" className={`mb-6 p-6 sm:p-8 ${panelStyles}`}>
      <div className="space-y-6">
        {groups
          .filter(({ key }) => !ALWAYS_SHOWN.includes(key))
          .map((group) => (
            <FilterRow
              key={group.key}
              group={group}
              contributions={contributions}
              groups={groups}
              chosen={chosen}
              onChange={onChange}
            />
          ))}
      </div>
      <p className="mt-7 border-t border-line-strong pt-5 text-muted">
        <Link href={`${basePath}/settings#projects`} className={linkStyles}>
          Change project colors
        </Link>
      </p>
    </section>
  );
}

/** One kind of filter. A number says how many each option would show. */
export function FilterRow({
  group,
  contributions,
  groups,
  chosen,
  onChange,
  isSliding = false,
  children,
}: FilterProps & {
  group: FilterGroup;
  contributions: Contribution[];
  /** On phones, one line that slides sideways, so the cards stay in view. */
  isSliding?: boolean;
  /** Shown before the options. */
  children?: React.ReactNode;
}) {
  const colorOf = useProjectColor();
  const [isLong, setIsLong] = useState(false);
  const { key, label, isSingle } = group;
  const values = chosen[key] ?? [];
  const counts = countOptions(contributions, groups, chosen, group);
  // Options that would show nothing are only in the way.
  const useful = group.options.filter(
    ({ value }) => (counts.get(value) ?? 0) > 0 || values.includes(value),
  );
  // These two come from the work itself, so the most used here goes first.
  if (key === "project" || key === "label") {
    useful.sort((a, b) => (counts.get(b.value) ?? 0) - (counts.get(a.value) ?? 0));
  }
  const options = isLong
    ? useful
    : useful.filter(({ value }, index) => index < MOST_OPTIONS || values.includes(value));
  const left = useful.length - options.length;
  if (useful.length === 0 && !children) return null;

  function toggle(value: string) {
    if (values.includes(value))
      onChange(
        key,
        values.filter((other) => other !== value),
      );
    else onChange(key, isSingle ? [value] : [...values, value]);
  }

  return (
    <div role="group" aria-label={label} className="gap-6 md:flex">
      <p aria-hidden="true" className="shrink-0 font-semibold max-md:mb-2.5 md:w-30 md:pt-2.5">
        {label}
      </p>
      <div className={`min-w-0 gap-2 ${isSliding ? "md:flex md:flex-wrap" : "flex flex-wrap"}`}>
        {children}
        <div
          className={
            isSliding
              ? "flex gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:py-2 max-md:*:shrink-0 md:contents"
              : "contents"
          }
        >
          {options.map((option) => {
            const isOn = values.includes(option.value);
            const count = counts.get(option.value) ?? 0;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(option.value)}
                className={`flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3.5 text-left transition-opacity ${
                  isOn ? "bg-action font-medium text-on-action" : "bg-raised hover:opacity-85"
                }`}
              >
                {key === "project" && (
                  <span
                    aria-hidden="true"
                    className="size-3.5 shrink-0 rounded-[0.25rem]"
                    style={{ background: colorOf(option.value) }}
                  />
                )}
                <span className="min-w-0 wrap-anywhere">
                  {key === "project" ? option.label.split("/")[1] : option.label}
                </span>
                <span className={`tabular-nums ${isOn ? "" : "text-muted"}`}>{count}</span>
              </button>
            );
          })}
          {left > 0 && (
            <button
              type="button"
              onClick={() => setIsLong(true)}
              className={`px-3 ${buttonStyles.quiet}`}
            >
              {left} more
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** What is switched on, so it stays visible while the panel is closed. One press removes it. */
export function ActiveFilters({ groups, chosen, onChange }: FilterProps) {
  return groups.flatMap(({ key, label, options }) =>
    (chosen[key] ?? []).map((value) => {
      const name = options.find((option) => option.value === value)?.label ?? value;
      return (
        <button
          key={`${key}:${value}`}
          type="button"
          onClick={() =>
            onChange(
              key,
              chosen[key].filter((other) => other !== value),
            )
          }
          aria-label={`Remove filter ${label}: ${name}`}
          className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-line-strong px-3.5 text-left hover:bg-surface"
        >
          <span className="min-w-0 wrap-anywhere">{name}</span>
          <Icon name="close" className="size-4 text-muted" />
        </button>
      );
    }),
  );
}
