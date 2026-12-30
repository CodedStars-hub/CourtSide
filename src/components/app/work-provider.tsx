"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { requestWork } from "@/lib/sync/request-work";
import { browserWorkStore } from "@/lib/sync/store";
import { FIRST_STATE, Syncer, type SyncState } from "@/lib/sync/syncer";
import { joinTabs, withSyncLock } from "@/lib/sync/tabs";
import type { WorkData } from "@/lib/types";

interface WorkState extends SyncState {
  /** Reads GitHub again. */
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

const CHECK_CLOCK_EVERY_MS = 10_000;
const RELOADED_FOR = "courtside:reloaded-for";

const browserTools = {
  store: browserWorkStore,
  request: requestWork,
  withLock: withSyncLock,
  clock: Date.now,
  joinTabs,
};

/**
 * Someone may sign in as another account in a second tab. This tab would then mix one
 * person's work with another's preferences, so it starts again. Only once per account,
 * so a mistake here can never cause endless reloads.
 */
function reloadForNewAccount(login: string) {
  try {
    if (sessionStorage.getItem(RELOADED_FOR) === login) return;
    sessionStorage.setItem(RELOADED_FOR, login);
  } catch {
    return; // Without storage we cannot count reloads, so do not start.
  }
  window.location.reload();
}

/** This page and the sign-in agree again, so a later switch may reload once more. */
function forgetReload() {
  try {
    sessionStorage.removeItem(RELOADED_FOR);
  } catch {
    // Nothing was saved then either.
  }
}

/** Shows the work saved in this browser at once, and keeps it in step with GitHub. */
export function LiveWorkProvider({
  login,
  children,
}: {
  /** The account this page was opened for. */
  login: string;
  children: React.ReactNode;
}) {
  // The same on the server and in the first browser render. Saved work comes right after.
  const [state, setState] = useState<SyncState>(FIRST_STATE);
  const syncer = useRef<Syncer | null>(null);

  useEffect(() => {
    const current = new Syncer({
      login,
      tools: browserTools,
      onChange: setState,
      onOtherAccount: reloadForNewAccount,
      onSynced: forgetReload,
    });
    syncer.current = current;
    void current.start();

    const isVisible = () => document.visibilityState === "visible";
    // Coming back from GitHub is the moment a finished card should move on.
    const onVisibility = () => (isVisible() ? current.returned() : current.left());
    const timer = setInterval(() => isVisible() && current.tick(), CHECK_CLOCK_EVERY_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      current.stop();
      syncer.current = null;
    };
  }, [login]);

  const refresh = useCallback(() => syncer.current?.refresh(), []);

  return (
    <WorkContext value={{ ...state, refresh, isDemo: false, basePath: "" }}>{children}</WorkContext>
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
        progress: null,
        refresh: () => {},
        isDemo: true,
        basePath: "/demo",
      }}
    >
      {children}
    </WorkContext>
  );
}
