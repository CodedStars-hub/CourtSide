"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWork } from "@/components/app/work-provider";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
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
      <h1 className="mb-6 font-wide text-2xl sm:text-3xl">Settings</h1>
      <div className={`divide-y divide-line px-4 sm:px-6 ${panelStyles}`}>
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
            <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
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
    <section aria-labelledby={id} className="py-6">
      <h2 id={id} className="mb-2 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
