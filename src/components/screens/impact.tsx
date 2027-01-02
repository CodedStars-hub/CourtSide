"use client";

import Link from "next/link";
import { useContributions } from "@/components/app/contributions-provider";
import { ScopeSwitch } from "@/components/app/scope-switch";
import { useWork } from "@/components/app/work-provider";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { CopySummary } from "@/components/impact/copy-summary";
import { MonthChart } from "@/components/impact/month-chart";
import { plural } from "@/components/impact/plural";
import { ProjectGrid } from "@/components/impact/project-grid";
import { impactSummary } from "@/components/impact/summary";
import { Message } from "@/components/ui/message";
import { Page } from "@/components/ui/page";
import { buttonStyles, sectionTitle } from "@/components/ui/styles";
import { getImpact } from "@/lib/impact";
import type { ProjectScope } from "@/lib/types";

const intros: Record<ProjectScope, string> = {
  "open-source": "Pull requests that open source projects merged.",
  personal: "Pull requests in your own repos and in projects where you are a collaborator.",
  all: "Every pull request of yours that was merged. Open source is counted apart.",
};

/** Proof of finished work: how much was merged, when, and where. */
export function ImpactScreen() {
  const state = useContributions();
  const { basePath } = useWork();
  if (!state) {
    return (
      <Page title="Merged PRs">
        <WorkLoading />
      </Page>
    );
  }

  const { data, items, now, scope, kindOf } = state;
  const { total, projects, byMonth } = getImpact(items);
  const openSource = getImpact(data.items.filter(({ repo }) => kindOf(repo) === "open-source"));
  const mine = getImpact(data.items.filter(({ repo }) => kindOf(repo) === "personal"));
  const notCounted = openSource.total + mine.total - total;
  const summary = impactSummary(
    openSource,
    data.me.login,
    mine.projects.map(({ repo }) => repo.fullName),
  );

  return (
    <Page title="Merged PRs" intro={intros[scope]} aside={<ScopeSwitch />}>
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
              {scope === "all" ? (
                <>
                  <Total name="merged in open source">{openSource.total}</Total>
                  <Total name="merged in my projects">{mine.total}</Total>
                </>
              ) : (
                <>
                  <Total name={total === 1 ? "merged pull request" : "merged pull requests"}>
                    {total}
                  </Total>
                  <Total name={projects.length === 1 ? "project" : "projects"}>
                    {projects.length}
                  </Total>
                </>
              )}
            </dl>
            <MonthChart byMonth={byMonth} now={now} />
          </div>
          {/* The summary is proof for others, so it is only for open source. */}
          {scope !== "personal" && openSource.total > 0 && (
            <div className="mt-9">
              <CopySummary text={summary} />
            </div>
          )}
          {scope !== "personal" && openSource.total > 0 && (
            <Section id="open-source" title="Open source">
              <ProjectGrid projects={openSource.projects} />
            </Section>
          )}
          {scope !== "open-source" && mine.total > 0 && (
            <Section id="my-projects" title="My projects">
              <ProjectGrid projects={mine.projects} />
            </Section>
          )}
        </>
      )}
      {notCounted > 0 && (
        <p className="mt-10 text-muted">
          {plural(notCounted, "merged PR")} in{" "}
          {scope === "personal" ? "open source projects" : "your own projects"}{" "}
          {notCounted === 1 ? "is" : "are"} not counted here.
        </p>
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
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className={sectionTitle}>
        {title}
      </h2>
      <div className="mt-5.5">{children}</div>
    </section>
  );
}
