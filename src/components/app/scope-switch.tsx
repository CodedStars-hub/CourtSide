"use client";

import { usePreferences } from "@/lib/storage/use-preferences";
import type { ProjectScope } from "@/lib/types";
import { useContributions } from "./contributions-provider";

const scopes: { value: ProjectScope; label: string }[] = [
  { value: "all", label: "All projects" },
  { value: "open-source", label: "Open source" },
  { value: "personal", label: "My projects" },
];

/** Which projects every screen shows. The choice is remembered. */
export function ScopeSwitch({
  counts,
  onSwitch,
}: {
  /** How many each choice would show. */
  counts?: Record<ProjectScope, number>;
  onSwitch?: () => void;
}) {
  const { preferences, update } = usePreferences();
  return (
    <div
      role="group"
      aria-label="Projects to show"
      className="flex rounded-2xl bg-surface p-1 max-md:w-full md:shrink-0"
    >
      {scopes.map(({ value, label }) => {
        const isOn = preferences.projectScope === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isOn}
            onClick={() => {
              update((p) => ({ ...p, projectScope: value }));
              onSwitch?.();
            }}
            className={`min-h-11 rounded-xl px-4 font-medium whitespace-nowrap transition-colors max-md:flex-1 max-md:px-1 max-md:py-1.5 max-md:text-[0.9375rem] max-md:leading-snug ${
              isOn ? "bg-raised text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {label}
            {counts && (
              <span className="text-muted tabular-nums max-md:block md:ml-2">{counts[value]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Nothing urgent may hide behind the switch, so say what the other projects still need. */
export function HiddenActions() {
  const state = useContributions();
  const { update } = usePreferences();
  if (!state) return null;
  const count = state.hidden.filter(({ stage }) => stage === "turn").length;
  if (count === 0) return null;
  const where = state.scope === "open-source" ? "your own projects" : "open source projects";
  return (
    <p className="mt-7 flex flex-wrap items-center gap-x-4 text-muted">
      {count} {count === 1 ? "contribution needs" : "contributions need"} your action in {where}.
      <button
        type="button"
        onClick={() => update((p) => ({ ...p, projectScope: "all" }))}
        className="min-h-11 text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
      >
        Show all projects
      </button>
    </p>
  );
}
