"use client";

import Link from "next/link";
import { useContributions } from "@/components/app/contributions-provider";
import { HiddenActions, ScopeSwitch } from "@/components/app/scope-switch";
import { useWork } from "@/components/app/work-provider";
import { CardGrid } from "@/components/contributions/card-grid";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { MergedLately } from "@/components/home/merged-lately";
import { WorkBand } from "@/components/home/work-band";
import { WhatChanged } from "@/components/home/what-changed";
import { ProgramGlance } from "@/components/programs/program-glance";
import { Page } from "@/components/ui/page";
import { buttonStyles, linkStyles, panelStyles } from "@/components/ui/styles";
import { countStages, inStage, type Contribution } from "@/lib/stages/stages";

const MOST_CARDS = 4;

/** What needs me now, what changed, and how it is going. */
export function HomeScreen() {
  const state = useContributions();
  const { basePath } = useWork();
  if (!state) {
    return (
      <Page title="Home">
        <WorkLoading />
      </Page>
    );
  }

  const { contributions, everything, data, now, news } = state;
  if (data.items.length === 0) return <FirstTime login={data.me.login} />;

  const turn = inStage(contributions, "turn");
  const waiting = inStage(contributions, "waiting");
  const cards = [...turn, ...inStage(contributions, "start")].slice(0, MOST_CARDS);

  return (
    <Page
      title={headline(turn.length)}
      intro={intro(turn[0], waiting.length)}
      aside={<ScopeSwitch />}
    >
      <WorkNotices />
      {countOpen(everything) === 0 && <WhoseWork login={data.me.login} />}
      <CardGrid contributions={cards.length > 0 ? cards : waiting.slice(0, MOST_CARDS)} isOneRow />
      {turn.length >= MOST_CARDS && (
        <Link
          href={`${basePath}/contributions?tab=all&step=turn&order=action`}
          className={`mt-7 ${buttonStyles.secondary}`}
        >
          See all {turn.length}
        </Link>
      )}
      <HiddenActions />

      <div className="mt-16 space-y-5.5">
        <WorkBand contributions={contributions} />
        <div className="grid grid-cols-1 gap-5.5 xl:grid-cols-2">
          <MergedLately />
          <WhatChanged news={news} now={now} />
        </div>
        <ProgramGlance items={data.items} now={now} />
      </div>
    </Page>
  );
}

function countOpen(contributions: Contribution[]): number {
  const { turn, start, waiting } = countStages(contributions);
  return turn + start + waiting;
}

/** With nothing open, the likely reason is the wrong GitHub account, so say which one this is. */
function WhoseWork({ login }: { login: string }) {
  const { isDemo } = useWork();
  if (isDemo) return null;
  return (
    <div className={`mb-9 flex flex-wrap items-center justify-between gap-4 p-6 ${panelStyles}`}>
      <p className="min-w-0 text-lg wrap-anywhere">
        This is the work of <b className="font-semibold">{login}</b>. Is your work on another
        account?
      </p>
      <a href="/api/auth/login" className={buttonStyles.primary}>
        Switch account
      </a>
    </div>
  );
}

/** Someone new. Never an empty page: say how it begins, and show what it will look like. */
function FirstTime({ login }: { login: string }) {
  return (
    <Page
      title="Your first contribution starts here"
      intro="As soon as you open a pull request or get assigned an issue on GitHub, it shows up here by itself."
    >
      <WhoseWork login={login} />
      <ol className="max-w-xl space-y-5 text-lg">
        {[
          "Find a project you use, and look for an issue marked “good first issue”.",
          "Comment that you would like to work on it, and wait to be assigned.",
          "Open a pull request. From there, we tell you every next step.",
        ].map((step, index) => (
          <li key={step} className="flex gap-4">
            <b className="font-semibold text-turn">{index + 1}</b>
            {step}
          </li>
        ))}
      </ol>
      <p className="mt-9">
        <Link href="/demo/home" className={linkStyles}>
          See how it looks with some work in it
        </Link>
      </p>
    </Page>
  );
}

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function headline(count: number): string {
  if (count === 0) return "Nothing needs your action";
  return `${NUMBERS[count] ?? count} ${count === 1 ? "contribution needs" : "contributions need"} your action`;
}

function intro(first: Contribution | undefined, waitingCount: number): string {
  if (first) {
    const person = first.card.verdict.reasons[0]?.quote?.by;
    const start = `Start with ${first.card.main.repo.name}.`;
    return person ? `${start} ${person} is waiting for you.` : start;
  }
  if (waitingCount === 0) return "You are up to date.";
  return `${waitingCount} ${waitingCount === 1 ? "is" : "are"} waiting for other people.`;
}
