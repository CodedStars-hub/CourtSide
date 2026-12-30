/** Reading meaning from text people wrote on GitHub. */

/** Removes hidden template hints, code and quotes, which are not the author's own words. */
export function visibleText(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?(-->|$)/g, " ")
    .replace(/```[\s\S]*?(```|$)/g, " ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/^\s*>.*$/gm, " ");
}

/** True for "@me", but not for "@me-too", "someone@me.com" or "@org/team". */
export function mentions(markdown: string, login: string): boolean {
  const name = login.replace(/[^\w-]/g, "");
  return new RegExp(`(^|[^\\w@/.-])@${name}(?![\\w-]|/\\w)`, "i").test(visibleText(markdown));
}

export interface IssueReference {
  owner: string;
  name: string;
  number: number;
}

const REPO = "([\\w-]+)/([\\w.-]+)";
/** GitHub's closing words: https://docs.github.com/en/issues/tracking-your-work-with-issues */
const CLOSING_REFERENCE = new RegExp(
  `\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\\s+` +
    `(?:https://github\\.com/${REPO}/issues/(\\d+)|(?:${REPO})?#(\\d+))\\b`,
  "gi",
);

/** Finds "Fixes #12", "closes owner/repo#12" and "resolves https://github.com/.../issues/12". */
export function closingReferences(markdown: string, repoFullName: string): IssueReference[] {
  const [ownOwner, ownName] = repoFullName.split("/");
  return (
    [...visibleText(markdown).matchAll(CLOSING_REFERENCE)]
      .map((match) => ({
        owner: match[1] ?? match[4] ?? ownOwner,
        name: match[2] ?? match[5] ?? ownName,
        number: Number(match[3] ?? match[6]),
      }))
      // GraphQL's Int stops here, and one bad number would fail the whole query.
      .filter((reference) => reference.number > 0 && reference.number <= 2_147_483_647)
  );
}
