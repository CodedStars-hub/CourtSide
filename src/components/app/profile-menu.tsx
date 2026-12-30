"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { setTheme, useTheme, type Theme } from "./theme";
import { useWork } from "./work-provider";

const themes: { value: Theme; label: string }[] = [
  { value: "system", label: "Same as device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const row = "flex min-h-11 w-full items-center rounded-md px-3 text-sm hover:bg-sunken";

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
      <summary className="flex min-h-11 list-none items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <Icon name="user" className="size-5" />
        <span className="max-w-28 truncate sm:max-w-40">{viewer.login}</span>
        <Icon name="chevron" />
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-60 rounded-xl border border-line bg-surface p-2 shadow-lg">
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
                className="accent-court"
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
          <form action="/api/auth/logout" method="post">
            <button className={row}>Sign out</button>
          </form>
        )}
      </div>
    </details>
  );
}
