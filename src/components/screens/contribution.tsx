"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import {
  bringBack,
  describeHidden,
  hideCard,
  snoozeChoices,
  type HideChoice,
} from "@/components/cards/hiding";
import { elapsed, timeAgo } from "@/components/cards/time";
import { ColorPicker } from "@/components/contributions/color-picker";
import { JourneyPath } from "@/components/contributions/journey-path";
import { MainButton } from "@/components/contributions/main-button";
import { stageText } from "@/components/contributions/paths";
import { ProjectTile } from "@/components/contributions/project-tile";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { Icon } from "@/components/ui/icon";
import { Page } from "@/components/ui/page";
import {
  buttonStyles,
  linkStyles,
  pageTitle,
  panelStyles,
  sectionTitle,
} from "@/components/ui/styles";
import { followUpMessage, shouldMoveOn } from "@/lib/rules/follow-up";
import { stageNames, type Contribution } from "@/lib/stages/stages";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { Card, Reason } from "@/lib/types";

/** One contribution: what to do next, and how far it has come. */
export function ContributionScreen({ id }: { id: string }) {
  const state = useContributions();
  const { basePath } = useWork();
  const router = useRouter();

  if (!state) {
    return (
      <Page title="Contribution">
        <WorkLoading />
      </Page>
    );
  }
  const wanted = decodeURIComponent(id).toLowerCase();
  const contribution = state.everything.find(({ card }) =>
    // An issue shares the page of the pull request that fixes it.
    [card.main, ...card.related].some((item) => item.id.toLowerCase() === wanted),
  );
  if (!contribution) {
    return (
      <Page title="We can't find this one" intro="It may be private, or not part of your work.">
        <Link href={`${basePath}/contributions`} className={buttonStyles.secondary}>
          See all contributions
        </Link>
      </Page>
    );
  }

  const { card, stage } = contribution;
  const { main, related } = card;
  return (
    <div className="mx-auto max-w-[90rem] px-5 pt-6 pb-20 sm:px-8 md:pt-10 xl:px-16">
      <button
        type="button"
        onClick={() =>
          window.history.length > 1 ? router.back() : router.push(`${basePath}/contributions`)
        }
        className={`mb-6 text-[1.0625rem]! font-medium ${buttonStyles.quiet}`}
      >
        <Icon name="back" className="size-5" />
        Back
      </button>
      <WorkNotices />
      <div className="grid items-start gap-x-[clamp(2rem,5vw,6rem)] gap-y-8 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0">
          <div className="flex items-center gap-3.5">
            <ProjectTile repo={main.repo} />
            <p className="min-w-0 wrap-anywhere text-muted">
              <span className="block text-[1.0625rem] font-semibold text-ink">
                {main.repo.name}
              </span>
              <a href={main.url} {...newTab} className={linkStyles}>
                {main.pr ? "Pull request" : "Issue"} #{main.number}
                <NewTab />
              </a>
              {related.map((item) => (
                <span key={item.id}>
                  {" with "}
                  <a href={item.url} {...newTab} className={linkStyles}>
                    {item.pr ? "pull request" : "issue"} #{item.number}
                    <NewTab />
                  </a>
                </span>
              ))}
            </p>
          </div>
          <h1 className={`mt-6 mb-9 wrap-anywhere ${pageTitle}`}>{main.title}</h1>
          <NextStep contribution={contribution} now={state.now} />
        </div>
        <div className="space-y-6">
          <section className={`p-7 ${panelStyles}`}>
            <h2 className={`mb-6 ${sectionTitle}`}>Progress</h2>
            <JourneyPath card={card} stage={stage} isRoomy />
          </section>
          <Checks card={card} />
          <section className={`p-7 ${panelStyles}`}>
            <h2 className={`mb-4 ${sectionTitle}`}>Color of {main.repo.name}</h2>
            <ColorPicker repo={main.repo} />
          </section>
        </div>
      </div>
    </div>
  );
}

const newTab = { target: "_blank", rel: "noopener noreferrer" };

function NewTab() {
  return <span className="sr-only"> (opens in a new tab)</span>;
}

