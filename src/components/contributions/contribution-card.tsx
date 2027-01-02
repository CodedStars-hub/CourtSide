"use client";

import Link from "next/link";
import { useContributions } from "@/components/app/contributions-provider";
import { useProjectColor } from "@/components/app/project-colors";
import { useWork } from "@/components/app/work-provider";
import { elapsed, timeAgo } from "@/components/cards/time";
import { Icon } from "@/components/ui/icon";
import { finishedAt, stageNames, type Contribution } from "@/lib/stages/stages";
import { JourneyPath } from "./journey-path";
import { MainButton } from "./main-button";
import { contributionPath, stageText } from "./paths";
import { ProjectTile } from "./project-tile";

/**
 * One contribution as a tall card, like a boarding pass. The order never changes: project,
 * title, path, next step, button. Finished work is short, because there can be hundreds.
 */
export function ContributionCard({ contribution }: { contribution: Contribution }) {
  const state = useContributions();
  const { basePath } = useWork();
  const colorOf = useProjectColor();
  const { id, card, stage, next, isReminderDue } = contribution;
  const { main, verdict } = card;
  const isShort = stage === "done" || stage === null;
  const answer = state?.answer?.id === id ? state.answer : null;

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-surface">
      <div
        className={`p-6 text-on-project ${isShort ? "flex-1" : "min-h-46 pb-7"}`}
        style={{ background: colorOf(main.repo.fullName) }}
      >
        <div className="flex items-center gap-3.5">
          <ProjectTile repo={main.repo} isOnColor />
          <div className="min-w-0 leading-snug">
            <p className="truncate text-[1.0625rem] font-semibold">{main.repo.name}</p>
            <p className="text-[0.9375rem]">
              {timeText(contribution, state?.now ?? main.updatedAt)}
              {isNew(contribution, state?.previousVisitAt) && (
                <span className="ml-2 rounded-md bg-on-project px-1.5 py-0.5 text-[0.8125rem] font-semibold text-white">
                  New
                </span>
              )}
            </p>
          </div>
        </div>
        <h3 className="mt-5 font-display text-[1.375rem] tracking-[-0.02em]">
          <Link
            href={basePath + contributionPath(id)}
            className="line-clamp-3 wrap-anywhere underline-offset-4 hover:underline focus-visible:outline-on-project"
          >
            {main.title}
          </Link>
        </h3>
      </div>

      {!isShort && (
        <div className="relative flex flex-1 flex-col p-6 pt-6.5">
          <Notch className="-left-3" />
          <Notch className="-right-3" />
          <JourneyPath card={card} stage={stage} />
          <div className="mt-auto pt-9">
            <p className={`text-[0.9375rem] font-semibold ${stageText[stage]}`}>
              {stageNames[stage]}
              {(verdict.isChecking || main.staleSince) && (
                <span className="font-normal text-muted">
                  {main.staleSince
                    ? ` · From ${timeAgo(main.staleSince, state!.now)}`
                    : " · Checking…"}
                </span>
              )}
            </p>
            <p className="mt-1 mb-4 line-clamp-2 text-[1.1875rem] leading-snug font-semibold tracking-[-0.01em] wrap-anywhere">
              {isReminderDue ? `Reminder due after ${elapsed(verdict.since, state!.now)}` : next}
            </p>
            <MainButton contribution={contribution} className="w-full" />
          </div>
        </div>
      )}

      {answer && (
        <div
          role="status"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-surface p-8 text-center"
        >
          <span className="grid size-16 place-items-center rounded-full bg-done text-page">
            <Icon name="check" className="size-8 stroke-[2.6]" />
          </span>
          <p className="font-display text-2xl">Done. {answer.text}.</p>
        </div>
      )}
    </article>
  );
}

/** The bite out of each side, where a boarding pass tears. */
function Notch({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute -top-3 z-1 size-6 rounded-full bg-page ${className}`}
    />
  );
}

function timeText({ card, stage, putAway }: Contribution, now: string): string {
  const { main, verdict } = card;
  if (stage === "done") {
    return `${main.state === "merged" ? "Merged" : "Closed"} ${timeAgo(finishedAt(card), now)}`;
  }
  if (stage === null) return "You commented";
  if (putAway) return `Updated ${timeAgo(main.updatedAt, now)}`;
  if (stage === "start") return `${main.pr ? "Started" : "Yours for"} ${startText(card.main, now)}`;
  return `Waiting ${elapsed(verdict.since, now)}`;
}

function startText(main: Contribution["card"]["main"], now: string): string {
  if (main.pr) return timeAgo(main.createdAt, now);
  return elapsed(main.issue?.assignedToMeAt ?? main.createdAt, now);
}

function isNew({ stage, card }: Contribution, previousVisitAt?: string | null): boolean {
  if (!previousVisitAt || stage !== "turn") return false;
  return Date.parse(card.verdict.since) > Date.parse(previousVisitAt);
}
