import { colorNames, projectColors, type ColorName } from "@/config/project-colors";
import type { Preferences, WorkItem } from "@/lib/types";

/** Neighbors look alike, so jump. 7 and 18 share no divisor, so this still reaches every color. */
const STEP = 7;

/** The color a project starts from. The same on every device. */
export function usualColor(fullName: string): ColorName {
  // FNV-1a, a short hash that spreads similar names well.
  let hash = 0x811c9dc5;
  for (const letter of fullName.toLowerCase()) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0;
  }
  return colorNames[(hash >>> 4) % colorNames.length];
}

/**
 * One color for each project, by repo in lower case. The user's own choice always wins. The
 * others avoid colors that are taken, until there are more projects than colors. The oldest
 * project picks first, so a new project never changes the color of an old one.
 */
export function assignColors(
  items: WorkItem[],
  choices: Preferences["projects"],
): Map<string, ColorName> {
  const firstSeen = new Map<string, string>();
  for (const { repo, createdAt } of items) {
    const key = repo.fullName.toLowerCase();
    const known = firstSeen.get(key);
    if (!known || createdAt < known) firstSeen.set(key, createdAt);
  }
  const oldestFirst = [...firstSeen].sort(
    ([a, seenA], [b, seenB]) => seenA.localeCompare(seenB) || a.localeCompare(b),
  );

  const colors = new Map<string, ColorName>();
  for (const [key, { color }] of Object.entries(choices)) if (color) colors.set(key, color);
  const taken = new Set(colors.values());
  for (const [key] of oldestFirst) {
    if (colors.has(key)) continue;
    const usual = usualColor(key);
    const start = colorNames.indexOf(usual);
    const inOrder = colorNames.map((_, i) => colorNames[(start + i * STEP) % colorNames.length]);
    const color = inOrder.find((name) => !taken.has(name)) ?? usual;
    colors.set(key, color);
    taken.add(color);
  }
  return colors;
}

export function colorValue(name: ColorName): string {
  return projectColors[name];
}
