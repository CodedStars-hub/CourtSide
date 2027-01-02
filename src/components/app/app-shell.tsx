"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { timeAgo } from "@/components/cards/time";
import { useClock } from "@/components/cards/use-clock";
import { Ball } from "@/components/ui/ball";
import { Icon, type IconName } from "@/components/ui/icon";
import { site } from "@/config/site";
import { countStages } from "@/lib/stages/stages";
import { ContributionsProvider, useContributions } from "./contributions-provider";
import { PreferencesError } from "./preferences-error";
import { ProfileMenu } from "./profile-menu";
import { SearchDialog, useSearchShortcut } from "./search-dialog";
import { useWork } from "./work-provider";

const links: { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/contributions", label: "Contributions", icon: "cards" },
  { href: "/impact", label: "Merged PRs", icon: "chart" },
  { href: "/programs", label: "Programs", icon: "flag" },
];

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[1.3125rem] font-bold tracking-[-0.03em]">
      <Ball />
      {site.name}
    </span>
  );
}

/** A sidebar beside the page. On phones, a bar at the top and the links at the bottom. */
export function AppShell({
  viewer,
  children,
}: {
  viewer: { login: string; avatarUrl: string | null };
  children: React.ReactNode;
}) {
  const [isSearching, setIsSearching] = useState(false);
  useSearchShortcut(() => setIsSearching(true));
  return (
    <ContributionsProvider>
      <div className="md:pl-62">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-raised focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Header viewer={viewer} onSearch={() => setIsSearching(true)} />
        <main id="main" tabIndex={-1} className="pb-20 outline-none md:pb-0">
          <PreferencesError />
          {children}
        </main>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-page p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden"
        >
          <NavLinks />
        </nav>
      </div>
      {isSearching && <SearchDialog onClose={() => setIsSearching(false)} />}
    </ContributionsProvider>
  );
}

function Header({ viewer, onSearch }: { viewer: { login: string }; onSearch: () => void }) {
  const { basePath, isDemo } = useWork();
  return (
    <header className="flex h-16 items-center border-b border-line bg-page px-5 max-md:pr-2 md:fixed md:inset-y-0 md:left-0 md:z-30 md:h-auto md:w-62 md:flex-col md:items-stretch md:border-r md:border-b-0 md:p-4">
      <div className="mr-auto flex items-center gap-3 md:mr-0 md:px-3 md:pt-3 md:pb-7">
        <Link href={`${basePath}/home`} aria-label={`${site.name} home`}>
          <Logo />
        </Link>
        {isDemo && <span className="text-[0.9375rem] text-muted">Demo</span>}
      </div>
      <nav aria-label="Main" className="hidden md:block">
        <NavLinks />
      </nav>
      <button
        type="button"
        onClick={onSearch}
        className="flex min-h-12 min-w-11 items-center justify-center gap-3.5 rounded-xl px-3 text-[1.0625rem] font-medium text-muted transition-colors hover:text-ink md:mt-1 md:justify-start"
      >
        <Icon name="search" className="size-5.5" />
        <span className="max-md:sr-only">Search</span>
        <kbd className="ml-auto font-sans text-sm max-md:hidden">⌘K</kbd>
      </button>
      <div className="contents md:mt-auto md:block md:space-y-1">
        {isDemo ? (
          <p className="hidden px-3 pb-3 text-[0.9375rem] text-muted md:block">
            This is made-up data.{" "}
            <Link href="/" className="text-ink underline underline-offset-4">
              Use your own
            </Link>
          </p>
        ) : (
          <Freshness />
        )}
        <ProfileMenu viewer={viewer} />
      </div>
    </header>
  );
}

function NavLinks() {
  const pathname = usePathname();
  const { basePath } = useWork();
  const contributions = useContributions()?.contributions;
  const yourTurn = contributions ? countStages(contributions).turn : 0;
  return (
    <ul className="grid gap-1 max-md:grid-cols-4">
      {links.map(({ href, label, icon }) => {
        const isCurrent = pathname.startsWith(basePath + href);
        return (
          <li key={href}>
            <Link
              href={basePath + href}
              aria-current={isCurrent ? "page" : undefined}
              className={`relative flex min-h-13 items-center gap-3.5 rounded-xl px-3 text-[1.0625rem] font-medium transition-colors max-md:flex-col max-md:justify-center max-md:gap-1 max-md:px-0 max-md:text-xs md:min-h-12 ${
                isCurrent ? "bg-raised text-ink" : "text-muted hover:text-ink"
              }`}
            >
              <Icon name={icon} className="size-5.5" />
              {label}
              {href === "/contributions" && yourTurn > 0 && (
                <span className="ml-auto min-w-7 rounded-lg bg-turn px-1.5 text-center text-[0.9375rem] leading-6.5 font-bold text-page max-md:absolute max-md:top-0.5 max-md:left-[56%] max-md:min-w-5 max-md:text-xs max-md:leading-5">
                  {yourTurn}
                  <span className="sr-only"> need your action</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** How old the data is, with a way to read it again. */
function Freshness() {
  const { data, isLoading, refresh } = useWork();
  const clock = useClock();
  return (
    <button
      type="button"
      onClick={refresh}
      disabled={isLoading}
      className="flex min-h-11 min-w-11 items-center justify-center gap-3.5 rounded-xl px-3 text-[0.9375rem] text-muted transition-colors hover:text-ink md:w-full md:justify-start"
    >
      <Icon name="refresh" className={`size-5 ${isLoading ? "animate-spin" : ""}`} />
      <span className="max-md:sr-only">
        {isLoading
          ? "Checking GitHub…"
          : `Refresh${data ? ` · ${timeAgo(data.fetchedAt, clock)}` : ""}`}
      </span>
    </button>
  );
}
