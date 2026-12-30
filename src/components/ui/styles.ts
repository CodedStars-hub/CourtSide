/** Shared class names. Everything you can press is at least 44px tall. */
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-50";

export const buttonStyles = {
  primary: `${button} bg-action text-on-action hover:opacity-85`,
  secondary: `${button} bg-raised text-ink hover:opacity-85`,
  quiet:
    "inline-flex min-h-11 items-center gap-2 text-[0.9375rem] text-muted transition-colors hover:text-ink",
} as const;

export const inputStyles =
  "min-h-12 w-full rounded-xl border border-transparent bg-surface px-4 text-base text-ink placeholder:text-muted";

/** A dark block on the page. */
export const panelStyles = "rounded-[1.75rem] bg-surface";

/** Rows parted by hairlines, with no box around them. */
export const listStyles = "divide-y divide-line border-y border-line";

export const pageTitle =
  "font-display text-[2.125rem] leading-[1.08] tracking-[-0.035em] sm:text-[2.75rem] 2xl:text-[3.25rem]";

export const sectionTitle = "font-display text-[1.3125rem]";

export const linkStyles =
  "underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink";
