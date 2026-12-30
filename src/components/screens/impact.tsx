"use client";

import Link from "next/link";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { CopySummary } from "@/components/impact/copy-summary";
import { MonthChart } from "@/components/impact/month-chart";
import { ProjectGrid } from "@/components/impact/project-grid";
import { impactSummary } from "@/components/impact/summary";
import { Message } from "@/components/ui/message";
import { Page } from "@/components/ui/page";
import { buttonStyles, sectionTitle } from "@/components/ui/styles";
import { getImpact } from "@/lib/impact";

/** Proof of finished work: how much was merged, when, and where. */
export function ImpactScreen() {
  const state = useContributions();
  const { basePath } = useWork();
  if (!state) {
    return (
      <Page title="Impact">
        <WorkLoading />
      </Page>
    );
  }

  const { data, now } = state;
  const impact = getImpact(data.items);
  const { total, projects, byMonth, own } = impact;

  return (
    <Page
      title="Impact"
      intro="Your work that other people merged."
      aside={total > 0 && <CopySummary text={impactSummary(impact, data.me.login)} />}
    >
      <WorkNotices />
      {total === 0 ? (
        <Message
          title="Nothing merged yet"
          action={
            <Link href={`${basePath}/home`} className={buttonStyles.secondary}>
              See what to do next
            </Link>
          }
        >
          When a project merges your pull request, it shows up here.
        </Message>
      ) : (
        <>
          <div className="grid items-end gap-x-24 gap-y-14 xl:grid-cols-[auto_minmax(0,1fr)]">
            <dl className="flex flex-wrap gap-x-14 gap-y-8 xl:flex-col">
              <Total name={total === 1 ? "merged pull request" : "merged pull requests"}>
                {total}
              </Total>
              <Total name={projects.length === 1 ? "project" : "projects"}>{projects.length}</Total>
            </dl>
            <MonthChart byMonth={byMonth} now={now} />
          </div>
          <Section id="projects" title="By project">
            <ProjectGrid projects={projects} />
          </Section>
        </>
      )}
      {own.total > 0 && (
        <Section
          id="own"
          title="Your own projects"
          intro="You can merge these yourself, so they are not in the total."
        >
          <ProjectGrid projects={own.projects} />
        </Section>
      )}
    </Page>
  );
}

function Total({ name, children }: { name: string; children: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-2 text-lg text-muted">{name}</dt>
      <dd className="font-display text-[5.5rem] leading-[0.9]! tracking-[-0.05em]! sm:text-[7.5rem]">
        {children}
      </dd>
    </div>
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
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className={sectionTitle}>
        {title}
      </h2>
      {intro && <p className="mt-1.5 text-muted">{intro}</p>}
      <div className="mt-5.5">{children}</div>
    </section>
  );
}
