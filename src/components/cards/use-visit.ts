"use client";

import { useEffect, useState } from "react";
import { usePreferences } from "@/lib/storage/use-preferences";

const KEY = "courtside:visit";
const VISIT_MS = 30 * 60_000;

interface Visit {
  login: string;
  startedAt: number;
  /** When the visit before this one began. null on a first visit. */
  previousVisitAt: string | null;
}

/**
 * When the user was last here, for "since your last visit".
 *
 * Opening the page saves "now" for next time, so the old value has to be kept
 * somewhere or a reload would empty the news. It stays in this tab's
 * sessionStorage, and coming back within 30 minutes counts as the same visit.
 *
 * Use it only after the preferences have loaded.
 */
export function usePreviousVisit(login: string, isDemo: boolean): string | null {
  const { preferences, update } = usePreferences();
  const [visit] = useState(() => currentVisit(login, preferences.lastVisitAt));

  useEffect(() => {
    // The demo always shows the same news.
    if (isDemo) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(visit));
    } catch {
      // Storage is blocked. News then only lasts until the next reload.
    }
    const startedAt = new Date(visit.startedAt).toISOString();
    update((p) => (p.lastVisitAt === startedAt ? p : { ...p, lastVisitAt: startedAt }));
  }, [visit, isDemo, update]);

  return isDemo ? preferences.lastVisitAt : visit.previousVisitAt;
}

function currentVisit(login: string, lastVisitAt: string | null): Visit {
  const now = Date.now();
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Visit | null;
    if (saved?.login === login && now - saved.startedAt < VISIT_MS) return saved;
  } catch {
    // Blocked or damaged storage: treat it as a new visit.
  }
  return { login, startedAt: now, previousVisitAt: lastVisitAt };
}
