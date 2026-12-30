import { getProgramEntry, getSeasonPhase } from "@/programs/scoring";
import type { Rule } from "../rule";
import { DAY_MS } from "../time";

/** Labels can still be fixed for a short while after the season. */
const GRACE_DAYS = 7;

/** Scoring starts its missing-label warning with these words. */
export const ADD_LABEL_WARNING = "Ask a maintainer to add ";

export const labelMissing: Rule = {
  id: "label-missing",
  lane: "do-soon",
  why: "This was merged during a program you joined, but it earns nothing without the right labels.",
  appliesTo: "merged",
  check({ item, isAuthor, ctx }) {
    if (!isAuthor) return null;
    const graceStart = new Date(Date.parse(ctx.now) - GRACE_DAYS * DAY_MS).toISOString();
    for (const program of ctx.programs) {
      if (getSeasonPhase(program, graceStart).phase === "ended") continue;
      const entry = getProgramEntry(program, item, ctx.programOverrides, ctx.now);
      if (entry?.status !== "counts") continue;
      const warning = entry.warnings.find((text) => text.startsWith(ADD_LABEL_WARNING));
      if (!warning) continue;
      return {
        label: "Follow up",
        action: "Ask for the missing label",
        text: warning,
        steps: ["Copy the message.", "Post it as a comment on the merged pull request."],
        url: item.url,
        linkText: "Open pull request",
        since: item.mergedAt ?? item.updatedAt,
      };
    }
    return null;
  },
};
