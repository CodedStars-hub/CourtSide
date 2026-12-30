"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Preferences } from "@/lib/types";
import { browserKey, browserStore, DEMO_SCOPE } from "./browser-store";
import { loadOrImport } from "./import-browser-data";
import {
  createPreferencesSync,
  type PreferencesState,
  type PreferencesSync,
} from "./preferences-sync";
import { serverStore } from "./server-store";
import type { PreferencesStore } from "./types";

interface ProviderProps {
  /** The GitHub login, or DEMO_SCOPE. */
  scope: string;
  mode: "browser" | "server";
  /** Browser mode only: what to use when this browser has nothing saved. */
  initial?: Preferences;
  children: ReactNode;
}

interface PreferencesValue extends PreferencesState {
  update: PreferencesSync["update"];
  /** Rejects if deleting failed. `error` then says so too. */
  clearAll: PreferencesSync["clearAll"];
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider(props: ProviderProps) {
  // The key starts afresh for another user, so nobody sees someone else's choices.
  return <ProviderForScope key={`${props.mode}:${props.scope}`} {...props} />;
}

function ProviderForScope({ scope, mode, initial, children }: ProviderProps) {
  const [sync] = useState(() => createSync(scope, mode, initial));
  const state = useSyncExternalStore(sync.subscribe, sync.getState, sync.getInitialState);

  useEffect(() => {
    void sync.start();

    function onVisibilityChange() {
      if (document.visibilityState === "hidden") sync.flush();
      else void sync.refresh();
    }
    // Browsers send this only to the other windows, not to the one that saved.
    function onStorage(event: StorageEvent) {
      // The key is null when everything was cleared at once.
      const isOurs = event.key === null || event.key === browserKey(scope);
      if (mode === "browser" && isOurs) void sync.refresh();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", sync.flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", sync.flush);
      sync.flush();
    };
  }, [sync, mode, scope]);

  const value = useMemo(
    () => ({ ...state, update: sync.update, clearAll: sync.clearAll }),
    [state, sync],
  );
  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences needs a PreferencesProvider above it");
  return value;
}

function createSync(
  scope: string,
  mode: ProviderProps["mode"],
  initial: Preferences | undefined,
): PreferencesSync {
  const browser = browserStore(scope);
  // The demo never talks to the server, whatever mode it is given.
  if (mode === "browser" || scope === DEMO_SCOPE) {
    return createPreferencesSync({ store: browser, fallback: initial });
  }

  const server = serverStore(scope);
  const store: PreferencesStore = {
    ...server,
    async clear() {
      await server.clear();
      await browser.clear(); // Otherwise an old copy could be moved over again.
    },
  };
  return createPreferencesSync({
    store,
    firstLoad: () => loadOrImport(server, browser),
  });
}
