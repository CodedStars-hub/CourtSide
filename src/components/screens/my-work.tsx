"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useCards } from "@/components/app/use-cards";
import { useWork } from "@/components/app/work-provider";
import { clockTime, timeAgo } from "@/components/cards/time";
import { FilterBar, useFilters } from "@/components/filters";
import { Icon, type IconName } from "@/components/ui/icon";
import { LabelBadge } from "@/components/ui/label-badge";
import { Message } from "@/components/ui/message";
import { buttonStyles, panelStyles } from "@/components/ui/styles";
import { applyFilters, emptyFilters, getChips, roleNames } from "@/lib/filters";
import type { Card, FilterState, WorkData, WorkResponse } from "@/lib/types";

const PAGE_SIZE = 25;

type Failure = Extract<WorkResponse, { ok: false }>;

export function MyWorkScreen() {
  const { data, failure, isLoading, refresh, isDemo } = useWork();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="font-wide text-2xl">My work</h1>
        {data && !isDemo && (
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            className={buttonStyles.quiet}
          >
            <Icon name="refresh" />
            {isLoading ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </div>
      {data && failure && <OldDataNotice failure={failure} />}
      {data ? (
        <WorkList data={data} />
      ) : failure && !isLoading ? (
        <LoadFailed failure={failure} onRetry={refresh} />
      ) : (
        <Loading />
      )}
    </div>
  );
}

function WorkList({ data }: { data: WorkData }) {
  const { cards, filterContext, now } = useCards(data);
  const { filters, setFilters } = useFilters();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const list = useRef<HTMLUListElement>(null);

  if (cards.length === 0) {
    return (
      <>
        <Warnings warnings={data.warnings} />
        <Message title="No pull requests or issues yet">
          Open a pull request, or get assigned to an issue on GitHub, and it will show up here.
        </Message>
      </>
    );
  }

  const matching = applyFilters(cards, filters, filterContext);
  // "Recently updated" is the one order where open and finished work belong together.
  const sorted = filters.sort === "updated" ? matching : openFirst(matching);
  const visible = sorted.slice(0, limit);

  function showMore() {
    // Draw the new rows now, so the first of them can take the keyboard focus.
    flushSync(() => setLimit(limit + PAGE_SIZE));
    list.current?.children[limit]?.querySelector("a")?.focus();
  }

  return (
    <>
      <Warnings warnings={data.warnings} />
      <FilterBar
        cards={cards}
        filters={filters}
        onChange={setFilters}
        context={filterContext}
        variant="my-work"
      />
      {sorted.length === 0 ? (
        <NoMatches
          filters={filters}
          filterNames={getChips(filters, filterContext.programs).map((chip) => chip.label)}
          onChange={setFilters}
        />
      ) : (
        <ul
          ref={list}
          aria-label="Pull requests and issues"
          className={`divide-y divide-line ${panelStyles}`}
        >
          {visible.map((card) => (
            <WorkRow key={card.id} card={card} now={now} />
          ))}
        </ul>
      )}
      {sorted.length > limit && (
        <button
          type="button"
          onClick={showMore}
          className={`${buttonStyles.secondary} self-center`}
        >
          Show more ({sorted.length - limit} left)
        </button>
      )}
    </>
  );
}

function openFirst(cards: Card[]): Card[] {
  const isFinished = (card: Card) => card.verdict.state === "finished";
  return [...cards.filter((card) => !isFinished(card)), ...cards.filter(isFinished)];
}

function WorkRow({ card, now }: { card: Card; now: string }) {
  const { main, related, verdict } = card;
  const { state, label, nextActor, isChecking } = verdict;
  const next = state === "your-turn" ? "you" : nextActor;
  const roles = main.myRoles.map((role) => roleNames[role]).join(", ");

  return (
    <li className="grid gap-x-4 gap-y-1.5 px-4 py-3 sm:grid-cols-[7.5rem_1fr]">
      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-start">
        <TurnState card={card} />
        {label && <LabelBadge label={label} />}
      </div>
      <div className="min-w-0">
        <a
          href={main.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block py-0.5 font-semibold wrap-anywhere underline-offset-4 hover:underline"
        >
          {main.title}
          <span className="sr-only"> (opens GitHub in a new tab)</span>
        </a>
        <p className="text-sm wrap-anywhere text-muted">
          {main.repo.fullName} #{main.number} · {main.pr ? "Pull request" : "Issue"}
          {roles && ` · ${roles}`}
        </p>
        {related.map((item) => (
          <p key={item.id} className="text-sm wrap-anywhere text-muted">
            With {item.pr ? "pull request" : "issue"}{" "}
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-ink"
            >
              #{item.number} {item.title}
              <span className="sr-only"> (opens GitHub in a new tab)</span>
            </a>
          </p>
        ))}
        <p className="text-sm text-muted">
          {isChecking && "Checking… · "}
          {next && (
            <>
              Next: <span className="font-medium text-ink">{next}</span> ·{" "}
            </>
          )}
          Updated {timeAgo(main.updatedAt, now)}
        </p>
      </div>
    </li>
  );
}

function TurnState({ card }: { card: Card }) {
  const { icon, words, className } = describeState(card);
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${className}`}>
      <Icon name={icon} />
      {words}
    </span>
  );
}

function describeState({ main, verdict }: Card): {
  icon: IconName;
  words: string;
  className: string;
} {
  if (verdict.state === "your-turn") {
    return { icon: "court", words: "Your turn", className: "text-court" };
  }
  // Nobody has to act, such as an issue you were just assigned.
  if (verdict.state === "their-turn" && verdict.nextActor === null) {
    return { icon: "check", words: "Nothing urgent", className: "text-muted" };
  }
  if (verdict.state === "their-turn") {
    return { icon: "clock", words: "Their turn", className: "text-muted" };
  }
  return main.state === "merged"
    ? { icon: "merge", words: "Merged", className: "text-look" }
    : { icon: "check", words: "Closed", className: "text-muted" };
}

function NoMatches({
  filters,
  filterNames,
  onChange,
}: {
  filters: FilterState;
  filterNames: string[];
  onChange: (next: FilterState) => void;
}) {
  return (
    <Message
      title="Nothing matches these filters"
      action={
        <button
          type="button"
          onClick={() => onChange({ ...emptyFilters, sort: filters.sort })}
          className={buttonStyles.primary}
        >
          Clear filters
        </button>
      }
    >
      <p className="wrap-anywhere">You are filtering by {filterNames.join(", ")}.</p>
    </Message>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  return (
    <Notice>
      {warnings.map((warning) => (
        <p key={warning}>{warning}</p>
      ))}
    </Notice>
  );
}

function OldDataNotice({ failure }: { failure: Failure }) {
  return (
    <Notice>
      <p>
        {describeFailure(failure)} Showing what we had before.
        {failure.error === "signed-out" && (
          <>
            {" "}
            <a href="/api/auth/login" className="font-semibold underline">
              Sign in again
            </a>
          </>
        )}
      </p>
    </Notice>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex gap-2 rounded-lg bg-follow-soft px-4 py-3 text-sm text-follow"
    >
      <Icon name="warning" className="mt-0.5 size-4" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function LoadFailed({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const isSignedOut = failure.error === "signed-out";
  return (
    <Message
      isAlert
      title={isSignedOut ? "Please sign in again" : "We couldn't load your work"}
      action={
        isSignedOut ? (
          <a href="/api/auth/login" className={buttonStyles.primary}>
            Sign in with GitHub
          </a>
        ) : (
          <button type="button" onClick={onRetry} className={buttonStyles.primary}>
            Try again
          </button>
        )
      }
    >
      {describeFailure(failure)}
    </Message>
  );
}

function describeFailure({ error, retryAt }: Failure): string {
  if (error === "signed-out") return "Your sign-in has ended.";
  if (error === "rate-limited") {
    const when = retryAt ? `after ${clockTime(retryAt)}` : "in a few minutes";
    return `GitHub is asking us to slow down. Try again ${when}.`;
  }
  return "We can't reach GitHub right now.";
}

function Loading() {
  return (
    <div>
      <p role="status" className="text-muted">
        Getting your pull requests and issues from GitHub…
      </p>
      <div aria-hidden="true" className={`mt-4 divide-y divide-line ${panelStyles}`}>
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="flex animate-pulse flex-col gap-2 px-4 py-4">
            <div className="h-4 w-3/4 rounded bg-sunken" />
            <div className="h-4 w-1/2 rounded bg-sunken" />
          </div>
        ))}
      </div>
    </div>
  );
}
