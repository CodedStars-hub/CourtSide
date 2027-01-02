"use client";

import Link from "next/link";
import { useWork } from "@/components/app/work-provider";
import { buttonStyles, panelStyles, sectionTitle } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { WorkItem } from "@/lib/types";
import { getProgram, programs } from "@/programs";
import { getProgress } from "@/programs/progress";
import { phaseText } from "./phase";
import { formatPoints } from "./points";

const stripStyles = `flex flex-wrap items-center justify-between gap-x-10 gap-y-5 p-6 sm:p-8 ${panelStyles}`;

/** The first joined program in a few lines, or an invitation to join one. */
export function ProgramGlance({ items, now }: { items: WorkItem[]; now: string }) {
  const { preferences } = usePreferences();
  const { basePath } = useWork();
  const [joined] = preferences.joinedPrograms.flatMap((id) => getProgram(id) ?? []);

  if (!joined) {
    return (
      <section className={stripStyles}>
        <div>
          <h2 className={sectionTitle}>Taking part in a program?</h2>
          <p className="mt-1.5 text-muted">
            Follow your points in {programs.map(({ name }) => name).join(" or ")}.
          </p>
        </div>
        <Link href={`${basePath}/programs`} className={buttonStyles.secondary}>
          See programs
        </Link>
      </section>
    );
  }

  const progress = getProgress(joined, items, preferences.programOverrides, now);
  const { mergedCount, points } = progress;
  const target = joined.certificateTarget;
  return (
    <section className={stripStyles}>
      <div>
        <h2 className={sectionTitle}>{joined.name}</h2>
        <p className="mt-1.5 text-muted">{phaseText(progress)}</p>
      </div>
      {target !== null && (
        <div className="w-full max-w-md">
          <p>
            {mergedCount} of {target} merges for your certificate, {formatPoints(points)} points
          </p>
          <progress
            aria-label="Merges for your certificate"
            value={Math.min(mergedCount, target)}
            max={target}
            className="my-2.5 block h-3 w-full appearance-none overflow-hidden rounded-full bg-raised [&::-moz-progress-bar]:bg-done [&::-webkit-progress-bar]:bg-raised [&::-webkit-progress-value]:bg-done"
          />
          <p className="text-[0.9375rem] text-muted">This is our estimate.</p>
        </div>
      )}
      <Link href={`${basePath}/programs`} className={buttonStyles.secondary}>
        See your points
      </Link>
    </section>
  );
}
