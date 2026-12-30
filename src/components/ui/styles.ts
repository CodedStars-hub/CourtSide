/** Shared class names. Buttons are at least 44px tall on touch screens. */
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10";

export const buttonStyles = {
  primary: `${button} bg-court text-on-court hover:bg-court/90`,
  secondary: `${button} border border-line-strong bg-surface text-ink hover:bg-sunken`,
  quiet:
    "inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline sm:min-h-8",
} as const;

export const inputStyles =
  "min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-base text-ink placeholder:text-muted sm:min-h-10 sm:text-sm";

export const panelStyles = "rounded-xl border border-line bg-surface";
