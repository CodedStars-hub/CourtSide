import type { Rule } from "../rule";
import { needsAnAnswer, quoteFrom, quoteOf } from "../text";

export const maintainerQuestion: Rule = {
  id: "maintainer-question",
  lane: "do-now",
  why: "A maintainer asked you something, and you have not answered yet.",
  check({ newMessages, ctx }) {
    const question = newMessages.findLast((message) => needsAnAnswer(message.body, ctx.me));
    if (!question) return null;
    return {
      label: "Reply",
      action: `Reply to @${question.by}`,
      quote: quoteOf(question.by, question.body),
      steps: [
        "Open the comment on GitHub.",
        "Answer it, even if the answer is short. If they asked for a change, say when you will make it.",
      ],
      text: quoteFrom(question.by, question.body),
      url: question.url,
      linkText: "Open comment",
      since: question.at,
    };
  },
};
