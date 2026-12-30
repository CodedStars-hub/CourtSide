"use client";

import { useMemo, useSyncExternalStore } from "react";
import { buildCards } from "@/lib/rules";
import { groupCards } from "@/lib/rules/lists";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { FilterContext } from "@/lib/filters";
import type { Card, WorkData } from "@/lib/types";
import { getProgram } from "@/programs";

/** The visitor's time zone. The server does not know it, so the first render uses UTC. */
function useTimeZone(): string {
  return useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "UTC",
  );
}

/** Turns fetched data and saved preferences into the cards every screen shows. */
export function useCards(data: WorkData) {
  const { preferences } = usePreferences();
  const timeZone = useTimeZone();

  return useMemo(() => {
    // Using the fetch time as "now" keeps the page and the rules in step.
    const now = data.fetchedAt;
    const programs = preferences.joinedPrograms.flatMap((id) => getProgram(id) ?? []);
    const { programOverrides } = preferences;

    const cards: Card[] = buildCards(data.items, {
      me: data.me.login,
      now,
      followUpDays: { ...data.followUpDays, ...preferences.followUpDays },
      programs,
      programOverrides,
    });
    const groups = groupCards(cards, preferences, now);
    const filterContext: FilterContext = {
      now,
      timeZone,
      me: data.me.login,
      programs,
      programOverrides,
      snoozedIds: groups.hidden.filter((h) => h.why === "snoozed").map((h) => h.card.id),
    };
    return { cards, groups, filterContext, programs, now };
  }, [data, preferences, timeZone]);
}
