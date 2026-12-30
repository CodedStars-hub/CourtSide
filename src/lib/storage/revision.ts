/**
 * Every save gets a new random revision and lists the revisions it may replace:
 * the last one this window knows of, plus its own saves that have no answer yet.
 *
 * That one check covers three problems:
 * - Another window or device saved first: its revision is not in our list.
 * - Our older save arrives after our newer one: the newer one is not in its list.
 * - The data was deleted: null is not in our list, so old data cannot come back.
 */
export type Revision = string | null;

export const REVISION_PATTERN = /^[0-9a-f]{32}$/;

/** The most revisions one save may list. */
export const MAX_REPLACES = 20;

/** Not crypto.randomUUID, which is missing when testing on a phone over plain http. */
export function newRevision(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
