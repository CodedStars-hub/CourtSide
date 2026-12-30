import { browserWorkStore } from "./store";
import { joinTabs } from "./tabs";

/**
 * Deletes everything saved about the person's work in this browser, for "Sign out" and
 * "Delete my data". Every open tab drops what it shows. Never throws.
 */
export async function clearSavedWork(): Promise<void> {
  await browserWorkStore.clear();
  const tabs = joinTabs(() => {});
  tabs.tell("cleared");
  tabs.close();
}
