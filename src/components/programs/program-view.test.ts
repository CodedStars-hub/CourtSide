import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { makePr } from "@/fixtures/builders";
import type { WorkItem } from "@/lib/types";
import { getProgress } from "@/programs/progress";
import { swoc7 } from "@/programs/swoc-7";
import { EntryCard } from "./entry-card";
import { ProgramTotals } from "./program-totals";

vi.mock("@/components/app/work-provider", () => ({ useWork: () => ({ basePath: "" }) }));

const NOW = "2027-01-20T12:00:00Z";

/** The totals and cards for these PRs, as plain text. */
function show(items: WorkItem[]): string {
  const overrides = {
    [swoc7.id]: Object.fromEntries(items.map((item) => [item.id, "include" as const])),
  };
  const progress = getProgress(swoc7, items, overrides, NOW);
  const cards = progress.entries.map((entry) =>
    createElement(EntryCard, {
      key: entry.item.id,
      entry,
      levels: swoc7.levels,
      onRemove: () => {},
      onUndoAdd: () => {},
      isDisabled: false,
    }),
  );
  const html = renderToStaticMarkup(
    createElement("div", null, createElement(ProgramTotals, { progress }), ...cards),
  );
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

const merged = (number: number, labels: string[]) =>
  makePr({ number, labels, state: "merged", mergedAt: "2027-01-10T12:00:00Z" });

describe("a joined program", () => {
  it("shows a total below zero and says what to do", () => {
    const text = show([merged(1, ["SWoC27", "Advanced"])]);
    expect(text).toContain("points −200");
    expect(text).toContain("A label is taking points away.");
    expect(text).toContain("Ask a maintainer to remove it.");
    expect(text).toContain("Estimate. The official leaderboard decides.");
  });

  it("shows 0 points and what to ask for when labels are missing", () => {
    const text = show([merged(1, ["Easy"])]);
    expect(text).toContain("0 points, could be 20");
    expect(text).toContain("Ask a maintainer to add the SWoC27 label.");
  });

  it("says so when the possible points are not known", () => {
    expect(show([merged(1, ["SWoC27"])])).toContain("0 points so far No level yet");
  });

  it("counts towards the certificate", () => {
    const first = merged(1, ["SWoC27", "Easy"]);
    expect(show([first])).toContain("Certificate: 1 more merge to go");
    expect(show([first, merged(2, ["SWoC27", "Hard"])])).toContain(
      "Certificate: you have the 2 merges you need",
    );
  });

  it("warns that merges without points may not count towards the certificate", () => {
    const warning = "may not count towards the certificate";
    expect(show([merged(1, ["SWoC27", "Easy"])])).not.toContain(warning);
    expect(show([merged(1, ["SWoC27", "Easy"]), merged(2, [])])).toContain(warning);
  });
});
