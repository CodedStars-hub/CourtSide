import type { WorkData } from "@/lib/types";

/** Add one when WorkData changes shape. Older copies are then read again from GitHub. */
export const SAVED_VERSION = 2;

const FULL_READ_EVERY_MS = 7 * 24 * 60 * 60 * 1000;

/** The copy of one person's work kept in their browser. */
export interface SavedWork {
  version: number;
  login: string;
  data: WorkData;
  /** Finished work is complete up to this time. null if it never was. */
  syncedAt: string | null;
  /** When all finished work was last read, not only the changes. */
  fullSyncAt: string | null;
}

/** Where the next sync continues, or null to read everything. */
export function nextSince(saved: SavedWork | null, now: number): string | null {
  if (!saved?.syncedAt || !saved.fullSyncAt) return null;
  return now - Date.parse(saved.fullSyncAt) <= FULL_READ_EVERY_MS ? saved.syncedAt : null;
}

/** The newer of two copies. Storage can be behind when it is full or blocked. */
export function newest(a: SavedWork | null, b: SavedWork | null): SavedWork | null {
  if (!a || !b) return a ?? b;
  return Date.parse(b.data.fetchedAt) > Date.parse(a.data.fetchedAt) ? b : a;
}

/** Checks what came out of storage. null for another version, another person or damaged data. */
export function parseSaved(value: unknown, login: string): SavedWork | null {
  if (!isObject(value) || value.version !== SAVED_VERSION || value.login !== login) return null;
  const { data, syncedAt, fullSyncAt } = value;
  if (!isDateOrNull(syncedAt) || !isDateOrNull(fullSyncAt) || !isWorkData(data)) return null;
  return { version: SAVED_VERSION, login, data, syncedAt, fullSyncAt };
}

/** Checks the parts that would crash a screen if they were missing. */
export function isWorkData(value: unknown): value is WorkData {
  return (
    isObject(value) &&
    isObject(value.me) &&
    typeof value.me.login === "string" &&
    isDate(value.fetchedAt) &&
    Array.isArray(value.warnings) &&
    isObject(value.followUpDays) &&
    Array.isArray(value.items) &&
    value.items.every(isWorkItem)
  );
}

function isWorkItem(item: unknown): boolean {
  if (!isObject(item) || !isObject(item.repo) || !isObject(item.author)) return false;
  const texts = [item.id, item.title, item.url, item.body, item.state, item.detail];
  const lists = [item.assignees, item.myRoles, item.labels, item.comments];
  const { pr, issue } = item;
  if (isObject(pr)) lists.push(pr.reviews, pr.threads, pr.checks, pr.closesIssues);
  else if (isObject(issue)) lists.push(issue.linkedPullRequests);
  else return false;
  return (
    texts.every((text) => typeof text === "string") &&
    lists.every(Array.isArray) &&
    typeof item.repo.fullName === "string" &&
    isDate(item.createdAt) &&
    isDate(item.updatedAt)
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isDateOrNull(value: unknown): value is string | null {
  return value === null || isDate(value);
}
