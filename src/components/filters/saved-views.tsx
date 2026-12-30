import { useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles, inputStyles } from "@/components/ui/styles";
import { parseFilters, toSearchParams } from "@/lib/filters";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { FilterState } from "@/lib/types";
import { groupTitle } from "./choices";

// The same limits as src/lib/storage/schema.ts.
const MAX_VIEWS = 50;
const MAX_NAME = 80;
const MAX_QUERY = 2000;

export function SavedViewList({
  filters,
  onChange,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
}) {
  const { preferences, update } = usePreferences();
  const section = useRef<HTMLElement>(null);
  const titleId = useId();
  const { savedViews } = preferences;
  const currentQuery = toSearchParams(filters).toString();

  if (savedViews.length === 0) return null;

  function remove(name: string) {
    section.current?.focus(); // The button we are on is about to disappear.
    update((saved) => ({
      ...saved,
      savedViews: saved.savedViews.filter((view) => view.name !== name),
    }));
  }

  return (
    <section ref={section} tabIndex={-1} aria-labelledby={titleId} className="mb-5">
      <h3 id={titleId} className={groupTitle}>
        Saved views
      </h3>
      <ul className="flex flex-wrap gap-2">
        {savedViews.map(({ name, query }) => (
          <li
            key={name}
            className="flex max-w-full items-center rounded-lg border border-line-strong"
          >
            <button
              type="button"
              aria-pressed={query === currentQuery}
              onClick={() => onChange(parseFilters(new URLSearchParams(query)))}
              className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-l-lg pr-1 pl-3 text-left text-sm font-medium wrap-anywhere hover:bg-sunken sm:min-h-9"
            >
              {query === currentQuery && <Icon name="check" />}
              {name}
            </button>
            <button
              type="button"
              aria-label={`Delete view: ${name}`}
              onClick={() => remove(name)}
              className="grid min-h-11 w-10 shrink-0 place-items-center rounded-r-lg text-muted hover:bg-sunken hover:text-ink sm:min-h-9 sm:w-8"
            >
              <Icon name="close" className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SaveViewForm({ filters }: { filters: FilterState }) {
  const { preferences, ready, error, update } = usePreferences();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const query = toSearchParams(filters).toString();
  const isReplacing = preferences.savedViews.some((view) => view.name === name.trim());

  function save(event: React.FormEvent) {
    event.preventDefault();
    const newName = name.trim();
    if (!newName) return;
    if (query.length > MAX_QUERY) {
      setMessage("This view has too many filters to save. Remove a few first.");
      return;
    }
    if (!isReplacing && preferences.savedViews.length >= MAX_VIEWS) {
      setMessage(`You can keep ${MAX_VIEWS} views. Delete one first.`);
      return;
    }
    update((saved) => ({
      ...saved,
      savedViews: [
        ...saved.savedViews.filter((view) => view.name !== newName),
        { name: newName, query },
      ],
    }));
    setName("");
    setMessage(`Saved “${newName}”.`);
  }

  return (
    <form onSubmit={save} className="mt-3 border-t border-line pt-4">
      <label className="block text-sm font-semibold">
        Save this view
        <span className="flex max-w-md gap-2 pt-1">
          <input
            type="text"
            placeholder="Name"
            aria-label="Name for this view"
            autoComplete="off"
            maxLength={MAX_NAME}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`${inputStyles} min-w-0 font-normal`}
          />
          <button
            type="submit"
            disabled={!ready || !name.trim() || query === ""}
            className={buttonStyles.secondary}
          >
            {isReplacing ? "Replace" : "Save"}
          </button>
        </span>
      </label>
      <p role="status" className="mt-1 text-sm text-muted">
        {error ?? (message || (query === "" ? "Choose some filters first." : ""))}
      </p>
    </form>
  );
}
