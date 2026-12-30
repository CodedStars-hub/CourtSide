import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkData } from "@/lib/types";
import { WorkGate } from "./work-gate";

const work = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@/components/app/work-provider", () => ({ useWork: () => work.current }));

const data: WorkData = {
  me: { login: "octo-student", avatarUrl: null },
  items: [],
  fetchedAt: "2027-01-20T12:00:00Z",
  warnings: [],
  followUpDays: {},
};

function show(state: Record<string, unknown>): string {
  work.current = { ...work.current, ...state };
  return renderToStaticMarkup(createElement(() => WorkGate({ children: () => "The numbers" })));
}

beforeEach(() => {
  work.current = { data: null, failure: null, isLoading: false, refresh: () => {} };
});

describe("WorkGate", () => {
  it("shows that it is loading", () => {
    expect(show({ isLoading: true })).toContain("Loading your work from GitHub");
  });

  it("links to sign-in when signed out", () => {
    const html = show({ failure: { ok: false, error: "signed-out" } });
    expect(html).toContain('href="/api/auth/login"');
    expect(html).not.toContain("The numbers");
  });

  it("says when to try again after a rate limit", () => {
    const failure = { ok: false, error: "rate-limited", retryAt: "2027-01-20T12:30:00Z" };
    expect(show({ failure })).toMatch(/You can try again after \d\d:\d\d/);
  });

  it("offers another try when GitHub is down", () => {
    const html = show({ failure: { ok: false, error: "github-down" } });
    expect(html).toContain("reach GitHub right now");
    expect(html).toContain("Try again");
  });

  it("keeps the last good data when a refresh fails", () => {
    const html = show({ data, failure: { ok: false, error: "github-down" } });
    expect(html).toContain("reach GitHub right now");
    expect(html).toContain("The numbers");
  });

  it("says when some information is missing", () => {
    const html = show({ data: { ...data, warnings: ["Some merged work is not listed."] } });
    expect(html).toContain("Some merged work is not listed.");
    expect(html).toContain("The numbers");
  });
});
