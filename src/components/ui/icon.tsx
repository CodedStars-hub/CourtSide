/** Simple line icons, drawn on a 20 by 20 grid. Decorative: always pair one with words. */
const paths = {
  reply: "M8 5 3 10l5 5M3.5 10H12a5 5 0 0 1 5 5v1",
  start: "M6 4v12l10-6z",
  "follow-up": "M10 3a7 7 0 1 0 7 7M10 6v4l3 2M14 3h3v3",
  search: "M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM13.5 13.5 17 17",
  close: "M5 5l10 10M15 5 5 15",
  check: "M4 10.5 8 14.5 16 6",
  refresh: "M16 10a6 6 0 1 1-1.8-4.2M16 3v3.5h-3.5",
  external: "M8 4H4v12h12v-4M11 3h6v6M17 3l-8 8",
  copy: "M7 7h9v10H7zM13 7V3H4v10h3",
  clock: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4l3 2",
  chevron: "m5 8 5 5 5-5",
  home: "M3 9.5 10 3l7 6.5V17h-4.5v-5h-5v5H3z",
  cards: "M3.5 3H9v14H3.500zM11.500 3H17v14h-5.500z",
  back: "m12 4-6 6 6 6",
  filter: "M3 5h14M6 10h8M8.5 15h3",
  chart: "M4 16v-5M10 16V4M16 16V8",
  flag: "M5 17V3M5 4h10l-2 3.5L15 11H5",
  warning: "M10 3 2.5 16.5h15zM10 8v4M10 14.2v.1",
  merge:
    "M6 7v10M6 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM14 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 7c0 3 3 4 6 4",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
