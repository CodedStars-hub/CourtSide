"use client";

import Link from "next/link";
import { useContributions } from "@/components/app/contributions-provider";
import { useWork } from "@/components/app/work-provider";
import { timeAgo } from "@/components/cards/time";
import { CardGrid } from "@/components/contributions/card-grid";
import { contributionPath, stageText } from "@/components/contributions/paths";
import { WorkLoading, WorkNotices } from "@/components/contributions/work-status";
import { RecentMonths } from "@/components/impact/recent-months";
import { ProgramGlance } from "@/components/programs/program-glance";
import { Page } from "@/components/ui/page";
import { buttonStyles, linkStyles, panelStyles, sectionTitle } from "@/components/ui/styles";
import { countStages, inStage, STAGES, stageNames, type Contribution } from "@/lib/stages/stages";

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

  const { contributions, data, now, news } = state;
  if (data.items.length === 0) return <FirstTime login={data.me.login} />;

  const turn = inStage(contributions, "turn");
  const waiting = inStage(contributions, "waiting");
  const cards = [...turn, ...inStage(contributions, "start")].slice(0, MOST_CARDS);

  return (
    <Page title={headline(turn.length)} intro={intro(turn[0], waiting.length)}>
      <WorkNotices />
      {countOpen(contributions) === 0 && <WhoseWork login={data.me.login} />}
      <CardGrid contributions={cards.length > 0 ? cards : waiting.slice(0, MOST_CARDS)} isOneRow />
      {turn.length >= MOST_CARDS && (
        <Link
          href={`${basePath}/contributions?stage=turn`}
          className={`mt-7 ${buttonStyles.secondary}`}
        >
          See all {turn.length}
        </Link>
      )}

      <div className="mt-16 grid gap-x-14 gap-y-12 border-t border-line pt-11 sm:grid-cols-2 2xl:grid-cols-4">
        <section>
          <h2 className={sectionTitle}>All your work</h2>
          <StageCounts contributions={contributions} />
        </section>
        <section>
          <h2 className={sectionTitle}>What changed</h2>
          {news.length === 0 && <p className="mt-5 text-muted">Nothing new since last time.</p>}
          <ul className="mt-5 space-y-4">
            {news.slice(0, 4).map((item) => (
              <li key={item.id}>
                <Link
                  href={basePath + contributionPath(item.itemId)}
                  className="wrap-anywhere underline-offset-4 hover:underline"
                >
                  {item.text.replace(/^@/, "")}
                </Link>
                <span className="block text-[0.9375rem] text-muted">{timeAgo(item.at, now)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className={sectionTitle}>Merged each month</h2>
          <RecentMonths items={data.items} now={now} />
        </section>
        <ProgramGlance items={data.items} now={now} />
      </div>
    </Page>
  );
}

function StageCounts({ contributions }: { contributions: Contribution[] }) {
  const { basePath } = useWork();
  const counts = countStages(contributions);
  return (
    <ul className="mt-4">
      {STAGES.map((stage) => (
        <li key={stage}>
          <Link
            href={`${basePath}/contributions?stage=${stage}`}
            className="flex items-baseline gap-4 py-2 text-lg underline-offset-4 hover:underline"
          >
            <span className={`min-w-16 font-display text-[2rem] tabular-nums ${stageText[stage]}`}>
              {counts[stage]}
            </span>
            {stageNames[stage]}
          </Link>
        </li>
      ))}
    </ul>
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
  if (count === 0) return "All clear";
  return `${NUMBERS[count] ?? count} ${count === 1 ? "contribution needs" : "contributions need"} you`;
}

function intro(first: Contribution | undefined, waitingCount: number): string {
  if (first) {
    const person = first.card.verdict.reasons[0]?.quote?.by;
    const start = `Start with ${first.card.main.repo.name}.`;
    return person ? `${start} ${person} is waiting for you.` : start;
  }
  if (waitingCount === 0) return "Nothing needs you right now.";
  return `Nothing needs you. ${waitingCount} ${waitingCount === 1 ? "is" : "are"} with other people.`;
}
