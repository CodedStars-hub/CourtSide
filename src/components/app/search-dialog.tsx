"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ProjectTile } from "@/components/contributions/project-tile";
import { contributionPath } from "@/components/contributions/paths";
import { Icon } from "@/components/ui/icon";
import { matchesSearch, stageNames } from "@/lib/stages/stages";
import { useContributions } from "./contributions-provider";
import { useWork } from "./work-provider";

const MOST_RESULTS = 8;

/** Cmd+K on a Mac, Ctrl+K elsewhere. */
export function useSearchShortcut(open: () => void) {
  const onShortcut = useEffectEvent(open);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      onShortcut();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}

/** Finds any contribution from any screen, including issues the user only commented on. */
export function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [search, setSearch] = useState("");
  const router = useRouter();
  const { basePath } = useWork();
  const contributions = useContributions()?.contributions ?? [];
  const words = search.trim();
  const found = words ? contributions.filter((c) => matchesSearch(c, words)) : [];

  useEffect(() => dialog.current?.showModal(), []);

  function open(id: string) {
    dialog.current?.close();
    router.push(basePath + contributionPath(id));
  }

  /** Arrow keys walk from the search box through the results and back. */
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const stops = [
      dialog.current?.querySelector("input"),
      ...(list.current?.querySelectorAll("button") ?? []),
    ];
    const at = stops.indexOf(document.activeElement as HTMLButtonElement);
    stops[at + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search your contributions"
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close(); // A press outside it.
      }}
      className="mx-auto mt-[12dvh] w-[calc(100%-2rem)] max-w-2xl rounded-[1.75rem] bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/75"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (found[0]) open(found[0].id);
        }}
        className="flex items-center gap-4 px-6"
      >
        <Icon name="search" className="size-5.5 text-muted" />
        <input
          type="search"
          autoFocus
          autoComplete="off"
          aria-label="Search your contributions"
          placeholder="Title, project, number or person"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-17 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted"
        />
      </form>
      <p role="status" className="sr-only">
        {words && `${found.length} found`}
      </p>
      {words && (
        <ul ref={list} className="max-h-[55dvh] overflow-y-auto border-t border-line p-3">
          {found.slice(0, MOST_RESULTS).map(({ id, stage, card }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => open(id)}
                className="flex w-full items-center gap-4 rounded-2xl p-3 text-left hover:bg-raised focus-visible:bg-raised"
              >
                <ProjectTile repo={card.main.repo} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{card.main.title}</span>
                  <span className="block truncate text-[0.9375rem] text-muted">
                    {card.main.repo.name} #{card.main.number}
                  </span>
                </span>
                <span className="text-[0.9375rem] text-muted">
                  {stage ? stageNames[stage] : "Commented"}
                </span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="p-4 text-muted">Nothing found.</li>}
        </ul>
      )}
    </dialog>
  );
}
