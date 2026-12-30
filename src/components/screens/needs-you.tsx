"use client";

import { useRef, useState } from "react";
import { useCards } from "@/components/app/use-cards";
import { useWork } from "@/components/app/work-provider";
import { FailureNotice, FailurePage, Notice } from "@/components/cards/failure";
import { HiddenRow } from "@/components/cards/hidden-row";
import { bringBack, describeHidden, hideCard, type HideChoice } from "@/components/cards/hiding";
import { NewsRow } from "@/components/cards/news-row";
import { PageHeader } from "@/components/cards/page-header";
import { ClosedSection, Section } from "@/components/cards/section";
import { focusRow, ShowMoreList } from "@/components/cards/show-more-list";
import { Tour } from "@/components/cards/tour";
import { usePreviousVisit } from "@/components/cards/use-visit";
import { WaitingCard } from "@/components/cards/waiting-card";
import { WorkCard } from "@/components/cards/work-card";
import { FilterBar, useFilters } from "@/components/filters";
import { Icon } from "@/components/ui/icon";
import { Message } from "@/components/ui/message";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
import { applyFilters, countHiddenDoNow, emptyFilters, getChips, isFiltering } from "@/lib/filters";
import { getNews } from "@/lib/rules/news";
import { usePreferences } from "@/lib/storage/use-preferences";
import type { Card, WorkData } from "@/lib/types";
import { isInProgram } from "@/programs/scoring";

export function NeedsYouScreen() {
  const { data, failure, refresh } = useWork();
  const { ready } = usePreferences();

  // Wait for the saved choices too, or snoozed cards would flash up and vanish.
  if (data && ready) return <NeedsYou data={data} />;

  return (
    <>
      <h1 className="mb-6 font-wide max-sm:-mt-3 text-2xl sm:text-3xl">Needs you</h1>
      {failure && !data ? (
        <FailurePage failure={failure} onRetry={refresh} />
      ) : (
        <p role="status" className="py-10 text-center text-muted">
          {data
            ? "Loading your saved choices…"
            : "Reading your pull requests and issues from GitHub. This can take a few seconds…"}
        </p>
      )}
    </>
  );
}

/** Thin rows in one panel, for lists that ask for nothing. */
const plainRows = `divide-y divide-line ${panelStyles}`;

