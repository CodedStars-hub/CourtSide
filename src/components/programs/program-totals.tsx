import type { ProgramProgress } from "@/lib/types";
import { plural } from "@/components/impact/plural";
import { formatPoints } from "./points";

export function ProgramTotals({ progress }: { progress: ProgramProgress }) {
  const { points, mergedCount, certificateRemaining, program, entries } = progress;
  const losesPoints = entries.some((entry) => entry.points < 0);
  const unscored = entries.filter((entry) => entry.status === "counts" && entry.points <= 0).length;

  return (
    <div className="mt-8">
      <dl className="flex flex-wrap gap-x-16 gap-y-6">
        <Total name={Math.abs(points) === 1 ? "point" : "points"}>{formatPoints(points)}</Total>
        <Total name={mergedCount === 1 ? "merged pull request" : "merged pull requests"}>
          {mergedCount}
        </Total>
      </dl>

      {program.certificateTarget !== null && certificateRemaining !== null && (
        <div className="mt-8 max-w-md">
          <p id={`${program.id}-certificate`} className="text-sm font-medium">
            {certificateRemaining === 0
              ? `Certificate: you have the ${program.certificateTarget} merges you need`
              : `Certificate: ${plural(certificateRemaining, "more merge")} to go`}
          </p>
          <progress
            aria-labelledby={`${program.id}-certificate`}
            value={Math.min(mergedCount, program.certificateTarget)}
            max={program.certificateTarget}
            className="mt-2.5 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-line [&::-moz-progress-bar]:bg-court [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-court"
          />
          {unscored > 0 && (
            <p className="mt-2 text-sm">
              {plural(unscored, "merge")} here {unscored === 1 ? "earns" : "earn"} no points yet, so{" "}
              {unscored === 1 ? "it" : "they"} may not count towards the certificate until the
              labels are right.
            </p>
          )}
        </div>
      )}

      {losesPoints && (
        <p className="mt-4 max-w-prose text-sm">
          A label is taking points away. This is often a mix-up, and a maintainer can fix it by
          changing the label. The list below shows which one.
        </p>
      )}
      <p className="mt-4 text-sm text-muted">Estimate. The official leaderboard decides.</p>
    </div>
  );
}

function Total({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-2 text-sm text-muted">{name}</dt>
      <dd className="font-display text-5xl tabular-nums sm:text-6xl">{children}</dd>
    </div>
  );
}
