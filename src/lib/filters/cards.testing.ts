import { daysAgo, ME, NOW } from "@/fixtures/builders";
import type { Card, Label, Verdict, WorkItem } from "@/lib/types";
import { swoc7 } from "@/programs/swoc-7";
import type { FilterContext } from "./match";

/** Test helpers shared by the filter tests. */

export const ctx: FilterContext = {
  now: NOW,
  timeZone: "UTC",
  me: ME,
  programs: [swoc7],
  programOverrides: {},
  snoozedIds: [],
};

/** A card around an item. With a label it is my turn; without one it is theirs. */
export function makeCard(
  main: WorkItem,
  options: { label?: Label; related?: WorkItem[]; verdict?: Partial<Verdict> } = {},
): Card {
  const { label, related = [], verdict } = options;
  return {
    id: main.id,
    main,
    related,
    verdict: {
      itemId: main.id,
      state: label ? "your-turn" : "their-turn",
      lane: label ? "do-now" : "waiting",
      reasons: label ? [makeReason(label)] : [],
      label: label ?? null,
      since: daysAgo(1),
      nextActor: null,
      waitingFor: null,
      isChecking: false,
      isStale: false,
      ...verdict,
    },
  };
}

export function makeReason(label: Label): Verdict["reasons"][number] {
  return {
    rule: "maintainer-question",
    lane: "do-now",
    label,
    text: "Reply to the question.",
    why: "A maintainer asked something.",
    help: null,
    url: "https://github.com/example/app/pull/1",
    linkText: "Open comment",
    since: daysAgo(1),
  };
}
