import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/app/app-shell";
import { pageTitle, sectionTitle } from "@/components/ui/styles";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: `What ${site.name} reads, what it saves, and how to delete it.`,
};

const linkStyles = "font-medium text-ink underline underline-offset-4";

/** Keep this true: check it when changing sign-in, the sync with GitHub or storage. */
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20">
      <header className="flex h-20 items-center">
        <Link href="/" aria-label={`${site.name} home`}>
          <Logo />
        </Link>
      </header>
      <main className="pt-6">
        <h1 className={pageTitle}>Privacy</h1>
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
            Your pull requests and issues are saved in this browser, so the app opens at once. They
            pass through our server on the way from GitHub, but it keeps no copy.
          </p>
          <p>
            Signing out removes the saved copy from this browser. So does signing in with another
            account. Until then it stays, also when you close the app.
          </p>
          <p>
            For about a day, the server remembers how fast each project usually answers. That is
            about the project, not about you.
          </p>
          <p>
            Project pictures load straight from GitHub, so GitHub can see that your browser asked
            for them.
          </p>
        </Section>

        <Section title="What it saves">
          <p>
            Only your choices in the app: programs you joined, pull requests you added or removed,
            work you moved to waiting, project colors, which projects count as open source, reminder
            times, how many reminders you copied, and when you last visited.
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
              removes your saved choices and the work saved in this browser. Do this in each browser
              you used. While you stay signed in, the app reads your work from GitHub again.
            </li>
            <li>Sign out. This removes the cookie and the work saved in this browser.</li>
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
    <section className="mt-11">
      <h2 className={sectionTitle}>{title}</h2>
      <div className="mt-2 space-y-3 text-muted">{children}</div>
    </section>
  );
}
