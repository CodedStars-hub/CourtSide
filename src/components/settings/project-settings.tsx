"use client";

import { useState } from "react";
import { useContributions } from "@/components/app/contributions-provider";
import { useProjectColor } from "@/components/app/project-colors";
import { ColorPicker, useProjectChoice } from "@/components/contributions/color-picker";
import { ProjectTile } from "@/components/contributions/project-tile";
import { plural } from "@/components/impact/plural";
import { buttonStyles } from "@/components/ui/styles";
import type { ProjectKind, Repo } from "@/lib/types";

const PAGE_SIZE = 8;

/** Every project with its color, and if it counts as open source. */
export function ProjectSettings() {
  const state = useContributions();
  const [limit, setLimit] = useState(PAGE_SIZE);
  if (!state) return <p className="text-muted">Your projects appear here once they are loaded.</p>;

  const projects = new Map<string, { repo: Repo; count: number }>();
  for (const { card } of state.everything) {
    const { repo } = card.main;
    projects.set(repo.fullName, { repo, count: (projects.get(repo.fullName)?.count ?? 0) + 1 });
  }
  const sorted = [...projects.values()].sort(
    (a, b) => b.count - a.count || a.repo.fullName.localeCompare(b.repo.fullName),
  );
  if (sorted.length === 0) return <p className="text-muted">You have no projects yet.</p>;

  const left = sorted.length - limit;
  return (
    <>
      <ul className="divide-y divide-line-strong">
        {sorted.slice(0, limit).map(({ repo, count }) => (
          <ProjectRow
            key={repo.fullName}
            repo={repo}
            count={count}
            automaticKind={state.automaticKindOf(repo)}
          />
        ))}
      </ul>
      {left > 0 && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          className={`mt-5 ${buttonStyles.secondary}`}
        >
          Show {Math.min(left, PAGE_SIZE)} more
        </button>
      )}
    </>
  );
}

function ProjectRow({
  repo,
  count,
  automaticKind,
}: {
  repo: Repo;
  count: number;
  automaticKind: ProjectKind;
}) {
  const { choice, choose } = useProjectChoice(repo);
  const colorOf = useProjectColor();
  const [isPicking, setIsPicking] = useState(false);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <ProjectTile repo={repo} />
        <div className="min-w-0 flex-[1_1_10rem]">
          <p className="font-semibold wrap-anywhere">{repo.name}</p>
          <p className="text-[0.9375rem] text-muted wrap-anywhere">
            {repo.owner}, {plural(count, "contribution")}
          </p>
        </div>
        <select
          aria-label={`${repo.name} counts as`}
          value={choice.kind ?? automaticKind}
          onChange={(event) => choose({ kind: event.target.value as ProjectKind })}
          className="min-h-11 rounded-xl bg-raised px-4"
        >
          <option value="open-source">Open source</option>
          <option value="personal">My project</option>
        </select>
        <button
          type="button"
          aria-expanded={isPicking}
          onClick={() => setIsPicking(!isPicking)}
          className={buttonStyles.secondary}
        >
          <span
            aria-hidden="true"
            className="size-4.5 rounded-[0.35rem]"
            style={{ background: colorOf(repo.fullName) }}
          />
          Color<span className="sr-only"> of {repo.name}</span>
        </button>
      </div>
      {isPicking && (
        <div className="mt-4">
          <ColorPicker repo={repo} />
        </div>
      )}
    </li>
  );
}
