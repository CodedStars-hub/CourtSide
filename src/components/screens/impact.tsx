"use client";

import { useWork } from "@/components/app/work-provider";
import { MonthChart } from "@/components/impact/month-chart";
import { plural } from "@/components/impact/plural";
import { OrganizationList, RepoList } from "@/components/impact/repo-split";
import { WorkGate } from "@/components/impact/work-gate";
import { Message } from "@/components/ui/message";
import { buttonStyles, pageTitle } from "@/components/ui/styles";
import { getImpact } from "@/lib/impact";
import type { WorkData } from "@/lib/types";
import Link from "next/link";

export function ImpactScreen() {
  return (
    <>
      <h1 className={pageTitle}>Impact</h1>
      <p className="mt-2 mb-8 text-muted sm:mb-10">
        What you have finished in other people&apos;s projects.
      </p>
      <WorkGate>{(data) => <ImpactContent data={data} />}</WorkGate>
    </>
  );
}

function ImpactContent({ data }: { data: WorkData }) {
  const { basePath } = useWork();
  const { total, organizations, byOrg, byMonth, ownRepos } = getImpact(data.items);

  return (
    <div className="space-y-12">
      {total === 0 ? (
        <Message
          title="No merged pull requests here yet"
          action={
            <Link href={`${basePath}/needs-you`} className={buttonStyles.secondary}>
              See what needs you
            </Link>
          }
        >
          When a project merges one of your pull requests, it shows up here.
        </Message>
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-16 gap-y-6">
            <Total label={total === 1 ? "merged pull request" : "merged pull requests"}>
              {total}
            </Total>
            <Total label={organizations === 1 ? "organization" : "organizations"}>
              {organizations}
            </Total>
          </dl>
          <Section id="months" title="Merges by month">
            <MonthChart byMonth={byMonth} now={data.fetchedAt} />
          </Section>
          <Section id="projects" title="Where they were merged">
            <OrganizationList byOrg={byOrg} />
          </Section>
        </>
      )}
      {ownRepos.total > 0 && (
        <Section id="own" title="In your own projects">
          <p>{plural(ownRepos.total, "merged pull request")}, not counted above.</p>
          <p className="mt-1 mb-3 text-sm text-muted">
            You can merge these yourself, so we keep them apart. That way the total above shows only
            work that someone else accepted.
          </p>
          <RepoList repos={ownRepos.repos} />
        </Section>
      )}
    </div>
  );
}

function Total({ label, children }: { label: string; children: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-2 text-sm text-muted">{label}</dt>
      <dd className="font-display text-6xl tabular-nums sm:text-7xl">{children}</dd>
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
    <section aria-labelledby={id} className="border-t border-line pt-6">
      <h2 id={id} className="mb-5 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
