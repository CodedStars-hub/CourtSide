import type { Preferences } from "@/lib/types";
import { prunePreferences } from "./prune";
import { MAX_REPLACES, newRevision, type Revision } from "./revision";
import { defaultPreferences } from "./schema";
import {
  ChangedElsewhereError,
  DifferentAccountError,
  type PreferencesStore,
  type SavedPreferences,
} from "./types";

/** Can run again on a newer copy, so it must use the preferences it is given. */
export type PreferencesChange = (preferences: Preferences) => Preferences;

export interface PreferencesState {
  preferences: Preferences;
  /** False until the first load has finished, whether or not it worked. */
  ready: boolean;
  /** A sentence to show the user, or null. */
  error: string | null;
}

interface Options {
  store: PreferencesStore;
  /** Used for the first load only. Defaults to store.load. */
  firstLoad?: () => Promise<SavedPreferences>;
  /** Used when nothing is saved. */
  fallback?: Preferences;
  /** How long to wait for more changes before saving. */
  delayMs?: number;
  /** The current time, so tests can choose it. */
  now?: () => string;
}

export type PreferencesSync = ReturnType<typeof createPreferencesSync>;

const LOAD_ERROR = "We couldn't load your saved choices. We'll try again soon.";
const SAVE_ERROR = "Your last change isn't saved yet. We'll try again soon.";
const CLEAR_ERROR = "We couldn't delete your data. Please try again.";
const ACCOUNT_ERROR = "You're now signed in with a different account. Please reload this page.";

/** How often to retry at once when other windows keep saving first. */
const MAX_CONFLICT_RETRIES = 3;

/**
 * Holds the current preferences and keeps a store up to date with them.
 * It knows nothing about React or the page, so it can be tested on its own.
 *
 * Changes stay in `unsaved` until the store has them. When a newer copy turns up,
 * they are applied again on top of it, so neither side's changes are lost.
 */