function NextStep({ contribution, now }: { contribution: Contribution; now: string }) {
  const state = useContributions();
  const { card, stage, next, isReminderDue, putAway } = contribution;
  const [reason, ...others] = putAway ? [] : card.verdict.reasons;
  const answer = state?.answer?.id === contribution.id ? state.answer : null;
  const isMine = stage === "turn" || stage === "start";

  return (
    <section className={`p-6 sm:p-9 ${panelStyles}`}>
      {stage && (
        <p className={`text-[1.0625rem] font-semibold ${stageText[stage]}`}>
          {stageNames[stage]}
          {(card.verdict.isChecking || card.main.staleSince) && (
            <span className="font-normal text-muted">
              {card.main.staleSince
                ? ` · GitHub is slow, so this is from ${timeAgo(card.main.staleSince, now)}`
                : " · Checking GitHub for more"}
            </span>
          )}
        </p>
      )}
      <h2 className="mt-1.5 font-display text-[1.75rem] wrap-anywhere sm:text-[2rem]">
        {answer ? `Done. ${answer.text}` : stage === null ? "Nothing to do here" : next}
      </h2>
      <p role="status" className="sr-only">
        {answer && `Done. ${answer.text}`}
      </p>

      {isReminderDue ? <Reminder contribution={contribution} now={now} /> : null}
      {reason && !isReminderDue && <Task reason={reason} now={now} />}
      {!reason && stage === "waiting" && !putAway && (
        <p className="mt-4 text-lg text-muted">
          Nothing for you to do. We will show a reminder if it goes quiet.
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <MainButton contribution={contribution} isAlone className="px-7! max-sm:w-full" />
        {isReminderDue && (
          <a href={card.main.url} {...newTab} className={`min-h-13! ${buttonStyles.secondary}`}>
            Open on GitHub
            <Icon name="external" className="size-4.5" />
            <NewTab />
          </a>
        )}
      </div>

      {others.length > 0 && <AlsoHere reasons={others} />}
      {(isMine || putAway) && <PutAway contribution={contribution} />}
    </section>
  );
}

function Task({ reason, now }: { reason: Reason; now: string }) {
  return (
    <>
      {reason.quote ? (
        <figure className="mt-6 rounded-2xl bg-raised p-6">
          <figcaption className="text-muted">
            {reason.quote.by}, {timeAgo(reason.since, now)}
          </figcaption>
          <blockquote className="mt-2 text-xl leading-normal wrap-anywhere">
            {reason.quote.text}
          </blockquote>
        </figure>
      ) : (
        <p className="mt-4 text-lg text-muted">{reason.text.replace(/(^|\s)@(?=\w)/g, "$1")}</p>
      )}
      {reason.steps.length > 0 && (
        <ol className="mt-7 space-y-3 text-lg">
          {reason.steps.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span aria-hidden="true" className="font-semibold text-turn">
                {index + 1}
              </span>
              <span className="min-w-0 wrap-anywhere">{step}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Reminder({
  contribution: { id, card },
  now,
}: {
  contribution: Contribution;
  now: string;
}) {
  const { preferences } = usePreferences();
  const sent = preferences.followUpsSent[id] ?? 0;
  return (
    <>
      <p className="mt-4 text-lg text-muted">
        {shouldMoveOn(sent)
          ? `You already sent ${sent} reminders. Maintainers are often busy, and it is not about your work. It is fine to move on.`
          : `It has been quiet for ${elapsed(card.verdict.since, now)}. A short, polite message is fine:`}
      </p>
      <blockquote className="mt-5 rounded-2xl bg-raised p-6 text-lg wrap-anywhere">
        {followUpMessage(card)}
      </blockquote>
    </>
  );
}

/** Other steps on the same work, so one visit to GitHub can finish them all. */
function AlsoHere({ reasons }: { reasons: Reason[] }) {
  return (
    <div className="mt-9">
      <h3 className="text-lg font-semibold">Next steps after this</h3>
      <ul className="mt-2">
        {reasons.map((reason) => (
          <li
            key={`${reason.rule}:${reason.url}`}
            className="flex flex-wrap items-center justify-between gap-x-6 border-b border-line-strong py-2 last:border-0"
          >
            <span className="wrap-anywhere">{reason.action.replace(/(^|\s)@(?=\w)/g, "$1")}</span>
            <a href={reason.url} {...newTab} className={buttonStyles.quiet}>
              {reason.linkText}
              <Icon name="external" className="size-4" />
              <NewTab />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** For when the app is wrong, or now is not the time. It undoes with one press. */
function PutAway({ contribution: { card, putAway } }: { contribution: Contribution }) {
  const { preferences, update } = usePreferences();
  const [isSnoozing, setIsSnoozing] = useState(false);
  const put = (choice: HideChoice) => {
    setIsSnoozing(false);
    update((p) => hideCard(p, card, choice, new Date()));
  };

  if (putAway) {
    return (
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line-strong pt-5">
        <p className="text-muted">{describeHidden(preferences, card.id)}</p>
        <button
          type="button"
          onClick={() => update((p) => bringBack(p, card.id))}
          className={`${buttonStyles.quiet} text-ink! underline underline-offset-4`}
        >
          Move it back
        </button>
      </div>
    );
  }
  return (
    <div className="mt-8 border-t border-line-strong pt-4">
      <div className="flex flex-wrap gap-x-7">
        <button type="button" onClick={() => put("not-my-turn")} className={buttonStyles.quiet}>
          <Icon name="check" />
          No action needed from me
        </button>
        <button
          type="button"
          aria-expanded={isSnoozing}
          onClick={() => setIsSnoozing(!isSnoozing)}
          className={buttonStyles.quiet}
        >
          <Icon name="clock" />
          Remind me later
        </button>
      </div>
      {isSnoozing && (
        <div role="group" aria-label="Remind me" className="mt-2 flex flex-wrap gap-2">
          {snoozeChoices.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => put(value)}
              className={buttonStyles.secondary}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Checks({ card: { main } }: { card: Card }) {
  const checks = main.state === "open" ? (main.pr?.checks ?? []) : [];
  if (checks.length === 0) return null;
  const failing = checks.filter((check) => check.state === "failing");
  const pending = checks.filter((check) => check.state === "pending");
  const passing = checks.filter((check) => check.state === "passing");
  return (
    <section className={`p-7 ${panelStyles}`}>
      <h2 className={sectionTitle}>Checks</h2>
      <p className="mt-3 text-muted">
        {passing.length} passed
        {pending.length > 0 && `, ${pending.length} running`}
        {failing.length > 0 && `, ${failing.length} failed`}
      </p>
      <ul className="mt-3 space-y-2">
        {failing.slice(0, 6).map((check, index) => (
          <li key={`${check.name}-${index}`} className="flex gap-3">
            <Icon name="close" className="mt-1 size-4.5 text-turn" />
            <span className="min-w-0 wrap-anywhere">
              {check.url ? (
                <a href={check.url} {...newTab} className={linkStyles}>
                  {check.name}
                  <NewTab />
                </a>
              ) : (
                check.name
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
