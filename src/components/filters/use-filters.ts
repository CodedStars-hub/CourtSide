"use client";

import { useSearchParams } from "next/navigation";
import { startTransition, useMemo, useOptimistic } from "react";
import { parseFilters, toSearchParams } from "@/lib/filters";
import type { FilterState } from "@/lib/types";

/** Filters live in the page address, so views can be bookmarked and Back works. */
export function useFilters() {
  const params = useSearchParams();
  // Next.js reports the new address a moment later. Until then we show the
  // new query straight away, so typing and ticking never lag behind.
  const [query, showQuery] = useOptimistic(params.toString());
  const filters = useMemo(() => parseFilters(new URLSearchParams(query)), [query]);

  function setFilters(next: FilterState) {
    const nextQuery = toSearchParams(next).toString();
    if (nextQuery === query) return;

    const url = window.location.pathname + (nextQuery ? `?${nextQuery}` : "");
    const isTyping = isTextEdit(filters, next);
    startTransition(() => {
      showQuery(nextQuery);
      // These change the address without asking the server for the page again.
      if (isTyping) window.history.replaceState(null, "", url);
      else window.history.pushState(null, "", url);
    });
  }

  return { filters, setFilters };
}

/** True while someone is typing, when a Back step for each key would be a nuisance. */
function isTextEdit(before: FilterState, after: FilterState): boolean {
  const withoutText = (f: FilterState) =>
    toSearchParams({ ...f, search: "", from: null, to: null }).toString();
  const isSameDateOrEdit = (a: string | null, b: string | null) =>
    a === b || (a !== null && b !== null);

  return (
    withoutText(before) === withoutText(after) &&
    isSameDateOrEdit(before.from, after.from) &&
    isSameDateOrEdit(before.to, after.to)
  );
}
