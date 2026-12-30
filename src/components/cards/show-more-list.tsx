"use client";

import { useState } from "react";
import { buttonStyles, listStyles } from "@/components/ui/styles";

const PAGE_SIZE = 5;

/** A list that starts with five rows. Each row can take focus: see focusRow. */
export function ShowMoreList<Row extends { id: string }>({
  rows,
  renderRow,
  className = listStyles,
}: {
  rows: Row[];
  renderRow: (row: Row) => React.ReactNode;
  className?: string;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const left = rows.length - limit;

  function showMore() {
    setLimit(limit + PAGE_SIZE);
    // The button may be gone now, so move on to the first new row.
    focusRow(rows[limit].id);
  }

  return (
    <>
      <ul className={className}>
        {rows.slice(0, limit).map((row) => (
          <li key={row.id} id={rowId(row.id)} tabIndex={-1} className="scroll-mt-4">
            {renderRow(row)}
          </li>
        ))}
      </ul>
      {left > 0 && (
        <button type="button" onClick={showMore} className={`mt-4 ${buttonStyles.secondary}`}>
          Show {Math.min(left, PAGE_SIZE)} more
        </button>
      )}
    </>
  );
}

const rowId = (id: string) => `row-${id}`;

/** Moves focus to a row once React has drawn it, or to the page title if it is not there. */
export function focusRow(id: string) {
  requestAnimationFrame(() => {
    const target = document.getElementById(rowId(id)) ?? document.querySelector("h1");
    target?.focus();
  });
}
