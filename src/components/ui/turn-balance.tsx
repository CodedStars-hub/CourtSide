/**
 * The product in one line: how much is with you, and how much is with someone else.
 * The ball sits where the two meet.
 */
export function TurnBalance({ yours, theirs }: { yours: number; theirs: number }) {
  const total = yours + theirs;
  // Kept away from the ends, so both sides of the line always show.
  const share = total === 0 ? 50 : Math.min(92, Math.max(8, (yours / total) * 100));

  return (
    <div
      role="img"
      aria-label={`${yours} ${yours === 1 ? "needs" : "need"} you, ${theirs} waiting on maintainers`}
    >
      <div className="flex items-baseline justify-between text-sm text-muted">
        <span>
          <Figure>{yours}</Figure> your turn
        </span>
        <span>
          their turn <Figure>{theirs}</Figure>
        </span>
      </div>
      <div className="relative mt-2 h-3 sm:mt-3">
        <span
          className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-full bg-ink"
          style={{ width: `${share}%` }}
        />
        <span
          className="absolute top-1/2 right-0 h-0.5 -translate-y-1/2 rounded-full bg-line-strong"
          style={{ width: `${100 - share}%` }}
        />
        <Ball className="absolute top-0 -translate-x-1/2" style={{ left: `${share}%` }} />
      </div>
    </div>
  );
}

function Figure({ children }: { children: number }) {
  return (
    <span className="mx-0.5 font-display text-2xl text-ink tabular-nums sm:text-3xl">
      {children}
    </span>
  );
}

/** The one bright mark in the app. The dark ring keeps it visible on white. */
export function Ball({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`inline-block size-3 rounded-full bg-ball ring-[1.5px] ring-ink ${className}`}
    />
  );
}
