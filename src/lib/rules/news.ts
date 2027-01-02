import type { Person, Repo, WorkItem } from "@/lib/types";
import { sameLogin } from "./facts";
import { DAY_MS, isAfter } from "./time";

export interface NewsItem {
  id: string;
  itemId: string;
  kind: "merged" | "approved" | "closed";
  title: string;
  repo: Repo;
  /** Who approved or closed it. null for merges, where GitHub does not tell us. */
  by: string | null;
  url: string;
  at: string;
}

const FIRST_VISIT_DAYS = 7;

/** Good to know, nothing to do: merges, approvals and closures since the last visit. */
export function getNews(items: WorkItem[], lastVisitAt: string | null, now: string): NewsItem[] {
  const since = lastVisitAt ?? new Date(Date.parse(now) - FIRST_VISIT_DAYS * DAY_MS).toISOString();
  // Everything I wrote carries my login, so it does not need to be passed in.
  const me = items.find((item) => item.myRoles.includes("author"))?.author.login ?? null;
  return items
    .flatMap((item) => newsAbout(item, me))
    .filter((news) => isAfter(news.at, since) && !isAfter(news.at, now))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

function newsAbout(item: WorkItem, me: string | null): NewsItem[] {
  const isAuthor = item.myRoles.includes("author");
  const about = { itemId: item.id, title: item.title, repo: item.repo, url: item.url };

  if (item.state === "merged") {
    if (!isAuthor || !item.mergedAt || closedByMe(item, me)) return [];
    return [
      {
        ...about,
        id: `${item.id}:merged`,
        kind: "merged",
        at: item.mergedAt,
        by: null,
      },
    ];
  }
  if (item.state === "closed") {
    // If GitHub did not say who closed it, it may have been me, so say nothing.
    if (!item.closedAt || !item.closedBy || closedByMe(item, me)) return [];
    if (!isAuthor && !item.myRoles.includes("assignee")) return [];
    return [
      {
        ...about,
        id: `${item.id}:closed`,
        kind: "closed",
        at: item.closedAt,
        by: item.closedBy,
      },
    ];
  }
  if (!isAuthor) return [];
  return (item.pr?.reviews ?? [])
    .filter((review) => review.state === "approved" && isSomeoneElse(review.author, item))
    .map((review) => ({
      ...about,
      id: `${item.id}:approved:${review.id}`,
      kind: "approved",
      at: review.submittedAt,
      url: review.url,
      by: review.author.login,
    }));
}

function closedByMe(item: WorkItem, me: string | null): boolean {
  // In my own project, an unknown closer was most likely me.
  if (!item.closedBy) return item.repo.isMine;
  if (me) return sameLogin(item.closedBy, me);
  // Without my login, an assignee who closes the issue is most likely me.
  return item.assignees.some((person) => sameLogin(person.login, item.closedBy!));
}

function isSomeoneElse(person: Person, item: WorkItem): boolean {
  return !person.isBot && !sameLogin(person.login, item.author.login);
}
