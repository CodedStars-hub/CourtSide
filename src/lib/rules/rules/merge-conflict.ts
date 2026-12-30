import { isApproved } from "../facts";
import type { Rule } from "../rule";

export const mergeConflict: Rule = {
  id: "merge-conflict",
  lane: "do-soon",
  why: "Your changes overlap with newer changes in the project, so GitHub cannot merge them.",
  check({ item, myPr, ctx }) {
    if (myPr?.mergeable !== "conflict") return null;
    const approved = isApproved(myPr, ctx.me);
    return {
      lane: approved ? "do-now" : "do-soon",
      label: "Fix",
      text: approved
        ? "This is approved, but a conflict stops it from being merged."
        : "This has a conflict with the main branch.",
      help: "1. Get the latest main branch. 2. Merge it into your branch and choose which lines to keep. 3. Test, then push.",
      url: `${item.url}/conflicts`,
      linkText: "Open conflict",
      // GitHub does not say when a conflict began, so this is the closest safe guess.
      since: item.updatedAt,
    };
  },
};
