"use client";

import { useState } from "react";
import { buttonStyles } from "@/components/ui/styles";
import type { Contribution } from "@/lib/stages/stages";
import { ContributionCard } from "./contribution-card";

/** Tall cards side by side: 4 on a large screen, 1 on a phone. */
export function CardGrid({
  contributions,
  pageSize = 12,
  isOneRow = false,
}: {
  contributions: Contribution[];
  pageSize?: number;
  /** Four cards at most. The fourth hides on widths where only three fit side by side. */
  isOneRow?: boolean;
}) {
  const [limit, setLimit] = useState(pageSize);
  const left = contributions.length - limit;
  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-5.5">
        {contributions.slice(0, limit).map((contribution) => (
          <li
            key={contribution.id}
            className={isOneRow ? "nth-4:min-[80rem]:max-[97.7rem]:hidden" : undefined}
          >
            <ContributionCard contribution={contribution} />
          </li>
        ))}
      </ul>
      {left > 0 && (
        <button
          type="button"
          onClick={() => setLimit(limit + pageSize)}
          className={`mt-7 ${buttonStyles.secondary}`}
        >
          Show {Math.min(left, pageSize)} more
        </button>
      )}
    </>
  );
}
