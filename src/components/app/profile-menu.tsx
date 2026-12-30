"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { clearSavedWork } from "@/lib/sync";
import { setTheme, useTheme, type Theme } from "./theme";
import { useWork } from "./work-provider";

const themes: { value: Theme; label: string }[] = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "Same as device" },
];

const row = "flex min-h-11 w-full items-center rounded-md px-3 text-[0.9375rem] hover:bg-raised";

export function ProfileMenu({ viewer }: { viewer: { login: string } }) {
  const { isDemo, basePath } = useWork();
  const theme = useTheme();
  const menu = useRef<HTMLDetailsElement>(null);

  // <details> handles opening and keyboard use. We add closing on Escape and outside clicks.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }
    function onClick(event: MouseEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const close = () => {
    if (menu.current) menu.current.open = false;
  };

  return (
    <details ref={menu} className="relative">
      <summary className="flex min-h-11 list-none items-center gap-3 rounded-xl px-3 font-medium hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-raised text-sm font-semibold uppercase"
        >
          {viewer.login[0]}
        </span>
        <span className="truncate max-md:sr-only md:flex-1">{viewer.login}</span>
        <Icon name="chevron" className="size-4 text-muted max-md:hidden md:rotate-180" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-56 rounded-xl border border-line bg-surface p-1.5 shadow-xl shadow-black/8 md:right-auto md:bottom-full md:left-0 md:mt-0 md:mb-1">
        <Link href={`${basePath}/settings`} className={row} onClick={close}>
          Settings
        </Link>
        <Link href="/privacy" className={row} onClick={close}>
          Privacy
        </Link>
        <fieldset className="my-1 border-y border-line py-2">
          <legend className="sr-only">Theme</legend>
          {themes.map(({ value, label }) => (
            <label key={value} className={`${row} cursor-pointer gap-2`}>
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => setTheme(value)}
                className="accent-action"
              />
              {label}
            </label>
          ))}
        </fieldset>
        {isDemo ? (
          <Link href="/" className={row}>
            Leave the demo
          </Link>
        ) : (
          <>
            {/* A plain link: it leaves the app for GitHub, which asks which account to use. */}
            <a href="/api/auth/login" className={row}>
              Switch account
            </a>
            <form
              action="/api/auth/logout"
              method="post"
              onSubmit={(event) => {
                // First remove the saved work from this browser, then sign out.
                event.preventDefault();
                const form = event.currentTarget;
                void clearSavedWork().then(() => form.submit());
              }}
            >
              <button className={row}>Sign out</button>
            </form>
          </>
        )}
      </div>
    </details>
  );
}
