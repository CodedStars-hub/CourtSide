import type { Card, WorkItem } from "@/lib/types";

/** Every word must be found somewhere on the card: title, repo, number or person. */
export function matchesSearch(card: Card, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const items = [card.main, ...card.related].map((item) => ({ item, text: searchText(item) }));
  return words.every((word) => items.some(({ item, text }) => matchesWord(item, text, word)));
}

function matchesWord(item: WorkItem, text: string, word: string): boolean {
  // "#12" or "repo#12" means exactly that number. "#" alone is someone still typing.
  const [, repo, number] = word.match(/^([^#]*)#(\d*)$/) ?? [];
  if (number !== undefined) {
    const isNumber = number === "" || item.number === Number(number);
    return isNumber && item.repo.fullName.toLowerCase().includes(repo);
  }
  return text.includes(word.replace(/^@/, "")) || String(item.number) === word;
}

function searchText(item: WorkItem): string {
  const people = [
    item.author.login,
    ...item.assignees.map((person) => person.login),
    ...item.comments.map((comment) => comment.author.login),
    ...(item.pr?.reviews.map((review) => review.author.login) ?? []),
    ...(item.pr?.threads.flatMap((thread) => thread.comments.map((c) => c.author.login)) ?? []),
    ...(item.pr?.requestedReviewers ?? []),
  ];
  return [item.title, item.repo.fullName, ...people].join("\n").toLowerCase();
}
