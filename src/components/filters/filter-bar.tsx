"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles, inputStyles } from "@/components/ui/styles";
import {
  applyFilters,
  getChips,
  getOptions,
  isFiltering,
  sortNames,
  type FilterContext,
} from "@/lib/filters";
import type { Card, FilterState, SortBy } from "@/lib/types";
import { FilterChips } from "./filter-chips";
import { FilterPanel } from "./filter-panel";

/** Must match Tailwind's `sm`, where the bottom sheet becomes a panel in the page. */
const WIDE_SCREEN = "(min-width: 40rem)";

export interface FilterBarProps {
  cards: Card[];
  filters: FilterState;
  onChange: (next: FilterState) => void;
  context: FilterContext;
  variant: "needs-you" | "my-work";
}

export function FilterBar({ cards, filters, onChange, context, variant }: FilterBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const options = getOptions(cards, filters, context);
  const chips = getChips(filters, context.programs);
  const resultCount = applyFilters(cards, filters, context).length;
  const results = `${resultCount} ${resultCount === 1 ? "result" : "results"}`;
  // Search and All / PRs / Issues are already in view, so the button counts the rest.
  const panelCount = chips.filter((chip) => chip.key !== "search" && chip.key !== "kind").length;

  // The same <dialog> is a sheet over the page on phones and a plain panel on wide screens.
  // showModal() keeps focus inside, closes on Escape and blocks the page behind it.
  useEffect(() => {
    if (!isOpen) return;
    const element = dialog.current;
    const wide = window.matchMedia(WIDE_SCREEN);
    if (wide.matches) element?.show();
    else element?.showModal();

    const close = () => element?.close();
    wide.addEventListener("change", close); // For example when a phone is turned.
    return () => wide.removeEventListener("change", close);
  }, [isOpen]);

  function closePanel() {
    dialog.current?.close();
  }

  function onClosed() {
    setIsOpen(false);
    filterButton.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:min-w-52">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Search"
            placeholder="Title, repo, number or person"
            autoComplete="off"
            maxLength={200}
            value={filters.search}
            onChange={(event) => onChange({ ...filters, search: event.target.value })}
            className={`${inputStyles} pl-9`}
          />
        </div>

        <button
          ref={filterButton}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => (isOpen ? closePanel() : setIsOpen(true))}
          className={`${buttonStyles.secondary} sm:order-last`}
        >
          <Icon name="filter" />
          Filter
          {panelCount > 0 && (
            <span className="rounded-full bg-action px-1.5 text-xs text-on-action tabular-nums">
              {panelCount}
              <span className="sr-only"> active</span>
            </span>
          )}
        </button>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <div role="group" aria-label="Show" className="flex rounded-lg bg-sunken p-0.5">
            {options.kind.map(({ value, label, count }) => {
              const isChosen = filters.kind === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isChosen}
                  disabled={count === 0 && !isChosen && value !== "all"}
                  onClick={() => onChange({ ...filters, kind: value })}
                  className={`min-h-10 rounded-md px-3 text-sm leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-8 ${
                    isChosen
                      ? "bg-page font-medium text-ink shadow-sm shadow-black/10"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {label} <span className="text-xs text-muted tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="Sort by"
            value={filters.sort}
            onChange={(event) => onChange({ ...filters, sort: event.target.value as SortBy })}
            className="min-h-11 min-w-0 rounded-lg border border-line-strong bg-page px-2.5 text-sm text-ink sm:min-h-9"
          >
            {Object.entries(sortNames).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={onClosed}
        onKeyDown={(event) => {
          if (event.key === "Escape") closePanel(); // The browser only does this for the sheet.
        }}
        onClick={(event) => {
          if (event.target === dialog.current) closePanel(); // A tap outside the sheet.
        }}
        className="w-full max-w-none overflow-hidden border border-line static rounded-xl bg-surface p-0 text-ink [&:modal]:fixed [&:modal]:inset-x-0 [&:modal]:top-auto [&:modal]:bottom-0 [&:modal]:m-0 [&:modal]:max-h-[85dvh] [&:modal]:rounded-b-none backdrop:bg-black/40"
      >
        {isOpen && (
          <FilterPanel
            titleId={titleId}
            filters={filters}
            onChange={onChange}
            options={options}
            variant={variant}
            results={results}
            canClear={isFiltering(filters)}
            onClose={closePanel}
          />
        )}
      </dialog>

      <FilterChips
        chips={chips}
        filters={filters}
        onChange={onChange}
        onEmpty={() => filterButton.current?.focus()}
      />
      <p role="status" className={chips.length > 0 ? "text-sm text-muted" : "sr-only"}>
        {results}
      </p>
    </div>
  );
}
