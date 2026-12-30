"use client";

import { useRef, useState } from "react";
import { useWork } from "@/components/app/work-provider";
import { plural } from "@/components/impact/plural";
import { buttonStyles, inputStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";

export function FollowUpSettings() {
  const { data, isLoading } = useWork();
  const { preferences, ready, update } = usePreferences();
  const [repo, setRepo] = useState("");
  const [days, setDays] = useState("7");
  const [message, setMessage] = useState("");
  const list = useRef<HTMLParagraphElement>(null);

  // Preferences use lower case names. Show them the way GitHub writes them.
  const names = new Map(
    (data?.items ?? []).map(({ repo }) => [repo.fullName.toLowerCase(), repo.fullName]),
  );
  const repos = [...names].sort(([a], [b]) => a.localeCompare(b));
  const chosen = Object.entries(preferences.followUpDays).sort(([a], [b]) => a.localeCompare(b));
  const usualDays = data?.followUpDays[repo];

  function save(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(days);
    update((saved) => ({ ...saved, followUpDays: { ...saved.followUpDays, [repo]: value } }));
    setMessage(`Saved: ${plural(value, "day")} for ${names.get(repo) ?? repo}.`);
    setRepo("");
  }

  function remove(key: string) {
    list.current?.focus(); // The button we are on is about to disappear.
    update((saved) => {
      const followUpDays = { ...saved.followUpDays };
      delete followUpDays[key];
      return { ...saved, followUpDays };
    });
    setMessage(`${names.get(key) ?? key} uses its usual time again.`);
  }

  return (
    <>
      <p className="max-w-prose text-muted">
        We suggest a reminder once a project has been quiet for longer than it usually takes to
        answer, between 3 and 21 days. If we can&apos;t tell, we wait 7 days. You can choose your
        own time for a project.
      </p>

      {repos.length > 0 ? (
        <form onSubmit={save} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-[1_1_14rem] text-sm font-medium">
            Project
            <select
              required
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
              className={`mt-1.5 ${inputStyles}`}
            >
              <option value="">Choose a project</option>
              {repos.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="w-28 text-sm font-medium">
            Days to wait
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={60}
              step={1}
              value={days}
              onChange={(event) => setDays(event.target.value)}
              className={`mt-1.5 ${inputStyles}`}
            />
          </label>
          <button type="submit" className={buttonStyles.secondary} disabled={!ready}>
            Save
          </button>
        </form>
      ) : (
        <p className="mt-3 text-sm text-muted">{noProjectsText(isLoading, data !== null)}</p>
      )}
      {usualDays !== undefined && (
        <p className="mt-2 text-sm text-muted">
          Without your choice, we wait {plural(usualDays, "day")} here.
        </p>
      )}
      <p ref={list} tabIndex={-1} role="status" className="mt-2 text-sm wrap-anywhere">
        {message}
      </p>

      {chosen.length > 0 && (
        <ul aria-label="Your own times" className="mt-1 divide-y divide-line">
          {chosen.map(([key, value]) => (
            <li key={key} className="flex items-center justify-between gap-4 py-1.5 text-sm">
              <span className="min-w-0 wrap-anywhere">
                {names.get(key) ?? key}: <strong>{plural(value, "day")}</strong>
              </span>
              <button
                type="button"
                className={`shrink-0 ${buttonStyles.quiet}`}
                disabled={!ready}
                onClick={() => remove(key)}
              >
                Remove<span className="sr-only"> your time for {names.get(key) ?? key}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function noProjectsText(isLoading: boolean, hasData: boolean): string {
  if (hasData) return "Projects appear here once you have a pull request or issue on GitHub.";
  if (isLoading) return "Loading your projects…";
  return "We couldn't load your projects from GitHub. Your other settings still work.";
}
