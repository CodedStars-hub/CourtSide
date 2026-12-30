import type { Preferences, Program, ProgramProgress, WorkItem } from "@/lib/types";

/** Each function returns a change for `update` from usePreferences. */
type Change = (preferences: Preferences) => Preferences;

export function setJoined(programId: string, isJoined: boolean): Change {
  return (preferences) => {
    const others = preferences.joinedPrograms.filter((id) => id !== programId);
    return { ...preferences, joinedPrograms: isJoined ? [...others, programId] : others };
  };
}

/** Adds or removes one PR by hand. null goes back to what the app decides itself. */
export function setChoice(
  programId: string,
  itemId: string,
  choice: "include" | "exclude" | null,
): Change {
  return (preferences) => {
    const choices = { ...preferences.programOverrides[programId] };
    if (choice) choices[itemId] = choice;
    else delete choices[itemId];
    return {
      ...preferences,
      programOverrides: { ...preferences.programOverrides, [programId]: choices },
    };
  };
}

/** PRs the user took out by hand, so they can be put back. */
export function removedItems(
  program: Program,
  items: WorkItem[],
  overrides: Preferences["programOverrides"],
): WorkItem[] {
  return items.filter((item) => overrides[program.id]?.[item.id] === "exclude");
}

/** The user's own PRs that are not in the program yet, newest first. */
export function itemsToAdd(progress: ProgramProgress, items: WorkItem[]): WorkItem[] {
  const listed = new Set(progress.entries.map((entry) => entry.item.id));
  return items
    .filter((item) => item.pr && item.myRoles.includes("author") && !listed.has(item.id))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** Every word must appear in the title, repo or number. */
export function matchesSearch(item: WorkItem, search: string): boolean {
  const text = `${item.title} ${item.id}`.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