export function createPreferencesSync({
  store,
  firstLoad = () => store.load(),
  fallback = defaultPreferences,
  delayMs = 400,
  now = () => new Date().toISOString(),
}: Options) {
  const initialState: PreferencesState = { preferences: fallback, ready: false, error: null };
  let state = initialState;
  const listeners = new Set<() => void>();

  // Nothing is saved until a load has worked, because we would not know what we replace.
  let hasLoaded = false;
  let loading: Promise<void> | null = null;

  let unsaved: { number: number; change: PreferencesChange }[] = [];
  let latestChange = 0;
  /** The latest change included in a save, whether or not that save has finished. */
  let sentChange = 0;
  /** What the store holds if only this window saved: the last known revision, then our saves. */
  let ourRevisions: Revision[] = [null];
  let conflictRetries = 0;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const savesInProgress = new Set<Promise<void>>();
  let saveAfterCurrent = false;
  let isClearing = false;
  /** Set for good once this page turns out to belong to another account. */
  let isStopped = false;
  /** Counts refreshes, saves and deletions, to notice a refresh that is out of date. */
  let storeCalls = 0;

  function setState(next: Partial<PreferencesState>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  }

  function stop() {
    isStopped = true;
    clearTimeout(timer);
    setState({ ready: true, error: ACCOUNT_ERROR });
  }

  /** Continues from what the store holds, with our unsaved changes on top. */
  function adopt(saved: SavedPreferences) {
    const preferences = unsaved.reduce(
      (result, { change }) => change(result),
      saved.preferences ?? fallback,
    );
    ourRevisions = [saved.revision];
    setState({ preferences, ready: true, error: null });
  }

  function start(): Promise<void> {
    if (hasLoaded || isStopped) return Promise.resolve();
    loading ??= loadFirstTime().finally(() => {
      loading = null;
    });
    return loading;
  }

  async function loadFirstTime() {
    try {
      const saved = await firstLoad();
      hasLoaded = true;
      adopt(saved);
      if (unsaved.length > 0) saveSoon();
    } catch (error) {
      if (error instanceof DifferentAccountError) stop();
      else setState({ ready: true, error: LOAD_ERROR });
    }
  }

  function update(change: PreferencesChange) {
    if (isStopped) return;
    const preferences = change(state.preferences);
    if (hasLoaded && preferences === state.preferences) return;

    latestChange += 1;
    unsaved.push({ number: latestChange, change });
    setState({ preferences });
    if (hasLoaded) saveSoon();
    else void start();
  }

  function saveSoon() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // One save at a time. Later changes go together in the next one.
      if (savesInProgress.size > 0) saveAfterCurrent = true;
      else flush();
    }, delayMs);
  }

  /**
   * Saves right now, without waiting for a save already in progress, because
   * the page may be about to close.
   */
  function flush() {
    clearTimeout(timer);
    if (!hasLoaded || isStopped || isClearing || latestChange === sentChange) return;
    saveAfterCurrent = false;

    const save = sendLatest().finally(() => {
      savesInProgress.delete(save);
      if (savesInProgress.size === 0 && saveAfterCurrent) flush();
    });
    savesInProgress.add(save);
  }

  async function sendLatest() {
    const sending = latestChange;
    const revision = newRevision();
    const replaces = ourRevisions;
    sentChange = sending;
    ourRevisions = [...ourRevisions, revision].slice(-MAX_REPLACES);
    storeCalls += 1;

    try {
      await store.save(prunePreferences(state.preferences, now()), revision, replaces);
      if (!ourRevisions.includes(revision)) return; // A later save is already confirmed.
      ourRevisions = ourRevisions.slice(ourRevisions.indexOf(revision));
      unsaved = unsaved.filter(({ number }) => number > sending);
      conflictRetries = 0;
      if (unsaved.length === 0) setState({ error: null });
    } catch (error) {
      if (error instanceof DifferentAccountError) return stop();
      if (!ourRevisions.includes(revision)) return; // A later save is already confirmed.

      if (error instanceof ChangedElsewhereError) {
        // Our own later save got there first. Its answer will tell us the rest.
        if (ourRevisions.includes(error.current.revision)) return;
        adopt(error.current);
        markUnsent();
        conflictRetries += 1;
        if (conflictRetries <= MAX_CONFLICT_RETRIES) return flush();
        conflictRetries = 0;
      }
      markUnsent();
      setState({ error: SAVE_ERROR });
    }
  }

  /** Makes the next flush send every unsaved change again. */
  function markUnsent() {
    sentChange = unsaved.length > 0 ? unsaved[0].number - 1 : latestChange;
  }

  /** Call when another window or device may have changed something. */
  async function refresh() {
    if (isStopped || isClearing) return;
    if (!hasLoaded) return start();
    // Saving also checks for changes made elsewhere.
    if (unsaved.length > 0) return flush();

    storeCalls += 1;
    const thisCall = storeCalls;
    try {
      const saved = await store.load();
      // Something newer was sent or asked for meanwhile, so this copy may be old.
      if (storeCalls !== thisCall) return;
      if (saved.revision !== ourRevisions[0]) adopt(saved);
    } catch (error) {
      if (error instanceof DifferentAccountError) stop();
      // Otherwise what we already have is still good.
    }
  }

  /** Deletes everything saved. Rejects if that failed, and then nothing changes. */
  async function clearAll() {
    clearTimeout(timer);
    saveAfterCurrent = false;
    isClearing = true;
    try {
      // Let earlier requests finish, so none of them can arrive after the deletion.
      await loading;
      await Promise.all(savesInProgress);
      if (isStopped) throw new DifferentAccountError();
      storeCalls += 1;
      await store.clear();
      clearTimeout(timer);
      unsaved = [];
      sentChange = latestChange;
      hasLoaded = true;
      adopt({ preferences: null, revision: null });
    } catch (error) {
      if (error instanceof DifferentAccountError) {
        stop();
      } else {
        setState({ error: CLEAR_ERROR });
        if (hasLoaded && unsaved.length > 0) saveSoon();
      }
      throw error;
    } finally {
      isClearing = false;
    }
  }

  return {
    getState: () => state,
    getInitialState: () => initialState,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start,
    update,
    flush,
    refresh,
    clearAll,
  };
}
