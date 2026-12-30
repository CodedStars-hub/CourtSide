"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePreviousVisit } from "@/components/cards/use-visit";
import { buildCards } from "@/lib/rules";
import { getNews, type NewsItem } from "@/lib/rules/news";
import { getContributions, type Contribution } from "@/lib/stages/stages";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { Program, WorkData } from "@/lib/types";
import { getProgram } from "@/programs";
import { useWork } from "./work-provider";

/** How long a card says "Done" before it moves on. */
const ANSWER_MS = 3_200;

interface Answer {
  id: string;
  /** Such as "Now waiting for maya". */
  text: string;
}

interface ContributionsState {
  /** Everything, sorted into stages. Every screen and count uses this one list. */
  contributions: Contribution[];
  data: WorkData;
  programs: Program[];
  news: NewsItem[];
  /** When the visit before this one began. null on a first visit. */
  previousVisitAt: string | null;
  now: string;
  /** The card that was just finished, for a few seconds. */
  answer: Answer | null;
  /** Call when the user leaves for GitHub, so the card can answer when they are back. */
  watch: (contribution: Contribution) => void;
}

/** A contribution as it was, and where it stood in the list. */
interface Placed {
  before: Contribution;
  position: number;
}

const ContributionsContext = createContext<ContributionsState | null>(null);

/** null until both the work and the saved choices are in. */
export function useContributions(): ContributionsState | null {
  return useContext(ContributionsContext);
}

export function ContributionsProvider({ children }: { children: React.ReactNode }) {
  const { data } = useWork();
  const { ready } = usePreferences();
  // Wait for the saved choices too, or cards the user put away would flash up and vanish.
  if (!data || !ready) return <ContributionsContext value={null}>{children}</ContributionsContext>;
  return <Ready data={data}>{children}</Ready>;
}

function Ready({ data, children }: { data: WorkData; children: React.ReactNode }) {
  const { isDemo } = useWork();
  const { preferences, update } = usePreferences();
  const previousVisitAt = usePreviousVisit(data.me.login, isDemo);
  /** As it was when the user left for GitHub. */
  const [watched, setWatched] = useState<Placed | null>(null);
  const [finished, setFinished] = useState<(Placed & { answer: Answer }) | null>(null);

  const sorted = useMemo(() => {
    // Using the sync time as "now" keeps the page and the rules in step.
    const now = data.fetchedAt;
    const programs = preferences.joinedPrograms.flatMap((id) => getProgram(id) ?? []);
    const cards = buildCards(data.items, {
      me: data.me.login,
      now,
      followUpDays: { ...data.followUpDays, ...preferences.followUpDays },
      programs,
      programOverrides: preferences.programOverrides,
    });
    return { now, programs, contributions: getContributions(cards, preferences, now) };
  }, [data, preferences]);

  // React's way to react to new data without an effect: compare while rendering.
  if (watched) {
    const after = sorted.contributions.find(({ id }) => id === watched.before.id);
    if (after && (after.stage !== watched.before.stage || after.next !== watched.before.next)) {
      setWatched(null);
      setFinished({ ...watched, answer: { id: after.id, text: describeChange(after) } });
    }
  }

  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => setFinished(null), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [finished]);

  function watch(contribution: Contribution) {
    const position = sorted.contributions.findIndex(({ id }) => id === contribution.id);
    if (!isDemo) return setWatched({ before: contribution, position });
    // The demo has no GitHub to visit, so it plays the way back at once.
    const { main } = contribution.card;
    const person = contribution.card.verdict.reasons[0]?.quote?.by ?? "a maintainer";
    setFinished({
      before: contribution,
      position,
      answer: { id: contribution.id, text: `Now waiting for ${person}` },
    });
    update((p) => ({ ...p, notMyTurn: { ...p.notMyTurn, [main.id]: data.fetchedAt } }));
  }

  // The finished card keeps its place until it has given its answer.
  const contributions = finished
    ? sorted.contributions
        .filter(({ id }) => id !== finished.before.id)
        .toSpliced(finished.position, 0, finished.before)
    : sorted.contributions;

  return (
    <ContributionsContext
      value={{
        contributions,
        data,
        programs: sorted.programs,
        news: getNews(data.items, previousVisitAt, sorted.now),
        previousVisitAt,
        now: sorted.now,
        answer: finished?.answer ?? null,
        watch,
      }}
    >
      {children}
    </ContributionsContext>
  );
}

function describeChange({ stage, next, card }: Contribution): string {
  if (stage === "done") return card.main.state === "merged" ? "It was merged" : "It is closed";
  const person = card.verdict.nextActor?.replace(/^@/, "");
  if (stage === "waiting" && person) return `Now waiting for ${person}`;
  return `Next: ${next}`;
}
