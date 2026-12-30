/** White text on each of these has a contrast of at least 5:1. */
const COLORS = [
  "#c2452c",
  "#1a7a63",
  "#6a58d6",
  "#2a6bbb",
  "#b8436f",
  "#80621a",
  "#3b7a2a",
  "#a34a9e",
  "#28737f",
  "#a8501f",
];

/** A project always gets the same color, on every device. */
export function projectColor(fullName: string): string {
  // FNV-1a, a short hash that spreads similar names well.
  let hash = 0x811c9dc5;
  for (const letter of fullName.toLowerCase()) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0;
  }
  return COLORS[(hash >>> 4) % COLORS.length];
}
