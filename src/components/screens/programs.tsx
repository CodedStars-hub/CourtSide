"use client";

import { useContributions } from "@/components/app/contributions-provider";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { ProgramPanel } from "@/components/programs/program-panel";
import { Page } from "@/components/ui/page";
import { programs } from "@/programs";

export function ProgramsScreen() {
  const data = useContributions()?.data;
  return (
    <Page title="Programs" intro="Your points, and what is missing.">
      {data ? (
        <>
          <WorkNotices />
          <div className="space-y-20">
            {programs.map((program) => (
              <ProgramPanel key={program.id} program={program} data={data} />
            ))}
          </div>
        </>
      ) : (
        <WorkLoading />
      )}
    </Page>
  );
}
