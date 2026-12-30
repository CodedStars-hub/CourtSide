"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";

export function Section({
  title,
  count,
  hint,
  isYours = false,
  children,
}: {
  title: string;
  count?: number;
  /** A few words on what belongs here. */
  hint: string;
  /** Marks the list with the ball, like the user's side of the court. */
  isYours?: boolean;
  children: React.ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-1.5 flex flex-wrap items-baseline sm:mb-2 gap-x-3">
        <h2 id={titleId} className="text-lg font-semibold">
          {isYours && (
            <span
              aria-hidden="true"
              className="mr-2 inline-block size-3 rounded-full bg-ball ring-2 ring-court"
            />
          )}
          {title} {count !== undefined && <Count value={count} />}
        </h2>
        <p className="text-sm text-muted max-sm:hidden">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/** A section that starts closed. `startOpen` is only read once: change the key to reset it. */
export function ClosedSection({
  title,
  count,
  startOpen,
  children,
}: {
  title: string;
  count: number;
  startOpen: boolean;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(startOpen);
  const contentId = useId();
  return (
    <section aria-label={title}>
      <h2 className="text-lg font-semibold">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? contentId : undefined}
          onClick={() => setIsOpen(!isOpen)}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left"
        >
          <Icon name="chevron" className={`size-5 ${isOpen ? "" : "-rotate-90"}`} />
          <span>
            {title} <Count value={count} />
          </span>
        </button>
      </h2>
      {isOpen && (
        <div id={contentId} className="mt-2">
          {children}
        </div>
      )}
    </section>
  );
}

function Count({ value }: { value: number }) {
  return <span className="font-normal text-muted tabular-nums">{value}</span>;
}
