/**
 * The product in one picture: a court seen from above, with a ball for each open
 * item. Balls on the left are yours to play; balls on the right are with someone else.
 */
export function Court({
  yours,
  theirs,
  className = "",
}: {
  yours: number;
  theirs: number;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`${yours} in your court, ${theirs} in theirs`}
      className={`rounded-xl bg-court-out p-2 text-white ${className}`}
    >
      <div className="grid grid-cols-2 rounded-sm border-2 border-white/80 bg-court-floor">
        <Side name="Your court" count={yours} isYours />
        <Side name="Their court" count={theirs} />
      </div>
    </div>
  );
}

const MOST_BALLS = 8;

function Side({
  name,
  count,
  isYours = false,
}: {
  name: string;
  count: number;
  isYours?: boolean;
}) {
  return (
    <div
      className={`flex min-h-24 flex-col justify-between gap-3 p-3 ${isYours ? "border-r-2 border-dashed border-white/80" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-sm font-medium">{name}</span>
        <span className="font-wide text-2xl tabular-nums">{count}</span>
      </div>
      <div className="flex min-h-3 flex-wrap gap-1.5">
        {Array.from({ length: Math.min(count, MOST_BALLS) }, (_, i) => (
          <span
            key={i}
            className={`size-3 rounded-full ${isYours ? "bg-ball" : "border-2 border-white/80"}`}
          />
        ))}
      </div>
    </div>
  );
}
