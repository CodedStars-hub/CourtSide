import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/app/app-shell";
import { ExampleCards } from "@/components/start/example-cards";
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
  await connection();
  if (await getViewer()) redirect("/home");
  const { error } = await searchParams;
  const errorText = typeof error === "string" ? errors[error] : undefined;
  const now = new Date().toISOString();

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <header className="flex h-20 items-center px-5 sm:px-8 xl:px-16">
        <Logo />
      </header>
      <div className="flex flex-1 flex-col lg:min-h-[38rem] lg:justify-center">
        <main className="relative z-1 px-5 pt-10 pb-14 sm:px-8 lg:w-1/2 lg:py-10 xl:px-16">
          <h1 className="font-display text-[clamp(2.875rem,6.2vw,7rem)] leading-[1.02]! tracking-[-0.045em]!">
            {site.tagline}
          </h1>
          <p className="mt-7 max-w-md text-xl text-muted">
            See every open source contribution, where it stands, and what to do next.
          </p>
          {errorText && (
            <p role="alert" className="mt-7 max-w-md rounded-2xl bg-surface px-5 py-4">
              {errorText}
            </p>
          )}
          <div className="mt-10 flex flex-wrap gap-3">
            {/* A plain link: this leaves the app for GitHub, so it must not be prefetched. */}
            <a href="/api/auth/login" className={`${buttonStyles.primary} ${large}`}>
              Sign in with GitHub
            </a>
            <Link href="/demo/home" className={`${buttonStyles.secondary} ${large}`}>
              Try the demo
            </Link>
          </div>
          <p className="mt-6 text-muted">
            Reads public information only. Never posts or changes anything.
          </p>
        </main>
        <div className="px-5 sm:px-8 lg:absolute lg:top-1/2 lg:left-[54%] lg:-translate-y-1/2 lg:px-0">
          <ExampleCards now={now} />
        </div>
      </div>
      <footer className="relative z-1 flex gap-7 px-5 py-7 text-muted sm:px-8 xl:px-16">
        <Link href="/privacy" className={linkStyles}>
          Privacy
        </Link>
        <a href={site.repoUrl} className={linkStyles}>
          Source code
        </a>
      </footer>
    </div>
  );
}

const large = "min-h-14! px-6! text-[1.0625rem]";
