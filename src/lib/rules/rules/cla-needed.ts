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
      text: isDco
        ? "Your commits need a sign-off line."
        : "Sign the contributor agreement so this can be merged.",
      help: isDco
        ? "1. Open the check to see which commits need it. 2. Run: git commit --amend --signoff (for the last commit). 3. Push with --force-with-lease."
        : "1. Open the check. 2. Follow its link and sign with your GitHub account. 3. Wait for the check to run again.",
      url: check.url ?? `${item.url}/checks`,
      linkText: "Open check",
      since: check.completedAt ?? myPr!.lastPushAt ?? item.updatedAt,
    };
  },
};
