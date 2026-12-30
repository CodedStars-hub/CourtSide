import type { Rule } from "../rule";
import { isAgreementCheck } from "./cla-needed";

export const checksFailing: Rule = {
  id: "checks-failing",
  lane: "do-now",
  why: "A check fails on your pull request but not on the project's main branch.",
  check({ item, myPr }) {
    // null means we do not know about the main branch, so the engine shows "Checking…".
    const failing = (myPr?.checks ?? []).filter(
      (c) => c.state === "failing" && c.failsOnDefaultBranch === false && !isAgreementCheck(c),
    );
    if (failing.length === 0) return null;
    const [first] = failing;
    return {
      label: "Fix",
      action:
        failing.length === 1
          ? `Fix the failing "${first.name}" check`
          : `Fix ${failing.length} failing checks`,
      text:
        failing.length === 1
          ? `The "${first.name}" check is failing.`
          : `${failing.length} checks are failing, starting with "${first.name}".`,
      steps: [
        "Open the check and find the first error.",
        "Run the same command on your computer.",
        "Fix it and push.",
      ],
      url: first.url ?? `${item.url}/checks`,
      linkText: "Open checks",
      since: first.completedAt ?? myPr!.lastPushAt ?? item.updatedAt,
    };
  },
};
