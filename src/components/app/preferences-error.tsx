"use client";

import { usePreferences } from "@/lib/storage/use-preferences";

/** Says so when saved choices could not be loaded, saved or deleted. */
export function PreferencesError() {
  const { error } = usePreferences();
  if (!error) return null;
  return (
    <p role="alert" className="mb-5 rounded-lg bg-follow-soft px-4 py-3 text-sm text-follow">
      {error}
    </p>
  );
}
