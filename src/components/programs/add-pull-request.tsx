"use client";

import { useState } from "react";
import { buttonStyles, inputStyles } from "@/components/ui/styles";
import type { WorkItem } from "@/lib/types";
import { matchesSearch } from "./choices";

const MOST_SHOWN = 5;

/** Search your own pull requests, then add one with its button. */
export function AddPullRequest({
  items,
  onAdd,
  isDisabled,
}: {
  items: WorkItem[];
  onAdd: (item: WorkItem) => void;
  isDisabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const matches = items.filter((item) => matchesSearch(item, search));
  const shown = matches.slice(0, MOST_SHOWN);

  return (
    <details>
      <summary className="flex min-h-11 items-center text-sm font-medium underline decoration-line-strong underline-offset-4">
        Add a pull request by hand
      </summary>
      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted">All your pull requests are already in the list.</p>
      ) : (
        <div className="pt-2">
          <label className="block text-sm font-medium">
            Find one of your pull requests
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title, project or number"
              className={`mt-1.5 ${inputStyles}`}
            />
          </label>
          <p role="status" className="mt-2 text-sm text-muted">
            {countText(shown.length, matches.length)}
          </p>
          <ul className="mt-1 divide-y divide-line">
            {shown.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 text-sm">
                  <p className="font-medium wrap-anywhere">{item.title}</p>
                  <p className="wrap-anywhere text-muted">
                    {item.repo.fullName} #{item.number}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Add: ${item.title}`}
                  className={`shrink-0 ${buttonStyles.secondary}`}
                  onClick={() => onAdd(item)}
                  disabled={isDisabled}
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}

function countText(shown: number, found: number): string {
  if (found === 0) return "No match. Try fewer words.";
  if (found > shown) return `Showing ${shown} of ${found}. Search to find others.`;
  return found === 1 ? "1 found." : `${found} found.`;
}
