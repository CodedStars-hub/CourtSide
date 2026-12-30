import type { Rule } from "../rule";
import { isPraiseOnly, needsAnAnswer, quoteFrom, quoteOf } from "../text";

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
      action: `Read @${message.by}'s comment`,
      quote: quoteOf(message.by, message.body),
      steps: [
        "Open the comment on GitHub.",
        "Reply if they need something. If not, mark this as done.",
      ],
      text: quoteFrom(message.by, message.body),
      url: message.url,
      linkText: "Open comment",
      since: message.at,
    };
  },
};
