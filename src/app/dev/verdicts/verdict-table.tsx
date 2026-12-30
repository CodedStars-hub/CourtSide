"use client";

import { useWork } from "@/components/app/work-provider";
import { evaluate } from "@/lib/rules";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { WorkData } from "@/lib/types";
import { getProgram } from "@/programs";

export function VerdictTable() {
  const { data, failure } = useWork();
  if (data) return <Table data={data} />;
  return <p className="p-4">{failure ? `Failed: ${failure.error}` : "Loading…"}</p>;
}

/** One row per item. Unlike the cards, a PR and its issue are not joined here. */
function Table({ data }: { data: WorkData }) {
  const { preferences } = usePreferences();
  const rows = data.items.map((item) => ({
    item,
    verdict: evaluate(item, {
      me: data.me.login,
      now: data.fetchedAt,
      followUpDays: { ...data.followUpDays, ...preferences.followUpDays },
      programs: preferences.joinedPrograms.flatMap((id) => getProgram(id) ?? []),
      programOverrides: preferences.programOverrides,
    }),
  }));

  return (
    <main className="overflow-x-auto p-4 text-sm">
      <h1 className="text-xl font-semibold">Verdicts</h1>
      <p className="mt-1 mb-4 text-muted">
        {rows.length} items, read at {data.fetchedAt}
      </p>
      <table className="w-full border-collapse text-left align-top">
        <thead>
          <tr>
            {["Item", "State", "Lane", "Reasons", "Waiting for", "Since", "Updated", "Notes"].map(
              (name) => (
                <th key={name} scope="col" className="border border-line bg-surface p-2">
                  {name}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="[&_td]:border [&_td]:border-line [&_td]:p-2 [&_td]:align-top">
          {rows.map(({ item, verdict }) => (
            <tr key={item.id}>
              <td className="min-w-56 wrap-anywhere">
                <a href={item.url} className="font-semibold underline">
                  {item.id}
                </a>
                <br />
                {item.title} ({item.pr ? "PR" : "issue"}, {item.state}, {item.detail})
              </td>
              <td>{verdict.state}</td>
              <td>{verdict.lane}</td>
              <td className="min-w-72 wrap-anywhere">
                <ol className="list-decimal pl-4">
                  {verdict.reasons.map((reason) => (
                    <li key={`${reason.rule}:${reason.url}`}>
                      <strong>{reason.rule}</strong> ({reason.lane}, {reason.label}):{" "}
                      {reason.action}. {reason.text}{" "}
                      <span className="text-muted">Since {reason.since}</span>
                    </li>
                  ))}
                </ol>
              </td>
              <td className="min-w-40 wrap-anywhere">
                {verdict.waitingFor}
                {verdict.nextActor && ` Next: ${verdict.nextActor}`}
              </td>
              <td>{verdict.since}</td>
              <td>{item.updatedAt}</td>
              <td>
                {[verdict.isChecking && "checking", verdict.isStale && "stale"]
                  .filter(Boolean)
                  .join(", ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