function NeedsYou({ data }: { data: WorkData }) {
  const { failure, refresh, isDemo } = useWork();
  const { preferences, error, update } = usePreferences();
  const { cards, groups, filterContext, programs, now } = useCards(data);
  const { filters, setFilters } = useFilters();
  const previousVisitAt = usePreviousVisit(data.me.login, isDemo);
  /** The card that was just hidden, so it can be undone. */
  const [justHidden, setJustHidden] = useState<{ card: Card; text: string } | null>(null);
  const tour = useRef<HTMLDivElement>(null);

  // ---- What to show ----
  const isFiltered = isFiltering(filters);
  const filter = (list: Card[]) => applyFilters(list, filters, filterContext);
  const doNow = filter(groups.doNow);
  const doSoon = filter(groups.doSoon);
  const waiting = filter(groups.waiting);
  const hidden = filter(groups.hidden.map(({ card }) => card));

  const allNews = getNews(data.items, previousVisitAt, now);
  const matchingIds = new Set(
    filter(cards).flatMap((card) => [card.main, ...card.related].map((item) => item.id)),
  );
  const news = isFiltered ? allNews.filter(({ itemId }) => matchingIds.has(itemId)) : allNews;

  const needsYouCount = groups.doNow.length + groups.doSoon.length;
  const hiddenDoNow = countHiddenDoNow(groups.doNow, doNow);
  const hasActions = doNow.length + doSoon.length > 0;
  const openWaiting = isFiltered && !hasActions && waiting.length > 0;
  const openHidden = isFiltered && !hasActions && waiting.length === 0;
  const hasMatches = hasActions || waiting.length + hidden.length + news.length > 0;

  // ---- What the user can do ----
  function hide(card: Card, choice: HideChoice) {
    const next = hideCard(preferences, card, choice, new Date());
    update((p) => hideCard(p, card, choice, new Date()));
    setJustHidden({ card, text: describeHidden(next, card.id) });
  }

  function show(cardId: string) {
    update((p) => bringBack(p, cardId));
    setJustHidden(null);
    focusRow(cardId);
  }

  function clearFilters() {
    setFilters({ ...emptyFilters, sort: filters.sort });
    focusTitle();
  }

  function finishTour() {
    // Do not take focus away from someone who is already doing something else.
    if (tour.current?.contains(document.activeElement)) focusTitle();
    update((p) => ({ ...p, tourDone: true }));
  }

  const programsOf = (card: Card) =>
    programs.filter((program) =>
      [card.main, ...card.related].some((item) =>
        isInProgram(program, item, preferences.programOverrides),
      ),
    );
  const actionCard = (card: Card) => (
    <WorkCard card={card} programs={programsOf(card)} now={now} onHide={hide} />
  );

  return (
    <div className="space-y-3 sm:space-y-6">
      <PageHeader
        fetchedAt={data.fetchedAt}
        counts={{
          yours: needsYouCount,
          waiting: groups.waiting.length,
          merged: allNews.filter(({ kind }) => kind === "merged").length,
          hasVisited: previousVisitAt !== null,
        }}
        tour={
          !preferences.tourDone &&
          needsYouCount > 0 && (
            <div ref={tour}>
              <Tour onDone={finishTour} />
            </div>
          )
        }
      />

      {failure && <FailureNotice failure={failure} onRetry={refresh} />}
      {data.warnings.length > 0 && (
        <Notice>
          {data.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </Notice>
      )}
      {error && <Notice>{error}</Notice>}

      {/* Floats over the page, but comes before the lists, so Tab goes on to the first card. */}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-20 flex flex-col items-end gap-3 *:pointer-events-auto sm:bottom-4 sm:left-auto sm:w-96">
        <div role="status" className="w-full">
          {justHidden && (
            <div
              key={justHidden.card.id}
              onBlur={(event) => {
                // Close once the user moves on, but not when they only switch windows.
                const isInside = event.currentTarget.contains(event.relatedTarget);
                if (!isInside && document.hasFocus()) setJustHidden(null);
              }}
              className="flex items-center gap-2 rounded-xl bg-ink py-1 pr-1 pl-4 text-sm text-page shadow-lg"
            >
              <p className="mr-auto py-2">{justHidden.text}</p>
              <button
                type="button"
                autoFocus
                onClick={() => show(justHidden.card.id)}
                className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-4"
              >
                Undo
              </button>
              <button
                type="button"
                aria-label="Close this message"
                onClick={() => {
                  setJustHidden(null);
                  focusTitle();
                }}
                className="grid size-11 shrink-0 place-items-center rounded-lg"
              >
                <Icon name="close" />
              </button>
            </div>
          )}
        </div>
      </div>

      {data.items.length === 0 ? (
        <Message title="No open source work yet">
          When you open a pull request, or get assigned an issue in a public repo, it shows up here
          by itself. There is nothing to set up.
        </Message>
      ) : (
        <>
          <FilterBar
            cards={[
              ...groups.doNow,
              ...groups.doSoon,
              ...groups.waiting,
              ...groups.hidden.map(({ card }) => card),
            ]}
            filters={filters}
            onChange={setFilters}
            context={filterContext}
            variant="needs-you"
          />

          {hiddenDoNow > 0 && (
            <Notice>
              {hiddenDoNow === 1
                ? "1 Do now item is hidden."
                : `${hiddenDoNow} Do now items are hidden.`}{" "}
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 sm:min-h-0"
              >
                {hiddenDoNow === 1 ? "Show it" : "Show them"}
              </button>
            </Notice>
          )}

          {isFiltered && !hasMatches && (
            <Message
              title="Nothing matches"
              action={
                <button type="button" onClick={clearFilters} className={buttonStyles.secondary}>
                  Clear filters
                </button>
              }
            >
              <p className="wrap-anywhere">
                Active filters:{" "}
                {getChips(filters, programs)
                  .map((chip) => chip.label)
                  .join(", ")}
              </p>
            </Message>
          )}

          {!isFiltered && needsYouCount === 0 && (
            <Message title="All clear">
              {data.warnings.length > 0
                ? "Nothing needs you in the part we could read."
                : groups.waiting.length > 0
                  ? "Nothing needs you right now. The rest is with other people."
                  : "Nothing needs you right now."}
            </Message>
          )}

          {doNow.length > 0 && (
            <Section
              title="Do now"
              count={doNow.length}
              hint="Someone is waiting for you, or you could lose the work."
              isYours
            >
              <ShowMoreList rows={doNow} renderRow={actionCard} />
            </Section>
          )}
          {doSoon.length > 0 && (
            <Section
              title="Do soon"
              count={doSoon.length}
              hint="Useful, but nobody is blocked."
              isYours
            >
              <ShowMoreList rows={doSoon} renderRow={actionCard} />
            </Section>
          )}
          {waiting.length > 0 && (
            <ClosedSection
              key={`waiting-${openWaiting}`}
              title="Waiting on them"
              count={waiting.length}
              startOpen={openWaiting}
            >
              <ShowMoreList
                rows={waiting}
                renderRow={(card) => (
                  <WaitingCard card={card} programs={programsOf(card)} now={now} />
                )}
              />
            </ClosedSection>
          )}
          {news.length > 0 && (
            <Section
              title="News"
              hint={
                previousVisitAt
                  ? "Since your last visit. Nothing to do."
                  : "This week. Nothing to do."
              }
            >
              <ShowMoreList
                rows={news}
                renderRow={(row) => <NewsRow news={row} now={now} />}
                className={plainRows}
              />
            </Section>
          )}
          {hidden.length > 0 && (
            <ClosedSection
              key={`hidden-${openHidden}`}
              title="Hidden by you"
              count={hidden.length}
              startOpen={openHidden}
            >
              <ShowMoreList
                rows={hidden}
                renderRow={(card) => (
                  <HiddenRow
                    card={card}
                    text={describeHidden(preferences, card.id)}
                    onBringBack={() => show(card.id)}
                  />
                )}
                className={plainRows}
              />
            </ClosedSection>
          )}
        </>
      )}
    </div>
  );
}

function focusTitle() {
  document.querySelector("h1")?.focus({ preventScroll: true });
}
