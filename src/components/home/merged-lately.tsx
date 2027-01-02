"use client";

import Link from "next/link";
import { useProjectColor } from "@/components/app/project-colors";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { ProjectTile } from "@/components/contributions/project-tile";
import { plural } from "@/components/impact/plural";
import { linkStyles, panelStyles, sectionTitle } from "@/components/ui/styles";
import { getImpact, getRecentMerges, type ProjectCount } from "@/lib/impact";

const DAYS = 30;
const MOST_PROJECTS = 5;
/** With more merges than this in one project, a square stands for several. */
const MOST_SQUARES = 40;

/**
 * Every merged pull request as a small square in its project's color. The big number is open
 * source, unless the user looks at their own projects only. The two are never mixed.
 */
export function MergedLately() {
  const state = useContributions();
  const { basePath } = useWork();
  if (!state) return null;

  const { data, now, scope, kindOf } = state;
  const shownKind = scope === "personal" ? "personal" : "open-source";
  const items = data.items.filter(({ repo }) => kindOf(repo) === shownKind);
  const rest = data.items.filter(({ repo }) => kindOf(repo) !== shownKind);
  const { total, before, projects } = getRecentMerges(items, now, DAYS);
  const restTotal = getRecentMerges(rest, now, DAYS).total;
  const allTime = getImpact(items).total;
  const perSquare = Math.ceil((projects[0]?.count ?? 1) / MOST_SQUARES);
  const others = projects.slice(MOST_PROJECTS);
  const othersCount = others.reduce((sum, { count }) => sum + count, 0);

  return (
    <section aria-labelledby="merged-lately" className={`flex flex-col p-6 sm:p-8 ${panelStyles}`}>
      <h2 id="merged-lately" className={sectionTitle}>
        {shownKind === "personal" ? "PRs merged in my projects" : "Open source PRs merged"} in the
        last {DAYS} days
      </h2>
      <p className="mt-5 flex flex-wrap items-baseline gap-x-4">
        <span className="font-display text-[4rem] leading-none! text-done tabular-nums sm:text-[5rem]">
          {total}
        </span>
        <span className="text-lg text-muted">{compare(total, before)}</span>
      </p>

      {total > 0 && (
        <ul className="mt-8 space-y-5">
          {projects.slice(0, MOST_PROJECTS).map((project) => (
            <ProjectRow key={project.repo.fullName} project={project} perSquare={perSquare} />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <p className="mt-5 text-muted">
          And {othersCount} more in {plural(others.length, "other project")}.
        </p>
      )}
      {perSquare > 1 && <p className="mt-5 text-muted">One square is {perSquare} merges.</p>}

      {restTotal > 0 && (
        <p className="mt-5 text-muted">
          Plus {restTotal} in {shownKind === "personal" ? "open source" : "my projects"}, counted
          apart.
        </p>
      )}

      <p className="mt-auto pt-8">
        <Link href={`${basePath}/impact`} className={linkStyles}>
          {allTime > 0 ? `See all ${allTime} merged` : "See your impact"}
        </Link>
      </p>
    </section>
  );
}

function ProjectRow({ project, perSquare }: { project: ProjectCount; perSquare: number }) {
  const colorOf = useProjectColor();
  const { repo, count } = project;
  return (
    <li className="flex items-center gap-3.5">
      <ProjectTile repo={repo} isSmall />
      <div className="min-w-0 flex-1">
        <span className="block truncate font-medium">{repo.name}</span>
        <span aria-hidden="true" className="mt-1.5 flex flex-wrap gap-1">
          {Array.from({ length: Math.ceil(count / perSquare) }, (_, index) => (
            <span
              key={index}
              className="size-3.5 rounded-[0.25rem]"
              style={{ background: colorOf(repo.fullName) }}
            />
          ))}
        </span>
      </div>
      <span className="font-display text-2xl tabular-nums">{count}</span>
    </li>
  );
}

function compare(total: number, before: number): string {
  if (before === 0) return total > 0 ? "A great start" : "Your next one will show up here";
  if (total === before) return `The same as the ${DAYS} days before`;
  const difference = Math.abs(total - before);
  return `${difference} ${total > before ? "more" : "fewer"} than the ${DAYS} days before`;
}
