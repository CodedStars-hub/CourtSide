import type { WorkItem } from "@/lib/types";

/**
 * GitHub can miss a link from issue to pull request that we found in the text.
 * Returns new items where something was added and leaves the given ones alone.
 */
export function linkMyPullRequests(items: WorkItem[]): WorkItem[] {
  const missing = new Map<string, WorkItem[]>();
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const pr of items) {
    for (const closes of pr.pr?.closesIssues ?? []) {
      const links = byId.get(closes.id)?.issue?.linkedPullRequests;
      if (!links || links.some((link) => link.id === pr.id)) continue;
      missing.set(closes.id, [...(missing.get(closes.id) ?? []), pr]);
    }
  }
  if (missing.size === 0) return items;

  return items.map((item) => {
    const prs = missing.get(item.id);
    if (!prs || !item.issue) return item;
    const added = prs.map(({ id, number, title, url, state, author, createdAt, labels }) => {
      return { id, number, title, url, state, author, createdAt, labels };
    });
    const linkedPullRequests = [...item.issue.linkedPullRequests, ...added];
    return { ...item, issue: { ...item.issue, linkedPullRequests } };
  });
}
