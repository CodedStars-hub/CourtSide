"use client";

import Link from "next/link";
import { useState } from "react";
import { useProjectColor } from "@/components/app/project-colors";
import { useWork } from "@/components/app/work-provider";
import { ProjectTile } from "@/components/contributions/project-tile";
import { buttonStyles } from "@/components/ui/styles";
import type { ProjectCount } from "@/lib/impact";

const PAGE_SIZE = 12;

/** Each project as a block in its own color, like the top of a contribution card. */
export function ProjectGrid({ projects }: { projects: ProjectCount[] }) {
  const { basePath } = useWork();
  const colorOf = useProjectColor();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const left = projects.length - limit;
  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18.25rem),1fr))] gap-3 sm:gap-5.5">
        {projects.slice(0, limit).map(({ repo, count }) => (
          <li key={repo.fullName}>
            <Link
              href={`${basePath}/contributions?${new URLSearchParams({ tab: "merged", project: repo.fullName })}`}
              className="group flex h-full justify-between gap-x-4 rounded-[1.75rem] p-5 text-on-project max-sm:items-center sm:flex-col sm:gap-y-9 sm:p-6"
              style={{ background: colorOf(repo.fullName) }}
            >
              <span className="flex min-w-0 items-center gap-3.5">
                <ProjectTile repo={repo} isOnColor />
                <span className="min-w-0 leading-snug">
                  <span className="block truncate text-[1.0625rem] font-semibold underline-offset-4 group-hover:underline">
                    {repo.name}
                  </span>
                  <span className="block truncate text-[0.9375rem]">{repo.owner}</span>
                </span>
              </span>
              <span className="flex items-baseline gap-2.5 text-lg">
                <span className="font-display text-[2.5rem] leading-none! sm:text-[3.5rem]">
                  {count}
                </span>
                <span className="max-sm:sr-only">merged</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {left > 0 && (
        <button
          type="button"
          onClick={() => setLimit(limit + PAGE_SIZE)}
          className={`mt-7 ${buttonStyles.secondary}`}
        >
          Show {Math.min(left, PAGE_SIZE)} more
        </button>
      )}
    </>
  );
}
