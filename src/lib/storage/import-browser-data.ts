import { newRevision } from "./revision";
import { ChangedElsewhereError, type PreferencesStore, type SavedPreferences } from "./types";

/**
 * Loads from the server. If the server has nothing yet, moves over what this
 * browser saved before. The browser copy is removed only once the server has data.
 */
export async function loadOrImport(
  server: PreferencesStore,
  browser: PreferencesStore,
): Promise<SavedPreferences> {
  const onServer = await server.load();
  if (onServer.preferences) {
    // The account's data wins. An old copy left here could be moved over by
    // mistake after the user deletes their data on another device.
    await browser.clear();
    return onServer;
  }

  const { preferences } = await browser.load();
  if (!preferences) return onServer;

  const revision = newRevision();
  try {
    await server.save(preferences, revision, [null]);
  } catch (error) {
    // Another tab moved the data over a moment ago.
    if (error instanceof ChangedElsewhereError) return error.current;
    throw error;
  }
  await browser.clear();
  return { preferences, revision };
}
