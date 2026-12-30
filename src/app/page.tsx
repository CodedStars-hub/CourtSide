import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/app/app-shell";
import { Court } from "@/components/ui/court";
import { LabelBadge } from "@/components/ui/label-badge";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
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
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4">
      <header className="flex h-16 items-center">
        <Logo />
      </header>
      <main className="grid flex-1 content-center items-center gap-10 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div>
          <h1 className="font-wide text-4xl leading-[1.08] sm:text-5xl">{site.tagline}</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">
            {site.name} reads your open source pull requests and issues on GitHub, and shows which
            ones need you and which are waiting on someone else.
          </p>
          {errorText && (
            <p role="alert" className="mt-5 rounded-lg bg-follow-soft px-4 py-3 text-follow">
              {errorText}
            </p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            {/* A plain link: this leaves the app for GitHub, so it must not be prefetched. */}
            <a href="/api/auth/login" className={buttonStyles.primary}>
              Sign in with GitHub
            </a>
            <Link href="/demo/needs-you" className={buttonStyles.secondary}>
              Try the demo
            </Link>
          </div>
          <p className="mt-4 max-w-prose text-sm text-muted">
            Reads public information only. It never posts, comments or changes anything on GitHub.
          </p>
        </div>
        <div>
          <Court yours={2} theirs={5} />
          <div className={`mt-3 p-4 ${panelStyles}`}>
            <LabelBadge label="Reply" />
            <p className="mt-3 font-semibold">@maya asked: “Can you add a test for empty input?”</p>
            <p className="mt-1 text-sm text-muted">example-labs/flashkv #6 · waiting 2 days</p>
          </div>
        </div>
      </main>
      <footer className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line py-6 text-sm text-muted">
        <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
          Privacy
        </Link>
        <a href={site.repoUrl} className="underline underline-offset-4 hover:text-ink">
          Source code on GitHub
        </a>
      </footer>
    </div>
  );
}
