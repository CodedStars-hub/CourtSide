"use client";

import Link from "next/link";
import { useWork } from "@/components/app/work-provider";
import { Page } from "@/components/ui/page";
import { linkStyles, panelStyles, sectionTitle } from "@/components/ui/styles";
import { DeleteData } from "./delete-data";
import { FollowUpSettings } from "./follow-up-settings";
import { ProjectSettings } from "./project-settings";
import { PutAway } from "./put-away";

export function SettingsContent({ hasDatabase }: { hasDatabase: boolean }) {
  const { isDemo } = useWork();
  const isInAccount = hasDatabase && !isDemo;

  return (
    <Page title="Settings">
      <div className="max-w-3xl space-y-5.5">
        <Section
          id="projects"
          title="Projects"
          intro="Give each project a color, and choose if it counts as open source. Your own repos, and other people's where you are a collaborator, start as my projects."
        >
          <ProjectSettings />
        </Section>
        <Section
          id="remind"
          title="Reminder timing"
          intro="We suggest a reminder when a project is quiet for longer than usual. You can choose your own time for each one."
        >
          <FollowUpSettings />
        </Section>
        <Section
          id="put-away"
          title="Moved to waiting"
          intro="Contributions you moved to Waiting yourself. They come back when something new happens."
        >
          <PutAway />
        </Section>
        <Section
          id="data"
          title="Your data"
          intro={
            <>
              {isInAccount
                ? "Your choices are saved with your account. A copy of your work is in this browser."
                : isDemo
                  ? "Your choices in the demo are saved in this browser only."
                  : "Your choices and a copy of your work are saved in this browser only."}{" "}
              <Link href="/privacy" className={linkStyles}>
                Read about privacy
              </Link>
            </>
          }
        >
          <DeleteData isDemo={isDemo} />
        </Section>
      </div>
    </Page>
  );
}

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={`p-6 sm:p-8 ${panelStyles}`}>
      <h2 id={id} className={sectionTitle}>
        {title}
      </h2>
      <p className="mt-2 max-w-xl text-muted">{intro}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}
