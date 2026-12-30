"use client";

import { useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";

export function SavedViews() {
  const { preferences, ready, update } = usePreferences();
  const status = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState("");
  const { savedViews } = preferences;

  function remove(name: string) {
    status.current?.focus(); // The button we are on is about to disappear.
    update((saved) => ({
      ...saved,
      savedViews: saved.savedViews.filter((view) => view.name !== name),
    }));
    setMessage(`Deleted “${name}”.`);
  }

  return (
    <>
      {savedViews.length === 0 ? (
        <p className="text-muted">
          You have none. To save one, choose some filters on Needs you or My work.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {savedViews.map(({ name }) => (
            <li key={name} className="flex items-center justify-between gap-4 py-1.5">
              <span className="min-w-0 wrap-anywhere">{name}</span>
              <button
                type="button"
                className={`shrink-0 ${buttonStyles.quiet}`}
                disabled={!ready}
                onClick={() => remove(name)}
              >
                Delete<span className="sr-only"> view: {name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p ref={status} tabIndex={-1} role="status" className="text-sm wrap-anywhere">
        {message}
      </p>
    </>
  );
}
