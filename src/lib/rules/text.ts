import type { Quote } from "@/lib/types";

/** Helpers that read what people wrote. They only look at words; no AI is involved. */

const QUOTE_LENGTH = 140;
/** Where a comment has its own space on the page. */
const LONG_QUOTE_LENGTH = 420;

/** Removes fenced code, quoted lines and hidden HTML comments. */
export function stripCodeAndQuotes(body: string): string {
  return body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(```|~~~)[\s\S]*?(\1|$)/g, "")
    .split("\n")
    .filter((line) => !/^\s*>/.test(line))
    .join("\n")
    .trim();
}

/** Also removes inline code and links, because a "?" inside a URL is not a question. */
function plainWords(body: string): string {
  return stripCodeAndQuotes(body)
    .replace(/`[^`\n]*`/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/’/g, "'")
    .trim();
}

const MENTION = /(?<![\w/`-])@([a-z\d](?:[a-z\d-]*[a-z\d])?)(?![\w/-])/gi;

function mentionedLogins(text: string): string[] {
  return [...text.matchAll(MENTION)].map((match) => match[1].toLowerCase());
}

export function mentions(body: string, login: string): boolean {
  return mentionedLogins(plainWords(body)).includes(login.toLowerCase());
}

/** Names that are only talked about, as in "cc @sam" or "check this with @sam". */
const PASSING_MENTIONS =
  /\b(?:cc|fyi|via|per|with|from|by|to|for|of|and|or|like|ask|ping|thanks):?\s+@[\w-]+(?:(?:,\s*|\s+(?:and\s+)?)@[\w-]+)*/gi;

/** True when it starts with someone else's name, or ends like "what do you think, @sam?" */
export function isForSomeoneElse(body: string, me: string): boolean {
  if (mentions(body, me)) return false;
  const text = plainWords(body).replace(PASSING_MENTIONS, "");
  return (
    /^@[\w-]+(?![\w/'-])/.test(text) ||
    /(?:^|[,.!?;:\n]\s*|\b(?:think|thoughts)\s+)@[\w-]+\s*[?.!]*$/i.test(text)
  );
}

/** Every line is a command for a bot, such as "/retest" or "/ok to test 1a2b3c". */
export function isCommandOnly(body: string): boolean {
  const lines = stripCodeAndQuotes(body)
    .split("\n")
    .filter((line) => line.trim() !== "");
  return lines.length > 0 && lines.every((line) => /^\s*\/[a-z][\w-]*(?:\s|$)/i.test(line));
}

const OPENING_NAMES =
  /^(?:(?:hi|hey|hello|thanks|thank you)[\s,]+)?@[\w-]+(?:(?:[\s,&]|and)+@[\w-]+)*/i;

/**
 * "Thanks, @sam. Can you share it? This is assigned to @me." is mostly for Sam.
 * When someone else is addressed first, only the part that names me is for me.
 */
function partForMe(text: string, me: string): string {
  const opening = text.match(OPENING_NAMES)?.[0];
  if (!opening || mentionedLogins(opening).includes(me.toLowerCase())) return text;
  const all = [...text.matchAll(MENTION)];
  const mine = all.find((match) => match[1].toLowerCase() === me.toLowerCase());
  if (!mine) return text;
  const start = Math.max(...[".", "!", "?", "\n"].map((end) => text.lastIndexOf(end, mine.index)));
  const nextName = all.find(
    (match) => match.index > mine.index && match[1].toLowerCase() !== me.toLowerCase(),
  );
  return text.slice(start + 1, nextName?.index);
}

const REQUESTS = [
  /\b(?:please|pls|plz)\b/i,
  /\b(?:could|can|would|will) (?:you|we)\b/i,
  /\byou(?:'ll)? (?:should|must|need|have to)\b/i,
  /\bneeds? (?:to be|tests?|a test|a rebase|rebasing|docs|a changelog)\b/i,
  /\bmake sure\b/i,
  // An order at the start of a sentence, such as "Add a test.", but not "Fix looks good".
  /(?:^|[.!\n]\s*)(?:@[\w-]+[\s,:]+)?(?:add|fix|rename|remove|move|use|update|rebase|squash|change|revert)\s+(?!(?:looks?|is|was|seems?|works?|sounds)\b)\w/i,
];

function asksForSomething(text: string): boolean {
  return text.includes("?") || REQUESTS.some((pattern) => pattern.test(text));
}

const EMOJI =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f]|:[a-z\d_+-]+:/giu;

/** "Thanks for the PR but…" is not only praise. */
const HOLDS_BACK =
  /\b(?:but|however|although|though|except|once|unless|until|if|when|after|before|not|nit|missing|needs?|should|must)\b/i;

const PRAISE_PHRASES =
  /\b(?:thanks|thank you|thx|congrats|congratulations)(?: (?:so|very) much| a lot| a ton)?(?: (?:for|on) [^.,;:!\n]{0,60})?/gi;

/** "I'll review this week" is a promise, so there is nothing for me to do. */
const PROMISES =
  /\b(?:(?:i|we)(?:'ll| will)|will) (?:take a look|have a look|look|review|check|merge)\b[^.,;:!\n]{0,60}/gi;

const PRAISE_WORDS = new Set(
  (
    "lgtm ty cheers great good nice awesome amazing excellent perfect fantastic wonderful brilliant cool " +
    "lovely love neat super solid clean work job stuff catch fix pr contribution addition change changes update updates idea one " +
    "looks look looking well done approved approving merging merged ship it this that the a an is so very really much " +
    "to me all your you for and now here i we just yes yep ok okay welcome appreciate appreciated wow yay again"
  ).split(" "),
);

/** Neutral words such as "this one" are not praise by themselves. */
const NEUTRAL_ONLY =
  /^(?:(?:pr|work|job|stuff|fix|one|looks?|looking|it|this|that|the|an?|is|so|very|really|much|to|me|all|your?|you|for|and|now|here|i|we|just|again|change|changes|updates?|contribution|addition|idea)\s*)+$/i;

/** Short text such as "Thanks!", "LGTM" or an emoji, with no question or request. */
export function isPraiseOnly(body: string): boolean {
  const text = plainWords(body);
  if (text === "" || asksForSomething(text) || HOLDS_BACK.test(text)) return false;

  const withoutEmoji = text.replace(EMOJI, " ").replace(/(?<!\w)\+1(?!\w)/g, " ");
  const hasEmoji = withoutEmoji !== text;
  const withoutPraise = withoutEmoji
    .replace(MENTION, " ")
    .replace(PRAISE_PHRASES, " ")
    .replace(PROMISES, " ");
  const hasPraisePhrase = withoutPraise !== withoutEmoji.replace(MENTION, " ");
  const rest = withoutPraise.replace(/[^\p{L}\p{N}']+/gu, " ").trim();

  if (rest === "") return hasEmoji || hasPraisePhrase;
  const words = rest.toLowerCase().split(" ");
  if (words.length > 15 || !words.every((word) => PRAISE_WORDS.has(word))) return false;
  return hasEmoji || hasPraisePhrase || !NEUTRAL_ONLY.test(rest);
}

/** It asks me a question or makes a request. A mention alone is not enough. */
export function needsAnAnswer(body: string, me: string): boolean {
  if (isPraiseOnly(body) || isCommandOnly(body)) return false;
  return asksForSomething(partForMe(plainWords(body), me));
}

/** "Assigned to you, go ahead!" The start-assigned rule covers this, so it needs no reply. */
export function isAssignmentNote(body: string): boolean {
  const text = plainWords(body);
  return (
    text.length <= 120 &&
    !text.includes("?") &&
    !HOLDS_BACK.test(text) &&
    /\b(?:assigned|assigning|go ahead|all yours|it's yours)\b/i.test(text)
  );
}

/** The first characters on one line (140 by default), or null when there is nothing to quote. */
export function quote(body: string, maxLength = QUOTE_LENGTH): string | null {
  const text = stripCodeAndQuotes(body).replace(/\s+/g, " ").trim();
  if (text === "") return null;
  // Array.from keeps emoji whole.
  const letters = Array.from(text);
  if (letters.length <= maxLength) return text;
  return `${letters
    .slice(0, maxLength - 1)
    .join("")
    .trimEnd()}…`;
}

/** The comment with its writer, for the task page. */
export function quoteOf(by: string, body: string): Quote | null {
  const text = quote(body, LONG_QUOTE_LENGTH);
  return text === null ? null : { by, text };
}

/** `@maya asked: "Can you add a test?"` */
export function quoteFrom(login: string, body: string): string {
  const words = quote(body);
  if (words === null) return `@${login} left a comment.`;
  const verb = plainWords(body).includes("?") ? "asked" : "wrote";
  return `@${login} ${verb}: "${words}"`;
}
