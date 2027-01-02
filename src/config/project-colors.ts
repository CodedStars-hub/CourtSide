/** Pastel colors for projects, in rainbow order. Dark text on each has a contrast of at least 7:1. */
export const projectColors = {
  pink: "#ffcbe0",
  rose: "#f595aa",
  coral: "#ffb8ab",
  apricot: "#fbbd8b",
  peach: "#ffd9ba",
  cream: "#fff4dc",
  butter: "#fbe7a1",
  lime: "#dcefa6",
  green: "#b5e39f",
  mint: "#b5efcb",
  teal: "#8fd6c6",
  aqua: "#b4ecf1",
  sky: "#98d2f8",
  blue: "#bcd3ff",
  periwinkle: "#aab6fb",
  lavender: "#d5c8ff",
  orchid: "#e2aef2",
  cloud: "#d9dee8",
} as const;

export type ColorName = keyof typeof projectColors;

export const colorNames = Object.keys(projectColors) as ColorName[];
