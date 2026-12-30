import type { ProgramProgress } from "@/lib/types";
import { plural } from "@/components/impact/plural";
import { formatPoints } from "./points";

export function ProgramTotals({ progress }: { progress: ProgramProgress }) {
  const { points, mergedCount, certificateRemaining, program, entries } = progress;
  const losesPoints = entries.some((entry) => entry.points < 0);
  const unscored = entries.filter((entry) => entry.status === "counts" && entry.points <= 0).length;

  const target = program.certificateTarget;

  return (
    <div className="mt-9 grid items-end gap-x-20 gap-y-9 lg:grid-cols-[auto_minmax(0,1fr)]">
      <dl className="flex flex-wrap gap-x-14 gap-y-7">
        <Total name={Math.abs(points) === 1 ? "point" : "points"}>{formatPoints(points)}</Total>
        <Total name={mergedCount === 1 ? "merge" : "merges"}>{mergedCount}</Total>
      </dl>

      <div>
        {target !== null && certificateRemaining !== null && (
          <>
            <progress
              aria-labelledby={`${program.id}-certificate`}
              value={Math.min(mergedCount, target)}
              max={target}
              className="block h-3 w-full appearance-none overflow-hidden rounded-full bg-raised [&::-moz-progress-bar]:bg-done [&::-webkit-progress-bar]:bg-raised [&::-webkit-progress-value]:bg-done"
            />
            <p id={`${program.id}-certificate`} className="mt-4 text-lg font-semibold">
              {certificateRemaining === 0
                ? `Certificate: you have the ${target} merges you need`
                : `Certificate: ${plural(certificateRemaining, "more merge")} to go`}
            </p>
          </>
        )}
        {unscored > 0 && (
          <p className="mt-1.5 max-w-prose">
            {plural(unscored, "merge")} {unscored === 1 ? "earns" : "earn"} no points yet, and may
            not count towards the certificate until the labels are right.
          </p>
        )}
        {losesPoints && (
          <p className="mt-1.5 max-w-prose">
            A label is taking points away. A maintainer can fix that by changing the label.
          </p>
        )}
        <p className="mt-1.5 text-muted">Estimate. The official leaderboard decides.</p>
      </div>
    </div>
  );
}

function Total({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-2 text-lg text-muted">{name}</dt>
      <dd className="font-display text-[4.5rem] leading-[0.9]! tracking-[-0.05em]! sm:text-[6rem]">
        {children}
      </dd>
    </div>
  );
}
