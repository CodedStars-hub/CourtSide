import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { WorkResponse } from "@/lib/types";
import { FailureNotice, FailurePage } from "./failure";

vi.mock("@/components/app/work-provider", () => ({ useWork: () => ({ isLoading: false }) }));

type Failure = Extract<WorkResponse, { ok: false }>;

const show = (failure: Failure, what = FailurePage) =>
  renderToStaticMarkup(createElement(what, { failure, onRetry: () => {} }));

describe("failure messages", () => {
  it("links to sign-in when signed out", () => {
    expect(show({ ok: false, error: "signed-out" })).toContain('href="/api/auth/login"');
  });

  it("says when to try again after a rate limit", () => {
    const failure: Failure = {
      ok: false,
      error: "rate-limited",
      retryAt: "2027-01-20T12:30:00Z",
    };
    expect(show(failure)).toMatch(/try again at \d\d:\d\d/);
  });

  it("offers another try when GitHub is down", () => {
    const html = show({ ok: false, error: "github-down" });
    expect(html).toContain("could not reach GitHub");
    expect(html).toContain("Try again");
  });

  it("says that older work is still on screen", () => {
    const html = show({ ok: false, error: "github-down" }, FailureNotice);
    expect(html).toContain("what we last read");
  });
});
