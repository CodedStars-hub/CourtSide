"use client";

import { usePreferences } from "@/lib/storage/use-preferences";

/** Says so when saved choices could not be loaded, saved or deleted. */
export function PreferencesError() {
  const { error } = usePreferences();
  if (!error) return null;
  return (
    <p role="alert" className="m-4 rounded-2xl bg-surface p-5">
      {error}
    </p>
  );
}
