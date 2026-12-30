"use client";

import { plural } from "@/components/impact/plural";
import { buttonStyles, linkStyles, panelStyles } from "@/components/ui/styles";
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
    <section aria-labelledby={program.id}>
      <div className={`p-6 sm:p-10 ${panelStyles}`}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <h2 id={program.id} className="font-display text-[1.625rem] sm:text-[2rem]">
              {program.name}
            </h2>
            <p className="mt-2 text-lg">
              {phaseText(progress)}
              <span className="block text-base text-muted">
                {formatDay(program.startDate)} to {formatDay(program.endDate)}
              </span>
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
          <ProgramTotals progress={progress} />
        ) : (
          <p className="mt-6 max-w-prose text-muted">
            Join to see your points here. This does not sign you up for the program itself.
          </p>
        )}
      </div>

      {isJoined && <ProgramEntries progress={progress} items={data.items} />}
      <Rules program={program} />
    </section>
  );
}

function Rules({ program }: { program: Program }) {
  const levels = program.levels.filter((level) => level.points > 0);
  return (
    <div className="mt-6 text-muted">
      <details>
        <summary className={`inline-flex min-h-11 items-center text-ink ${linkStyles}`}>
          How points work
        </summary>
        <ul className="max-w-prose list-disc space-y-2 pt-2 pb-4 pl-5">
          {levels.length > 0 && (
            <li>{levels.map((level) => `${level.name} ${level.points}`).join(", ")} points.</li>
          )}
          {program.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>{plural(program.projects.length, "project")} on the list.</li>
        </ul>
      </details>
      <p className="flex flex-wrap items-center gap-x-6">
        <a href={program.url} className={`inline-flex min-h-11 items-center ${linkStyles}`}>
          {program.shortName} website
        </a>
        <a href={program.rulesUrl} className={`inline-flex min-h-11 items-center ${linkStyles}`}>
          Official rules
        </a>
        <span>Last checked on {formatDay(program.rulesCheckedOn)}</span>
      </p>
    </div>
  );
}
