import type { GraphqlRunner } from "./client";
import { GithubError, toGithubError } from "./errors";
import { SEARCH_ISSUES_QUERY, SEARCH_PRS_QUERY } from "./queries";
import type { PageInfo, RawListItem } from "./raw";

/** GitHub never returns more than this many results for one search. */
const SEARCH_LIMIT = 1_000;
const PAGE_SIZE = 50;
/** Before GitHub existed. */
const EARLIEST = "2008-01-01T00:00:00Z";
const RECENT_DAYS = 90;

export interface Search {
  query: string;
  /** Which date splits a search with too many results. */
  dateField: "created" | "merged" | "closed";
  /** Used in "We could not load ...". */
  words: string;
}

/** `is:public` everywhere: private work never belongs in this app. */
export function buildSearches(me: string, now: string) {
  const since = new Date(Date.parse(now) - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
  const openIssue = "is:public is:issue is:open";
  const closedIssue = `is:public is:issue is:closed closed:>=${since}`;
  return {
    openPrs: {
      query: `is:public is:pr is:open author:${me}`,
      dateField: "created",
      words: "your open pull requests",
    },
    openIssues: {
      query: `${openIssue} author:${me}`,
      dateField: "created",
      words: "your open issues",
    },
    assigned: {
      query: `${openIssue} assignee:${me}`,
      dateField: "created",
      words: "issues assigned to you",
    },
    commented: {
      query: `${openIssue} commenter:${me}`,
      dateField: "created",
      words: "issues you commented on",
    },
    mentioned: {
      query: `${openIssue} mentions:${me}`,
      dateField: "created",
      words: "issues that mention you",
    },
    mergedPrs: {
      query: `is:public is:pr is:merged author:${me}`,
      dateField: "merged",
      words: "your merged pull requests",
    },
    closedPrs: {
      query: `is:public is:pr is:closed is:unmerged author:${me}`,
      dateField: "closed",
      words: "your closed pull requests",
    },
    closedIssues: {
      query: `${closedIssue} author:${me}`,
      dateField: "created",
      words: "your recently closed issues",
    },
    closedAssigned: {
      query: `${closedIssue} assignee:${me}`,
      dateField: "created",
      words: "closed issues assigned to you",
    },
  } satisfies Record<string, Search>;
}

interface SearchPage {
  search: { issueCount: number; pageInfo: PageInfo; nodes: (Partial<RawListItem> | null)[] };
}

export interface SearchResult {
  words: string;
  items: RawListItem[];
  /** Set when some or all results are missing. */
  error: GithubError | null;
}

/** Runs one search to the end. Keeps the pages that worked if a later one fails. */
export async function runSearch(
  run: GraphqlRunner,
  search: Search,
  now: string,
): Promise<SearchResult> {
  const result: SearchResult = { words: search.words, items: [], error: null };

  const query = search.query.includes("is:pr") ? SEARCH_PRS_QUERY : SEARCH_ISSUES_QUERY;

  async function readPage(q: string, after: string | null) {
    const { data, errors } = await run<SearchPage>(query, { q, first: PAGE_SIZE, after });
    if (!data) throw new GithubError("unavailable");
    if (errors?.length) result.error ??= new GithubError("unavailable");
    return data.search;
  }

  async function readAll(range: { from: number; to: number } | null): Promise<void> {
    const q = range
      ? `${search.query} ${search.dateField}:${toSecond(range.from)}..${toSecond(range.to)}`
      : search.query;
    let page = await readPage(q, null);

    const { from, to } = range ?? { from: Date.parse(EARLIEST), to: Date.parse(now) };
    if (page.issueCount > SEARCH_LIMIT && to - from > 1_000) {
      // Too many for one search, so search each half of the time range.
      const middle = Math.floor((from + to) / 2_000) * 1_000;
      await Promise.all([readAll({ from, to: middle }), readAll({ from: middle + 1_000, to })]);
      return;
    }

    for (;;) {
      for (const node of page.nodes) if (node?.id) result.items.push(node as RawListItem);
      if (!page.pageInfo.hasNextPage) return;
      page = await readPage(q, page.pageInfo.endCursor);
    }
  }

  try {
    await readAll(null);
  } catch (error) {
    result.error = toGithubError(error);
  }
  return result;
}

function toSecond(time: number): string {
  return `${new Date(time).toISOString().slice(0, 19)}Z`;
}
