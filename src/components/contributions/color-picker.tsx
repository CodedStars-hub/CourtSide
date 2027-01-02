"use client";

import { useId } from "react";
import { useProjectColor } from "@/components/app/project-colors";
import { colorNames } from "@/config/project-colors";
import { colorValue } from "@/lib/projects/colors";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { ProjectChoice, Repo } from "@/lib/types";

/** Changes what the user chose for one project. An undefined value goes back to automatic. */
export function useProjectChoice(repo: Repo) {
  const { preferences, update } = usePreferences();
  const key = repo.fullName.toLowerCase();
  return {
    choice: preferences.projects[key] ?? {},
    choose: (change: ProjectChoice) =>
      update((p) => ({
        ...p,
        projects: { ...p.projects, [key]: { ...p.projects[key], ...change } },
      })),
  };
}

/** One color for a project, used on all of its cards. */
export function ColorPicker({ repo }: { repo: Repo }) {
  const { choice, choose } = useProjectChoice(repo);
  const colorOf = useProjectColor();
  const group = useId();
  return (
    <fieldset>
      <legend className="sr-only">Color for {repo.name}</legend>
      <div className="flex flex-wrap gap-2.5">
        {colorNames.map((name) => (
          <label
            key={name}
            title={name}
            className="size-9 cursor-pointer rounded-[0.7rem] outline-offset-3 has-checked:outline-2 has-checked:outline-ink has-focus-visible:outline-3 has-focus-visible:outline-waiting"
            style={{ background: colorValue(name) }}
          >
            <input
              type="radio"
              name={group}
              aria-label={name}
              checked={colorOf(repo.fullName) === colorValue(name)}
              onChange={() => choose({ color: name })}
              className="sr-only"
            />
          </label>
        ))}
      </div>
      {choice.color && (
        <button
          type="button"
          onClick={() => choose({ color: undefined })}
          className="mt-2 min-h-11 text-[0.9375rem] text-muted underline underline-offset-4 hover:text-ink"
        >
          Use the automatic color
        </button>
      )}
    </fieldset>
  );
}
