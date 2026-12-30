"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { Ball } from "@/components/ui/turn-balance";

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
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 sm:mb-3">
        <h2 id={titleId} className="font-semibold">
          {isYours && <Ball className="mr-2.5 size-2.5!" />}
          {title} {count !== undefined && <Count value={count} />}
        </h2>
        <p className="text-[0.8125rem] text-muted max-sm:hidden">{hint}</p>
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
      <h2 className="font-semibold">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? contentId : undefined}
          onClick={() => setIsOpen(!isOpen)}
          className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
        >
          <span>
            {title} <Count value={count} />
          </span>
          <Icon
            name="chevron"
            className={`size-4 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      </h2>
      {isOpen && (
        <div id={contentId} className="mt-1">
          {children}
        </div>
      )}
    </section>
  );
}

function Count({ value }: { value: number }) {
  return <span className="ml-1 font-normal text-muted tabular-nums">{value}</span>;
}
