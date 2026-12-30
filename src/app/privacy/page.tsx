import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/app/app-shell";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: `What ${site.name} reads, what it saves, and how to delete it.`,
};

const linkStyles = "font-medium text-ink underline underline-offset-4";

/** Keep this true: check it when changing sign-in, the GitHub cache or storage. */
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16">
      <header className="flex h-16 items-center">
        <Link href="/" aria-label={`${site.name} home`}>
          <Logo />
        </Link>
      </header>
      <main className="pt-6">
        <h1 className="font-display text-4xl">Privacy</h1>
        <p className="mt-3 text-lg text-muted">
          {site.name} reads public information from GitHub to show what needs you. It never posts or
          changes anything there.
        </p>

        <Section title="What it reads">
          <p>
            Your GitHub name, picture address and account number, and your public pull requests and
            issues with their comments, reviews and checks.
          </p>
          <p>
            When you sign in, we ask GitHub for no extra permissions. That means no private
            repositories and no email address.
          </p>
        </Section>

        <Section title="Your sign-in">
          <p>
            GitHub gives the app a key to read public information as you. It is kept in an encrypted
            cookie in your browser for up to two weeks. Code on the page cannot read it, and it is
            never written to a database.
          </p>
        </Section>

        <Section title="Your work from GitHub">
          <p>
            Your pull requests and issues are kept in the server&apos;s memory, so pages load
            quickly. They are not written to a database.
          </p>
          <p>
            This copy counts as fresh for two minutes. After that, your next visit loads a new one.
            If GitHub does not answer, we show the old copy, but never one more than 30 minutes old.
          </p>
          <p>
            The app may run on several servers. Signing out deletes the copy on the server that
            handles it. Any other copy is deleted once it is 30 minutes old, when that server next
            runs, or when it stops.
          </p>
        </Section>

        <Section title="What it saves">
          <p>
            Only your choices in the app: programs you joined, pull requests you added or removed,
            hidden cards, saved views, follow-up times, how many reminders you copied, when you last
            visited, and whether you saw the tour.
          </p>
          <p>
            They stay in your browser. If the people running this copy of the app have set up a
            database, they are saved there instead, with your GitHub account number. Settings tells
            you which one is used. Your light or dark theme is always kept in your browser.
          </p>
        </Section>

        <Section title="What it does not do">
          <p>No ads, no analytics and no tracking. Your data is not sold or shared.</p>
          <p>
            The company that hosts the app may keep its own basic logs, such as internet addresses
            and the pages asked for.
          </p>
        </Section>

        <Section title="How to delete everything">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Open{" "}
              <Link href="/settings" className={linkStyles}>
                Settings
              </Link>{" "}
              while signed in and choose <strong className="text-ink">Delete my data</strong>. This
              removes your saved choices. If they were saved in your browser, do this in each
              browser you used.
            </li>
            <li>Sign out. This removes the cookie and the copy on the server that handles it.</li>
            <li>
              To take back the app&apos;s access, open{" "}
              <a href="https://github.com/settings/applications" className={linkStyles}>
                your applications on GitHub
              </a>
              , find {site.name} and choose Revoke.
            </li>
          </ol>
        </Section>

        <Section title="Questions">
          <p>
            All the code is public. You can read it or ask a question{" "}
            <a href={site.repoUrl} className={linkStyles}>
              on GitHub
            </a>
            .
          </p>
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-muted">{children}</div>
    </section>
  );
}
