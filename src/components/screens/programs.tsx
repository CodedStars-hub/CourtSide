"use client";

import { WorkGate } from "@/components/impact/work-gate";
import { ProgramPanel } from "@/components/programs/program-panel";
import { pageTitle } from "@/components/ui/styles";
import { programs } from "@/programs";

export function ProgramsScreen() {
  return (
    <>
      <h1 className={pageTitle}>Programs</h1>
      <p className="mt-2 mb-8 text-muted sm:mb-10">
        Join a program to follow your points and spot missing labels.
      </p>
      <WorkGate>
        {(data) => (
          <div className="space-y-14">
            {programs.map((program) => (
              <ProgramPanel key={program.id} program={program} data={data} />
            ))}
          </div>
        )}
      </WorkGate>
    </>
  );
}
