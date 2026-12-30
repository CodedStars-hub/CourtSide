"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

/** The time, moving on every 30 seconds. Only for "Updated 2 min ago". */
export function useClock(): string {
  const now = useSyncExternalStore(subscribe, readClock, () => 0);
  return new Date(now).toISOString();
}

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, TICK_MS);
  return () => clearInterval(timer);
}

// Rounded, because React needs the same answer until the clock moves on.
function readClock() {
  return Math.floor(Date.now() / TICK_MS) * TICK_MS;
}
