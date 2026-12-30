import type { Rule } from "../rule";
import { needsAnAnswer, quoteFrom } from "../text";

export const maintainerQuestion: Rule = {
  id: "maintainer-question",
  lane: "do-now",
  why: "A maintainer asked you something, and you have not answered yet.",
  check({ newMessages, ctx }) {
    const question = newMessages.findLast((message) => needsAnAnswer(message.body, ctx.me));
    if (!question) return null;
    return {
      label: "Reply",
      text: quoteFrom(question.by, question.body),
      url: question.url,
      linkText: "Open comment",
      since: question.at,
    };
  },
};
