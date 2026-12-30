"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { ProgramEntry, ProgramProgress, WorkItem } from "@/lib/types";
import { AddPullRequest } from "./add-pull-request";
import { itemsToAdd, removedItems, setChoice } from "./choices";
import { EntryRow } from "./entry-row";

const PAGE_SIZE = 10;

const statusOrder: ProgramEntry["status"][] = ["counts", "open", "outside-season", "closed"];

/** The PRs in one joined program, with ways to add, remove and undo. */
export function ProgramEntries({
  progress,
  items,
}: {
  progress: ProgramProgress;
  items: WorkItem[];
}) {
  const { preferences, ready, update } = usePreferences();
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const { program } = progress;
  const removed = removedItems(program, items, preferences.programOverrides);
  const entries = progress.entries.toSorted(
    (a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status),
  );

  const sharedWarnings = warningsOnEvery(entries.filter(({ status }) => status === "open"));

  function choose(item: WorkItem, choice: "include" | "exclude" | null, done: string) {
    // The button that was pressed is about to disappear.
    heading.current?.focus();
    update(setChoice(program.id, item.id, choice));
    setMessage(`${done}: ${item.title}`);
  }

  return (
    <div className="mt-12">
      <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">
        Your pull requests
      </h3>
      <p role="status" className="text-sm wrap-anywhere text-muted">
        {message}
      </p>

      {sharedWarnings.map((warning) => (
        <p key={warning} className="mt-1 flex gap-2 text-sm text-muted">
          <Icon name="warning" className="mt-0.5 size-4 text-follow" />
          {warning}
        </p>
      ))}

      {entries.length === 0 ? (
        <div className="py-4 text-muted">
          <p className="max-w-prose">
            Nothing here yet. When you open a pull request in one of the {program.projects.length}{" "}
            {program.shortName} projects, it shows up here by itself, with its points and anything
            that is missing.
          </p>
          <p className="mt-2 max-w-prose">Is one missing? Add it by hand below.</p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {entries.slice(0, limit).map((entry) => (
            <EntryRow
              key={entry.item.id}
              entry={entry}
              sharedWarnings={sharedWarnings}
              levels={program.levels}
              isDisabled={!ready}
              onRemove={() => choose(entry.item, "exclude", "Removed")}
              onUndoAdd={() => choose(entry.item, null, "No longer added by hand")}
            />
          ))}
        </ul>
      )}
      {entries.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          className={`mb-4 ${buttonStyles.secondary}`}
        >
          Show {Math.min(PAGE_SIZE, entries.length - limit)} more
        </button>
      )}

      {removed.length > 0 && (
        <div className="border-t border-line py-4">
          <h4 className="text-sm font-medium">Removed by you</h4>
          <ul className="mt-1">
            {removed.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 text-sm">
                <span className="min-w-0 wrap-anywhere text-muted">
                  {item.title} ({item.repo.fullName} #{item.number})
                </span>
                <button
                  type="button"
                  className={`shrink-0 ${buttonStyles.quiet}`}
                  disabled={!ready}
                  onClick={() => choose(item, null, "Removal undone")}
                >
                  Undo<span className="sr-only"> removing {item.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-line pt-2">
        <AddPullRequest
          items={itemsToAdd(progress, items)}
          onAdd={(item) => choose(item, "include", "Added")}
          isDisabled={!ready}
        />
      </div>
    </div>
  );
}

/** Warnings that every one of several entries has, such as "The season starts on 1 Jan". */
function warningsOnEvery(entries: ProgramEntry[]): string[] {
  if (entries.length < 2) return [];
  return entries[0].warnings.filter((warning) =>
    entries.every((entry) => entry.warnings.includes(warning)),
  );
}
