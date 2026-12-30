"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWork } from "@/components/app/work-provider";
import { buttonStyles, linkStyles, pageTitle } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import { DeleteData } from "./delete-data";
import { FollowUpSettings } from "./follow-up-settings";
import { HiddenCards } from "./hidden-cards";
import { SavedViews } from "./saved-views";

export function SettingsContent({ hasDatabase }: { hasDatabase: boolean }) {
  const { isDemo, basePath } = useWork();
  const { ready, update } = usePreferences();
  const router = useRouter();
  const isInAccount = hasDatabase && !isDemo;

  function showTour() {
    update((preferences) => ({ ...preferences, tourDone: false }));
    router.push(`${basePath}/needs-you`);
  }

  return (
    <>
      <h1 className={`mb-8 sm:mb-10 ${pageTitle}`}>Settings</h1>
      <div className="divide-y divide-line border-t border-line">
        <Section id="follow-up" title="When to follow up">
          <FollowUpSettings />
        </Section>
        <Section id="views" title="Saved views">
          <SavedViews />
        </Section>
        <Section id="hidden" title="Hidden cards">
          <HiddenCards />
        </Section>
        <Section id="tour" title="Quick tour">
          <p className="text-muted">Three short steps about the Needs you page.</p>
          <button
            type="button"
            className={`mt-3 ${buttonStyles.secondary}`}
            disabled={!ready}
            onClick={showTour}
          >
            Show the tour again
          </button>
        </Section>
        <Section id="data" title="Your data">
          <p className="text-muted">
            {isInAccount
              ? "Your choices are saved in this app's database, linked to your GitHub account, so they follow you to other devices."
              : "Your choices are saved in this browser only. Other devices and browsers do not see them."}{" "}
            <Link href="/privacy" className={linkStyles}>
              Read about privacy
            </Link>
          </p>
          <DeleteData isDemo={isDemo} />
        </Section>
      </div>
    </>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-10 gap-y-2 py-8 md:grid-cols-[11rem_minmax(0,1fr)]"
    >
      <h2 id={id} className="font-medium">
        {title}
      </h2>
      <div className="min-w-0 text-sm">{children}</div>
    </section>
  );
}
