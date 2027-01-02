"use client";

import Link from "next/link";
import { useWork } from "@/components/app/work-provider";
import { timeAgo } from "@/components/cards/time";
import { contributionPath } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import { Icon, type IconName } from "@/components/ui/icon";
import { linkStyles, panelStyles, sectionTitle } from "@/components/ui/styles";
import type { NewsItem } from "@/lib/rules/news";

const MOST_NEWS = 5;

const kinds: Record<NewsItem["kind"], { word: string; icon: IconName; color: string }> = {
  merged: { word: "Merged", icon: "merge", color: "text-done" },
  approved: { word: "Approved", icon: "check", color: "text-waiting" },
  closed: { word: "Closed", icon: "close", color: "text-muted" },
};

/** What other people did since the last visit. Titles stop after two lines, so it scans fast. */
export function WhatChanged({ news, now }: { news: NewsItem[]; now: string }) {
  const { basePath } = useWork();
  return (
    <section aria-labelledby="what-changed" className={`flex flex-col p-6 sm:p-8 ${panelStyles}`}>
      <h2 id="what-changed" className={sectionTitle}>
        Recent updates
      </h2>
      {news.length === 0 && (
        <p className="mt-5 text-lg text-muted">Nothing new since your last visit.</p>
      )}
      <ul className="-mx-3 mt-4 space-y-1">
        {news.slice(0, MOST_NEWS).map((item) => {
          const { word, icon, color } = kinds[item.kind];
          return (
            <li key={item.id}>
              <Link
                href={basePath + contributionPath(item.itemId)}
                className="flex items-center gap-4 rounded-2xl p-3 transition-colors hover:bg-raised"
              >
                <ProjectTile repo={item.repo} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[1.0625rem] leading-snug font-medium wrap-anywhere">
                    {item.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[0.9375rem]">
                    <Icon name={icon} className={`size-4 ${color}`} />
                    <span className={`truncate font-medium ${color}`}>
                      {item.by ? `${word} by ${item.by}` : word}
                    </span>
                    <span className="shrink-0 text-muted">· {timeAgo(item.at, now)}</span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {news.length > MOST_NEWS && (
        <p className="mt-auto pt-6">
          <Link href={`${basePath}/contributions?tab=merged`} className={linkStyles}>
            See all merged PRs
          </Link>
        </p>
      )}
    </section>
  );
}
