import { useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { emptyFilters, type Chip } from "@/lib/filters";
import type { FilterState } from "@/lib/types";

export function FilterChips({
  chips,
  filters,
  onChange,
  onEmpty,
}: {
  chips: Chip[];
  filters: FilterState;
  onChange: (next: FilterState) => void;
  /** Moves focus somewhere useful when the last chip goes. */
  onEmpty: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  if (chips.length === 0) return null;

  function remove(chip: Chip, index: number) {
    // Move focus first: the button we are on is about to disappear.
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>("button[data-chip]");
    const neighbor = buttons?.[index + 1] ?? buttons?.[index - 1];
    if (neighbor) neighbor.focus();
    else onEmpty();
    onChange(chip.remove);
  }

  function clearAll() {
    onEmpty();
    onChange({ ...emptyFilters, sort: filters.sort });
  }

  return (
    <ul ref={list} aria-label="Active filters" className="flex flex-wrap items-center gap-2">
      {chips.map((chip, index) => (
        <li key={chip.key} className="max-w-full">
          <button
            type="button"
            data-chip
            aria-label={`Remove filter: ${chip.label}`}
            onClick={() => remove(chip, index)}
            className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-left text-sm hover:bg-sunken sm:min-h-8"
          >
            <span className="min-w-0 wrap-anywhere">{chip.label}</span>
            <Icon name="close" className="size-3.5" />
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={clearAll} className={buttonStyles.quiet}>
          Clear all
        </button>
      </li>
    </ul>
  );
}
