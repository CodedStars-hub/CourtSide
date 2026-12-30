"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { WorkData, WorkResponse } from "@/lib/types";

type Failure = Extract<WorkResponse, { ok: false }>;

interface WorkState {
  /** The last good data. Kept when a refresh fails. */
  data: WorkData | null;
  failure: Failure | null;
  isLoading: boolean;
  refresh: () => void;
  isDemo: boolean;
  /** "" for the real app, "/demo" for the demo. Put it before every link. */
  basePath: string;
}

const WorkContext = createContext<WorkState | null>(null);

export function useWork(): WorkState {
  const value = useContext(WorkContext);
  if (!value) throw new Error("useWork must be used inside a work provider");
  return value;
}

const STALE_AFTER_MS = 2 * 60_000;

async function requestWork(force: boolean): Promise<WorkResponse> {
  try {
    const response = await fetch(`/api/work${force ? "?refresh=1" : ""}`, { cache: "no-store" });
    return (await response.json()) as WorkResponse;
  } catch {
    return { ok: false, error: "github-down" };
  }
}

/**
 * Someone may sign in as another account in a second tab. This tab would then mix one
 * person's work with another's preferences, so it starts again. Only once per account,
 * so a mistake here can never cause endless reloads.
 */
function reloadForNewAccount(login: string) {
  const key = "courtside:reloaded-for";
  if (sessionStorage.getItem(key) === login) return;
  sessionStorage.setItem(key, login);
  window.location.reload();
}

export function LiveWorkProvider({
  login,
  children,
}: {
  /** The account this page was opened for. */
  login: string;
  children: React.ReactNode;
}) {
  const [data, setData] = useState<WorkData | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isBusy = useRef(false);
  const lastLoadedAt = useRef(0);

  const load = useCallback(
    async (force: boolean) => {
      if (isBusy.current) return;
      isBusy.current = true;
      const result = await requestWork(force);
      if (result.ok && result.data.me.login !== login) {
        reloadForNewAccount(result.data.me.login);
        setFailure({ ok: false, error: "signed-out" }); // Seen only if reloading did not help.
      } else if (result.ok) {
        sessionStorage.removeItem("courtside:reloaded-for");
        setData(result.data);
        setFailure(null);
        lastLoadedAt.current = Date.now();
      } else {
        setFailure(result);
      }
      setIsLoading(false);
      isBusy.current = false;
    },
    [login],
  );

  const refresh = useCallback(() => {
    setIsLoading(true);
    void load(true);
  }, [load]);

  useEffect(() => {
    // The state updates happen after the request, not during the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);

    // Coming back from GitHub is the moment a finished card should disappear.
    // Ignore quick tab switches, and never ask GitHub more than every 15 seconds.
    function onReturn() {
      if (document.visibilityState !== "visible") return;
      const age = Date.now() - lastLoadedAt.current;
      if (age > 15_000) void load(true);
    }
    const timer = setInterval(() => {
      const isOld = Date.now() - lastLoadedAt.current > STALE_AFTER_MS;
      if (isOld && document.visibilityState === "visible") void load(false);
    }, STALE_AFTER_MS);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [load]);

  return (
    <WorkContext value={{ data, failure, isLoading, refresh, isDemo: false, basePath: "" }}>
      {children}
    </WorkContext>
  );
}

/** Synthetic data, so nothing is fetched. */
export function DemoWorkProvider({
  data,
  children,
}: {
  data: WorkData;
  children: React.ReactNode;
}) {
  return (
    <WorkContext
      value={{
        data,
        failure: null,
        isLoading: false,
        refresh: () => {},
        isDemo: true,
        basePath: "/demo",
      }}
    >
      {children}
    </WorkContext>
  );
}
