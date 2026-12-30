/** Shared class names. Everything you can press is at least 44px tall on phones. */
const button =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9";

export const buttonStyles = {
  primary: `${button} bg-action text-on-action hover:bg-action/85`,
  secondary: `${button} border border-line-strong text-ink hover:bg-sunken`,
  quiet:
    "inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] text-muted transition-colors hover:text-ink sm:min-h-7",
} as const;

export const inputStyles =
  "min-h-11 w-full rounded-lg border border-line-strong bg-page px-3 text-base text-ink placeholder:text-muted sm:min-h-9 sm:text-sm";

/** Rows parted by hairlines, with no box around them. */
export const listStyles = "divide-y divide-line border-y border-line";

export const pageTitle = "font-display text-[1.75rem] sm:text-[2rem]";

export const linkStyles =
  "underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink";
