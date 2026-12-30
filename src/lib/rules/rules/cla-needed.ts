import type { Check } from "@/lib/types";
import type { Rule } from "../rule";

const AGREEMENT =
  /(?<![a-z])(?:cla|dco|easycla)(?![a-z])|contributor license|developer certificate/i;

export function isAgreementCheck(check: Check): boolean {
  return AGREEMENT.test(check.name);
}

/**
 * CLA Assistant sets "license/cla" to pending, not failing, until you sign
 * (src/server/src/services/status.js in its repo). For other checks, including
 * DCO, pending only means that they are still running.
 */
function needsMySignature(check: Check): boolean {
  if (check.state === "pending") return /^license\/cla$/i.test(check.name);
  return check.state === "failing" && isAgreementCheck(check);
}

export const claNeeded: Rule = {
  id: "cla-needed",
  lane: "do-now",
  why: "This project needs you to sign an agreement before it can accept your work.",
  check({ item, myPr }) {
    const check = myPr?.checks.find(needsMySignature);
    if (!check) return null;
    const isDco = /dco|developer certificate/i.test(check.name);
    return {
      label: "Fix",
      action: isDco ? "Sign off your commits" : "Sign the contributor agreement",
      text: isDco
        ? "Your commits need a sign-off line."
        : "Sign the contributor agreement so this can be merged.",
      steps: isDco
        ? [
            "Open the check to see which commits need it.",
            "Run: git commit --amend --signoff (for the last commit).",
            "Push with --force-with-lease.",
          ]
        : [
            "Open the check.",
            "Follow its link and sign with your GitHub account.",
            "Wait for the check to run again.",
          ],
      url: check.url ?? `${item.url}/checks`,
      linkText: "Open check",
      since: check.completedAt ?? myPr!.lastPushAt ?? item.updatedAt,
    };
  },
};
