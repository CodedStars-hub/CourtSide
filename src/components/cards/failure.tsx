import { useWork } from "@/components/app/work-provider";
import { Icon } from "@/components/ui/icon";
import { Message } from "@/components/ui/message";
import { buttonStyles } from "@/components/ui/styles";
import type { WorkResponse } from "@/lib/types";
import { clockTime } from "./time";

type Failure = Extract<WorkResponse, { ok: false }>;

function describe(failure: Failure): { title: string; text: string } {
  switch (failure.error) {
    case "signed-out":
      return {
        title: "You are signed out",
        text: "Sign in again to see your pull requests and issues.",
      };
    case "rate-limited":
      return {
        title: "GitHub asked us to slow down",
        text: failure.retryAt
          ? `It limits how much we can read each hour. You can try again at ${clockTime(failure.retryAt)}.`
          : "It limits how much we can read each hour. Please try again a little later.",
      };
    case "github-down":
      return {
        title: "We could not reach GitHub",
        text: "Check your connection, or try again in a minute.",
      };
  }
}

/** Fills the page when there is nothing to show yet. */
export function FailurePage({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const { title, text } = describe(failure);
  return (
    <Message title={title} isAlert action={<NextStep failure={failure} onRetry={onRetry} />}>
      {text}
    </Message>
  );
}

/** A strip above the last good data. */
export function FailureNotice({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const { title, text } = describe(failure);
  return (
    <Notice>
      <p role="alert">
        <strong className="font-semibold">{title}.</strong> {text} Below is what we last read.
      </p>
      <div className="mt-2">
        <NextStep failure={failure} onRetry={onRetry} />
      </div>
    </Notice>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-lg bg-follow-soft px-4 py-3 text-sm text-follow">
      <Icon name="warning" className="mt-0.5 size-4" />
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </div>
  );
}

function NextStep({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const { isLoading } = useWork();
  if (failure.error === "signed-out") {
    return (
      // A plain link: this leaves the app for GitHub, so it must not be prefetched.
      <a href="/api/auth/login" className={buttonStyles.primary}>
        Sign in with GitHub
      </a>
    );
  }
  return (
    <button type="button" onClick={onRetry} className={buttonStyles.secondary}>
      {isLoading ? "Trying…" : "Try again"}
    </button>
  );
}
