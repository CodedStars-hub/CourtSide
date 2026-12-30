import type { Rule } from "../rule";
import { isPraiseOnly, needsAnAnswer, quoteFrom } from "../text";

export const unclearComment: Rule = {
  id: "unclear-comment",
  lane: "do-soon",
  why: "A maintainer wrote something new, and we cannot tell if they need anything from you.",
  check({ newMessages, ctx }) {
    const message = newMessages.findLast(
      ({ body, isApproval }) => !isApproval && !isPraiseOnly(body) && !needsAnAnswer(body, ctx.me),
    );
    if (!message) return null;
    return {
      label: "Take a look",
      text: quoteFrom(message.by, message.body),
      url: message.url,
      linkText: "Open comment",
      since: message.at,
    };
  },
};
