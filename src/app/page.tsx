import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/app/app-shell";
import { GrassCourt } from "@/components/ui/grass-court";
import { LabelBadge } from "@/components/ui/label-badge";
import { buttonStyles, linkStyles } from "@/components/ui/styles";
import { site } from "@/config/site";
import { getViewer } from "@/lib/auth/session";

const errors: Record<string, string> = {
  "not-configured":
    "Sign-in is not set up on this copy of the app yet. You can still try the demo.",
  "access-denied": "GitHub sign-in was cancelled. Nothing was shared.",
  "sign-in-failed": "GitHub sign-in did not finish. Please try again.",
};

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  if (await getViewer()) redirect("/needs-you");
  const { error } = await searchParams;
  const errorText = typeof error === "string" ? errors[error] : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col px-5 sm:px-10 lg:px-16">
        <header className="flex h-16 items-center sm:h-20">
          <Logo />
        </header>
        <main className="my-auto max-w-xl py-10 sm:py-16">
          <h1 className="font-display text-[2.75rem] leading-none sm:text-6xl xl:text-7xl">
            {site.tagline}
          </h1>
          <p className="mt-6 max-w-md text-lg text-muted">
            {site.name} reads your open source pull requests and issues on GitHub, and shows which
            ones need you and which are waiting on someone else.
          </p>
          {errorText && (
            <p role="alert" className="mt-6 max-w-md rounded-lg bg-sunken px-4 py-3 text-sm">
              {errorText}
            </p>
          )}
          <div className="mt-9 flex flex-wrap gap-3">
            {/* A plain link: this leaves the app for GitHub, so it must not be prefetched. */}
            <a href="/api/auth/login" className={`${buttonStyles.primary} ${large}`}>
              Sign in with GitHub
            </a>
            <Link href="/demo/needs-you" className={`${buttonStyles.secondary} ${large}`}>
              Try the demo
            </Link>
          </div>
          <p className="mt-6 max-w-md text-sm text-muted">
            Reads public information only. It never posts, comments or changes anything on GitHub.
          </p>
        </main>
        <footer className="hidden gap-6 py-7 text-sm text-muted lg:flex">
          <FooterLinks />
        </footer>
      </div>

      <div className="relative min-h-[30rem] overflow-hidden bg-court-out">
        <GrassCourt className="absolute inset-0 size-full" />
        <div className="absolute inset-x-5 bottom-6 mx-auto max-w-md rounded-2xl bg-page p-5 shadow-2xl shadow-black/40 sm:p-6 lg:bottom-12">
          <LabelBadge label="Reply" />
          <p className="mt-3 text-lg leading-snug font-medium">
            @maya asked: “Can you add a test for empty input?”
          </p>
          <p className="mt-2 text-sm text-muted">example-labs/flashkv #6 · waiting 2 days</p>
        </div>
      </div>

      <footer className="flex gap-6 px-5 py-6 text-sm text-muted sm:px-10 lg:hidden">
        <FooterLinks />
      </footer>
    </div>
  );
}

const large = "sm:min-h-11 sm:px-5";

function FooterLinks() {
  return (
    <>
      <Link href="/privacy" className={linkStyles}>
        Privacy
      </Link>
      <a href={site.repoUrl} className={linkStyles}>
        Source code on GitHub
      </a>
    </>
  );
}
