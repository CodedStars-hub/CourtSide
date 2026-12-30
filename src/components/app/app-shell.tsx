"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/config/site";
import { Icon, type IconName } from "@/components/ui/icon";
import { Ball } from "@/components/ui/turn-balance";
import { PreferencesError } from "./preferences-error";
import { ProfileMenu } from "./profile-menu";
import { useWork } from "./work-provider";

const links: { href: string; label: string; icon: IconName }[] = [
  { href: "/needs-you", label: "Needs you", icon: "court" },
  { href: "/my-work", label: "My work", icon: "list" },
  { href: "/impact", label: "Impact", icon: "chart" },
  { href: "/programs", label: "Programs", icon: "flag" },
];

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-lg">
      <Ball />
      {site.name}
    </span>
  );
}

/** A sidebar on wide screens. On smaller ones, a top bar, with the links at the bottom of a phone. */
export function AppShell({
  viewer,
  children,
}: {
  viewer: { login: string; avatarUrl: string | null };
  children: React.ReactNode;
}) {
  const { basePath, isDemo } = useWork();
  return (
    <div className="lg:pl-60">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex h-14 items-center gap-8 border-b border-line px-4 sm:px-6 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:h-auto lg:w-60 lg:flex-col lg:items-stretch lg:gap-0 lg:border-r lg:border-b-0 lg:bg-sunken lg:p-3">
        <Link
          href={`${basePath}/needs-you`}
          aria-label={`${site.name} home`}
          className="lg:px-3 lg:pt-3 lg:pb-7"
        >
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden sm:block">
          <NavLinks basePath={basePath} />
        </nav>
        <div className="ml-auto lg:mt-auto lg:ml-0">
          <ProfileMenu viewer={viewer} />
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-[54rem] px-4 pt-5 pb-28 outline-none sm:px-6 sm:pt-10 sm:pb-20 lg:px-10"
      >
        {isDemo && (
          <p className="mb-4 text-[0.8125rem] text-muted sm:mb-8">
            Demo with made-up data.{" "}
            <Link href="/" className="font-medium text-ink underline underline-offset-4">
              Use your own
            </Link>
          </p>
        )}
        <PreferencesError />
        {children}
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <NavLinks basePath={basePath} />
      </nav>
    </div>
  );
}

function NavLinks({ basePath }: { basePath: string }) {
  const pathname = usePathname();
  return (
    <ul className="grid grid-cols-4 sm:flex sm:gap-1 lg:flex-col">
      {links.map(({ href, label, icon }) => {
        const isCurrent = pathname === basePath + href;
        return (
          <li key={href}>
            <Link
              href={basePath + href}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs transition-colors sm:min-h-9 sm:flex-row sm:justify-start sm:gap-3 sm:rounded-lg sm:px-3 sm:text-sm ${
                isCurrent
                  ? "font-medium text-ink sm:bg-ink/6"
                  : "text-muted hover:text-ink sm:hover:bg-ink/4"
              }`}
            >
              <Icon name={icon} className="size-5 sm:hidden lg:block lg:size-4.5" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
