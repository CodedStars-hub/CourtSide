import { groupCards } from "@/lib/rules/lists";
import type { Card, Preferences, Snooze } from "@/lib/types";

/** Where a contribution stands. Each one is in exactly one stage. */
export type Stage = "turn" | "start" | "waiting" | "done";

export const STAGES: Stage[] = ["turn", "start", "waiting", "done"];

export const stageNames: Record<Stage, string> = {
  turn: "Your turn",
  start: "To start",
  waiting: "Waiting",
  done: "Done",
};

/** One piece of work: a pull request with the issues it closes, or an issue. */
export interface Contribution {
  /** "owner/repo#12" */
  id: string;
  /** null for issues the user only commented on. Those are found by search. */
  stage: Stage | null;
  card: Card;
  /** The next step in a few words, such as "Reply to maya" or "ines will review it". */
  next: string;
  /** It has been quiet for a while, so a polite reminder is fine. */
  isReminderDue: boolean;
  /** Set when the user moved it to Waiting themselves. */
  putAway: { snooze: Snooze | null } | null;
}

/** Sorts every card into a stage. Same cards and choices in, same stages out. */
export function getContributions(
  cards: Card[],
  preferences: Pick<Preferences, "snoozes" | "notMyTurn">,
  now: string,
): Contribution[] {
  const { hidden } = groupCards(cards, preferences, now);
  const hiddenIds = new Set(hidden.map(({ card }) => card.id));

  return cards.map((card) => {
    const isHidden = hiddenIds.has(card.id);
    const [reason] = card.verdict.reasons;
    return {
      id: card.id,
      stage: isHidden ? "waiting" : findStage(card),
      card,
      next: isHidden ? "You put this away" : describeNext(card),
      isReminderDue: !isHidden && reason?.rule === "follow-up",
      putAway: isHidden ? { snooze: preferences.snoozes[card.id] ?? null } : null,
    };
  });
}

function findStage({ main, verdict }: Card): Stage | null {
  if (main.state !== "open") return "done";

  const [reason] = verdict.reasons;
  if (reason) {
    // A reminder is a nudge to someone else. The work is still with them.
    if (reason.rule === "follow-up") return "waiting";
    // Nobody is waiting for these yet, so they are not urgent.
    if (reason.rule === "start-assigned" || reason.rule === "draft-idle") return "start";
    return "turn";
  }

  if (verdict.nextActor !== null) return "waiting";
  // Nobody has to act. It is mine to move on, unless I am only taking part.
  if (main.pr && main.myRoles.includes("author")) return "start";
  const isFixed = main.issue?.linkedPullRequests.some((pr) => pr.state === "merged");
  if (main.myRoles.includes("assignee")) return isFixed ? "waiting" : "start";
  if (main.myRoles.includes("author")) return "waiting";
  return null;
}

function describeNext({ main, verdict }: Card): string {
  if (main.state !== "open") return main.state === "merged" ? "Merged" : "Closed";
  const [reason] = verdict.reasons;
  if (reason && reason.rule !== "follow-up") return plainNames(reason.action);
  if (reason) return "Reminder due";

  if (verdict.nextActor !== null && verdict.waitingFor) {
    // "Waiting for @ines to merge it." becomes "ines will merge it".
    const words = verdict.waitingFor.match(/^Waiting for (.+?) to (.+?)\.$/);
    if (words && !words[1].startsWith("your ")) {
      return capitalize(plainNames(`${words[1]} will ${words[2]}`));
    }
    return plainNames(verdict.waitingFor.replace(/\.$/, ""));
  }
  if (main.pr?.isDraft) return "Finish your draft";
  if (main.pr) return "Merge it when you are ready";
  return main.myRoles.includes("assignee") && !verdict.waitingFor?.includes("merged")
    ? "Open a draft pull request"
    : (verdict.waitingFor ?? "").replace(/\.$/, "");
}

/** Names read better without the "@": "Reply to maya". */
function plainNames(text: string): string {
  return text.replace(/(^|\s)@(?=\w)/g, "$1");
}

/** "a maintainer will…" starts with a capital, but logins keep their own spelling. */
function capitalize(text: string): string {
  return text.startsWith("a ") ? `A${text.slice(1)}` : text;
}

/** Waiting shows the ones that need a reminder first. Other stages keep the rules' order. */
export function inStage(contributions: Contribution[], stage: Stage): Contribution[] {
  const list = contributions.filter((contribution) => contribution.stage === stage);
  if (stage === "waiting") {
    return [
      ...list.filter((c) => c.isReminderDue),
      ...list.filter((c) => !c.isReminderDue && !c.putAway),
      ...list.filter((c) => c.putAway),
    ];
  }
  if (stage === "done") {
    return list.toSorted((a, b) => finishedAt(b.card).localeCompare(finishedAt(a.card)));
  }
  return list;
}

export function finishedAt({ main }: Card): string {
  return main.mergedAt ?? main.closedAt ?? main.updatedAt;
}

export function countStages(contributions: Contribution[]): Record<Stage, number> {
  const counts: Record<Stage, number> = { turn: 0, start: 0, waiting: 0, done: 0 };
  for (const { stage } of contributions) if (stage) counts[stage]++;
  return counts;
}

/** Every word must appear in the title, project, number or a person's name. */
export function matchesSearch({ card }: Contribution, search: string): boolean {
  const text = [card.main, ...card.related]
    .flatMap((item) => [
      item.title,
      item.repo.fullName,
      `#${item.number}`,
      item.author.login,
      ...item.comments.map((comment) => comment.author.login),
    ])
    .join(" ")
    .toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
