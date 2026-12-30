"use client";

import { plural } from "@/components/impact/plural";
import { buttonStyles, linkStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { Program, WorkData } from "@/lib/types";
import { formatDay } from "@/programs/dates";
import { getProgress } from "@/programs/progress";
import { setJoined } from "./choices";
import { phaseText } from "./phase";
import { ProgramEntries } from "./program-entries";
import { ProgramTotals } from "./program-totals";

export function ProgramPanel({ program, data }: { program: Program; data: WorkData }) {
  const { preferences, ready, update } = usePreferences();
  const isJoined = preferences.joinedPrograms.includes(program.id);
  const progress = getProgress(program, data.items, preferences.programOverrides, data.fetchedAt);

  return (
    <section aria-labelledby={program.id} className="border-t border-line pt-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h2 id={program.id} className="font-display text-xl">
            {program.name}
          </h2>
          <p className="mt-2 text-sm font-medium">{phaseText(progress)}</p>
          <p className="text-sm text-muted">
            Merges from {formatDay(program.startDate)} to {formatDay(program.endDate)} count, both
            days included.
          </p>
        </div>
        <button
          type="button"
          className={isJoined ? buttonStyles.secondary : buttonStyles.primary}
          disabled={!ready}
          onClick={() => update(setJoined(program.id, !isJoined))}
        >
          {isJoined ? "Leave" : "Join"}
          <span className="sr-only"> {program.name}</span>
        </button>
      </div>

      {isJoined ? (
        <>
          <ProgramTotals progress={progress} />
          <ProgramEntries progress={progress} items={data.items} />
        </>
      ) : (
        <p className="mt-4 max-w-prose text-muted">
          Join to see your points and what is missing on each pull request. Joining here only
          changes this app. It does not sign you up for the program itself.
        </p>
      )}

      <div className="mt-8 border-t border-line pt-6 text-sm">
        <h3 className="font-semibold">Good to know</h3>
        <ul className="mt-2 max-w-prose list-disc space-y-1.5 pl-5 text-muted">
          {program.levels.length > 0 && (
            <li>
              Points:{" "}
              {program.levels
                .filter((level) => level.points > 0)
                .map((level) => `${level.name} ${level.points}`)
                .join(", ")}
              .
            </li>
          )}
          {program.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>{plural(program.projects.length, "project")} on the list.</li>
        </ul>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 text-muted">
          <a
            href={program.url}
            className={`inline-flex min-h-11 items-center sm:min-h-8 ${linkStyles}`}
          >
            {program.shortName} website
          </a>
          <a
            href={program.rulesUrl}
            className={`inline-flex min-h-11 items-center sm:min-h-8 ${linkStyles}`}
          >
            Official rules
          </a>
          <span>Rules last checked on {formatDay(program.rulesCheckedOn)}.</span>
        </p>
      </div>
    </section>
  );
}
