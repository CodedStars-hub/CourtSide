import { and, asc, eq, inArray } from "drizzle-orm";
import type { Preferences, ProgramOverrides, Snooze } from "@/lib/types";
import type { Revision } from "../revision";
import { parsePreferences } from "../schema";
import { ChangedElsewhereError, type SavedPreferences } from "../types";
import { getDatabase, type Database } from "./client";
import {
  corrections,
  followUps,
  programChoices,
  savedViews,
  settings,
  snoozes,
  users,
} from "./schema";

export async function loadPreferences(
  userId: number,
  db: Database = getDatabase(),
): Promise<SavedPreferences> {
  // One snapshot, so a save in the middle cannot give us half old and half new data.
  return db.transaction(
    async (tx) => {
      const [user] = await tx.select().from(users).where(eq(users.id, userId));
      const [setting] = await tx.select().from(settings).where(eq(settings.userId, userId));
      if (!user || !setting) return { preferences: null, revision: null };

      const snoozeRows = await tx.select().from(snoozes).where(eq(snoozes.userId, userId));
      const correctionRows = await tx
        .select()
        .from(corrections)
        .where(eq(corrections.userId, userId));
      const viewRows = await tx
        .select()
        .from(savedViews)
        .where(eq(savedViews.userId, userId))
        .orderBy(asc(savedViews.position));
      const choiceRows = await tx
        .select()
        .from(programChoices)
        .where(eq(programChoices.userId, userId))
        .orderBy(asc(programChoices.programId));
      const followUpRows = await tx
        .select()
        .from(followUps)
        .where(eq(followUps.userId, userId))
        .orderBy(asc(followUps.position));

      const overrides: ProgramOverrides = {};
      for (const row of choiceRows) {
        if (row.choice === "joined") continue;
        overrides[row.programId] ??= {};
        overrides[row.programId][row.itemId] = row.choice;
      }

      const preferences = parsePreferences({
        joinedPrograms: choiceRows
          .filter((row) => row.choice === "joined")
          .map((row) => row.programId),
        programOverrides: overrides,
        snoozes: Object.fromEntries(snoozeRows.map((row) => [row.cardId, toSnooze(row)])),
        notMyTurn: Object.fromEntries(correctionRows.map((row) => [row.cardId, row.itemUpdatedAt])),
        savedViews: viewRows.map(({ name, query }) => ({ name, query })),
        followUpDays: setting.followUpDays,
        followUpsSent: Object.fromEntries(followUpRows.map((row) => [row.itemId, row.sentCount])),
        lastVisitAt: setting.lastVisitAt,
        tourDone: setting.tourDone,
      });
      return { preferences, revision: user.revision };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

function toSnooze(row: typeof snoozes.$inferSelect): Snooze {
  return row.until !== null
    ? { until: row.until }
    : { untilChangeSince: row.untilChangeSince ?? "" };
}

/**
 * Replaces everything saved for this user, all or nothing. If the stored revision
 * is not one of `replaces`, it changes nothing and throws ChangedElsewhereError.
 */
export async function savePreferences(
  userId: number,
  preferences: Preferences,
  revision: string,
  replaces: Revision[],
  db: Database = getDatabase(),
): Promise<void> {
  const isSaved = await db.transaction(async (tx) => {
    if (!(await claimRevision(tx, userId, revision, replaces))) return false;

    const newSettings = {
      lastVisitAt: preferences.lastVisitAt,
      tourDone: preferences.tourDone,
      followUpDays: preferences.followUpDays,
    };
    await tx
      .insert(settings)
      .values({ userId, ...newSettings })
      .onConflictDoUpdate({ target: settings.userId, set: newSettings });

    await tx.delete(snoozes).where(eq(snoozes.userId, userId));
    const snoozeRows = Object.entries(preferences.snoozes).map(([cardId, snooze]) => ({
      userId,
      cardId,
      ...snooze,
    }));
    if (snoozeRows.length > 0) await tx.insert(snoozes).values(snoozeRows);

    await tx.delete(corrections).where(eq(corrections.userId, userId));
    const correctionRows = Object.entries(preferences.notMyTurn).map(([cardId, itemUpdatedAt]) => ({
      userId,
      cardId,
      itemUpdatedAt,
    }));
    if (correctionRows.length > 0) await tx.insert(corrections).values(correctionRows);

    await tx.delete(savedViews).where(eq(savedViews.userId, userId));
    const viewRows = preferences.savedViews.map(({ name, query }, position) => ({
      userId,
      position,
      name,
      query,
    }));
    if (viewRows.length > 0) await tx.insert(savedViews).values(viewRows);

    await tx.delete(programChoices).where(eq(programChoices.userId, userId));
    const choiceRows = toChoiceRows(userId, preferences);
    if (choiceRows.length > 0) await tx.insert(programChoices).values(choiceRows);

    await tx.delete(followUps).where(eq(followUps.userId, userId));
    const followUpRows = Object.entries(preferences.followUpsSent).map(
      ([itemId, sentCount], position) => ({
        userId,
        itemId,
        position,
        sentCount,
      }),
    );
    if (followUpRows.length > 0) await tx.insert(followUps).values(followUpRows);
    return true;
  });
  if (!isSaved) throw new ChangedElsewhereError(await loadPreferences(userId, db));
}

/**
 * Checks and changes the revision in one statement. That also locks the user's
 * row, so two saves for one user run one after the other.
 */
async function claimRevision(
  tx: Pick<Database, "insert" | "update">,
  userId: number,
  revision: string,
  replaces: Revision[],
): Promise<boolean> {
  // Our own revision is allowed too, in case the browser sends the same request twice.
  const allowed = [revision, ...replaces.filter((value) => value !== null)];
  const updated = await tx
    .update(users)
    .set({ revision })
    .where(and(eq(users.id, userId), inArray(users.revision, allowed)))
    .returning({ id: users.id });
  if (updated.length > 0) return true;

  if (!replaces.includes(null)) return false;
  const inserted = await tx
    .insert(users)
    .values({ id: userId, revision })
    .onConflictDoNothing()
    .returning({ id: users.id });
  return inserted.length > 0;
}

function toChoiceRows(
  userId: number,
  preferences: Preferences,
): (typeof programChoices.$inferInsert)[] {
  const joined = preferences.joinedPrograms.map((programId) => ({
    userId,
    programId,
    itemId: "",
    choice: "joined" as const,
  }));
  const overrides = Object.entries(preferences.programOverrides).flatMap(([programId, items]) =>
    Object.entries(items).map(([itemId, choice]) => ({ userId, programId, itemId, choice })),
  );
  return [...joined, ...overrides];
}

/** Every other table follows, because its rows are deleted together with the user. */
export async function deleteUser(userId: number, db: Database = getDatabase()): Promise<void> {
  await db.delete(users).where(eq(users.id, userId));
}
