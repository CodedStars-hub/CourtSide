import type { Card } from "@/lib/types";
import { buildFacts } from "./facts";
import { ADD_LABEL_WARNING } from "./rules/label-missing";
import { reviewerToAsk } from "./rules/re-request-review";
import { describeWaiting } from "./waiting";

/** After two reminders with no answer, it is fine to spend time elsewhere. */
export function shouldMoveOn(followUpsSent: number): boolean {
  return followUpsSent >= 2;
}

/** A short, polite message to copy. The app never posts it. */
export function followUpMessage(card: Card): string {
  const item = card.main;
  const reason = card.verdict.reasons.find((r) => r.label === "Follow up");
  // We only suggest reminders on items the user wrote, so the author is the user.
  const me = item.author.login;
  const facts = buildFacts(item, {
    me,
    now: item.updatedAt,
    followUpDays: {},
    programs: [],
    programOverrides: {},
  });

  if (reason?.rule === "label-missing") {
    const labels = reason.text.slice(ADD_LABEL_WARNING.length).split(". ")[0];
    return `Hi, thanks for merging this! Could you please add ${labels}? The program I am taking part in needs it to count this pull request.`;
  }
  if (reason?.rule === "re-request-review" && item.pr) {
    const reviewer = reviewerToAsk(item.pr, me);
    return `${hello(reviewer ? `@${reviewer}` : null)} I have pushed the changes you asked for. Could you take another look when you have time? Thank you!`;
  }

  const { kind, nextActor } = describeWaiting(facts);
  const greeting = hello(nextActor);
  switch (kind) {
    case "merge":
      return `${greeting} this pull request is approved. Could it be merged when you have a moment? Thank you!`;
    case "run-checks":
      return `${greeting} the checks on this pull request need a maintainer's approval to run. Could you start them when you have a moment? Thank you!`;
    case "threads":
      return `${greeting} I have answered your review comments. Could you check if anything is still open? Thank you!`;
    case "issue":
      return `${greeting} could someone take a look at this issue when there is time? I am happy to add more details. Thank you!`;
    default:
      return item.pr
        ? `${greeting} could you review this pull request when you have time? I am happy to make changes. Thank you!`
        : `${greeting} is there any news on this issue? Thank you!`;
  }
}

function hello(nextActor: string | null): string {
  return nextActor?.startsWith("@") ? `Hi ${nextActor},` : "Hi,";
}
