"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/config/site";
import { Icon, type IconName } from "@/components/ui/icon";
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
    <span className="inline-flex items-center gap-2 text-lg font-wide">
      <span aria-hidden="true" className="size-3 rounded-full bg-ball ring-2 ring-court" />
      {site.name}
    </span>
  );
}

export function AppShell({
  viewer,
  children,
}: {
  viewer: { login: string; avatarUrl: string | null };
  children: React.ReactNode;
}) {
  const { basePath, isDemo } = useWork();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      {isDemo && (
        <p className="bg-court-out px-4 py-2 text-center text-sm text-white">
          You are looking at made-up data.{" "}
          <Link href="/" className="font-semibold underline">
            Sign in to see your own
          </Link>
        </p>
      )}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-6 px-4">
          <Link href={`${basePath}/needs-you`} aria-label={`${site.name} home`}>
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden h-full sm:block">
            <NavLinks basePath={basePath} />
          </nav>
          <div className="ml-auto">
            <ProfileMenu viewer={viewer} />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-4xl px-4 pt-6 pb-28 sm:pb-16">
        <PreferencesError />
        {children}
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <NavLinks basePath={basePath} />
      </nav>
    </>
  );
}

/** A row with words on wide screens, and icons above words at the bottom of a phone. */
function NavLinks({ basePath }: { basePath: string }) {
  const pathname = usePathname();
  return (
    <ul className="grid h-full grid-cols-4 sm:flex sm:gap-5">
      {links.map(({ href, label, icon }) => {
        const isCurrent = pathname === basePath + href;
        return (
          <li key={href} className="h-full">
            <Link
              href={basePath + href}
              aria-current={isCurrent ? "page" : undefined}
              className={`flex h-full min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium sm:min-h-0 sm:border-y-2 sm:border-t-transparent sm:text-sm ${
                isCurrent
                  ? "text-court sm:border-b-court"
                  : "text-muted hover:text-ink sm:border-b-transparent"
              }`}
            >
              <Icon name={icon} className="size-5 sm:hidden" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
