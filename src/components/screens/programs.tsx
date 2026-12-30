"use client";

import { WorkGate } from "@/components/impact/work-gate";
import { ProgramPanel } from "@/components/programs/program-panel";
import { programs } from "@/programs";

export function ProgramsScreen() {
  return (
    <>
      <h1 className="font-wide text-2xl sm:text-3xl">Programs</h1>
      <p className="mt-1 mb-6 text-muted">
        Join a program to follow your points and spot missing labels.
      </p>
      <WorkGate>
        {(data) => (
          <div className="space-y-6">
            {programs.map((program) => (
              <ProgramPanel key={program.id} program={program} data={data} />
            ))}
          </div>
        )}
      </WorkGate>
    </>
  );
}
