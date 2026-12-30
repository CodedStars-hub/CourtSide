"use client";

import { useWork } from "@/components/app/work-provider";
import { clockTime } from "@/components/cards/time";
import { Message } from "@/components/ui/message";
import { buttonStyles } from "@/components/ui/styles";
import type { WorkData, WorkResponse } from "@/lib/types";

type Failure = Extract<WorkResponse, { ok: false }>;

/**
 * Shows `children` once there is data, and a message while loading or if it failed.
 * If only a refresh failed, the last good data stays, with a note above it.
 */
export function WorkGate({ children }: { children: (data: WorkData) => React.ReactNode }) {
  const { data, failure, isLoading, refresh } = useWork();

  if (!data) {
    if (isLoading || !failure) return <Loading />;
    return (
      <Message isAlert title={failureTitle(failure)} action={<FailureAction failure={failure} />}>
        {failure.error !== "signed-out" && <p>{failureHelp(failure)}</p>}
      </Message>
    );
  }

  return (
    <>
      {failure && (
        <div role="alert" className="mb-5 rounded-lg bg-follow-soft px-4 py-3 text-sm text-follow">
          <p className="font-semibold">{failureTitle(failure)}</p>
          <p className="mt-1">You are seeing what we loaded at {clockTime(data.fetchedAt)}.</p>
          <div className="mt-3">
            <FailureAction failure={failure} />
          </div>
        </div>
      )}
      {data.warnings.length > 0 && (
        <div role="status" className="mb-5 rounded-lg bg-follow-soft px-4 py-3 text-sm text-follow">
          <p className="font-semibold">
            Some information may be missing or out of date, so numbers here can be too low.
          </p>
          <ul className="mt-1 space-y-1">
            {data.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-2 font-semibold underline underline-offset-4"
            onClick={refresh}
          >
            Try again
          </button>
        </div>
      )}
      {children(data)}
    </>
  );
}

function Loading() {
  return (
    <div role="status">
      <p className="text-muted">Loading your work from GitHub…</p>
      <div aria-hidden="true" className="mt-5 animate-pulse space-y-4">
        <div className="h-24 rounded-xl bg-sunken" />
        <div className="h-56 rounded-xl bg-sunken" />
      </div>
    </div>
  );
}

function FailureAction({ failure }: { failure: Failure }) {
  const { refresh, isLoading } = useWork();
  if (failure.error === "signed-out") {
    return (
      // A plain link: this leaves the app for GitHub, so it must not be prefetched.
      <a href="/api/auth/login" className={buttonStyles.primary}>
        Sign in with GitHub
      </a>
    );
  }
  return (
    <button type="button" className={buttonStyles.secondary} onClick={refresh} disabled={isLoading}>
      {isLoading ? "Trying…" : "Try again"}
    </button>
  );
}

function failureTitle(failure: Failure): string {
  switch (failure.error) {
    case "signed-out":
      return "Please sign in again";
    case "rate-limited":
      return "GitHub asked us to slow down";
    case "github-down":
      return "We can't reach GitHub right now";
  }
}

function failureHelp(failure: Failure): string {
  if (failure.error === "rate-limited") {
    return failure.retryAt
      ? `You can try again after ${clockTime(failure.retryAt)}.`
      : "Please try again in a few minutes.";
  }
  return "Your work is safe on GitHub. Please try again in a minute.";
}
