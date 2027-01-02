"use client";

import Link from "next/link";
import { useWork } from "@/components/app/work-provider";
import { tabColors } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import type { Contribution } from "@/lib/stages/stages";
import { isInTab, tabNames, type Tab } from "@/lib/stages/tabs";

/** The same names and numbers as the tabs on Contributions. */
const SHOWN: Tab[] = ["open", "merged", "closed", "issues"];
const MOST_TILES = 3;

/** All the work in one band: how much of each kind, and in which projects. */
export function WorkBand({ contributions }: { contributions: Contribution[] }) {
  const { basePath } = useWork();
  const kinds = SHOWN.map((tab) => ({
    tab,
    list: contributions.filter((c) => c.stage !== null && isInTab(c, tab)),
  }));
  return (
    <section aria-label="All your work">
      <ul className="grid grid-cols-2 gap-0.5 overflow-hidden rounded-[1.75rem] lg:grid-cols-4">
        {kinds.map(({ tab, list }) => (
          <li key={tab}>
            <Link
              href={`${basePath}/contributions?tab=${tab}`}
              className="flex h-full flex-col bg-surface p-5 transition-colors hover:bg-raised focus-visible:-outline-offset-4 sm:p-7"
            >
              <span
                className={`font-display text-[3rem] leading-none! tabular-nums sm:text-[4rem] ${tabColors[tab]}`}
              >
                {list.length}
              </span>{" "}
              <span className="mt-2 text-lg font-medium">{tabNames[tab]}</span>
              <ProjectTiles contributions={list} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pictures of the first few projects, then how many more there are. */
function ProjectTiles({ contributions }: { contributions: Contribution[] }) {
  const repos = [
    ...new Map(contributions.map(({ card }) => [card.main.repo.fullName, card.main.repo])).values(),
  ];
  const more = repos.length - MOST_TILES;
  return (
    <span aria-hidden="true" className="mt-6 flex h-9 items-center gap-1.5">
      {repos.slice(0, MOST_TILES).map((repo) => (
        <ProjectTile key={repo.fullName} repo={repo} isSmall />
      ))}
      {more > 0 && <span className="ml-1 text-muted max-sm:hidden">+{more}</span>}
    </span>
  );
}
