import { getTableColumns, getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Preferences } from "@/lib/types";
import { newRevision, type Revision } from "../revision";
import { defaultPreferences } from "../schema";
import { createTestDatabase, samplePreferences } from "../test-helpers";
import { ChangedElsewhereError } from "../types";
import { deleteUser, loadPreferences, savePreferences } from "./repository";
import * as schema from "./schema";

// Larger than a 32-bit number, to prove that such ids fit.
const SAM = 5_000_000_001;
const ALEX = 5_000_000_002;

let database: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.client.close());
beforeEach(() => database.db.delete(schema.users));

const load = async (userId: number) => (await loadPreferences(userId, database.db)).preferences;
const revisionOf = async (userId: number) => (await loadPreferences(userId, database.db)).revision;

/** Saves on top of whatever is stored now. */
async function save(userId: number, preferences: Preferences) {
  await savePreferences(
    userId,
    preferences,
    newRevision(),
    [await revisionOf(userId)],
    database.db,
  );
}

/** Rows in every table of the database, including tables added later. */
async function countRows(): Promise<Record<string, number>> {
  const tables = await database.client.query<{ name: string }>(
    "select table_name as name from information_schema.tables where table_schema = 'public'",
  );
  const counts: Record<string, number> = {};
  for (const { name } of tables.rows) {
    const result = await database.db.execute<{ count: number }>(
      sql`select count(*)::int as count from ${sql.identifier(name)}`,
    );
    counts[name] = result.rows[0].count;
  }
  return counts;
}

describe("saving and loading", () => {
  it("returns null for someone who never saved", async () => {
    expect(await load(SAM)).toBeNull();
  });

  it("returns exactly what was saved", async () => {
    await save(SAM, samplePreferences);
    expect(await load(SAM)).toEqual(samplePreferences);
    await save(SAM, defaultPreferences);
    expect(await load(SAM)).toEqual(defaultPreferences);
  });

  it("keeps follow-ups in the order they were added", async () => {
    const followUpsSent = { "z/z#1": 1, "a/a#1": 1, "m/m#1": 1 };
    await save(SAM, { ...defaultPreferences, followUpsSent });
    expect(Object.keys((await load(SAM))?.followUpsSent ?? {})).toEqual(Object.keys(followUpsSent));
  });

  it("removes old rows when saving again", async () => {
    await save(SAM, samplePreferences);
    await save(SAM, defaultPreferences);
    const { users, settings, ...others } = await countRows();
    expect([users, settings]).toEqual([1, 1]);
    expect(Object.values(others).every((count) => count === 0)).toBe(true);
  });

  it("saves nothing if one part fails", async () => {
    await save(SAM, samplePreferences);
    const broken = { ...defaultPreferences, savedViews: [{ name: "a\0b", query: "" }] };
    await expect(save(SAM, broken)).rejects.toThrow();
    expect(await load(SAM)).toEqual(samplePreferences);
  });

  it("keeps two users apart", async () => {
    await save(SAM, samplePreferences);
    await save(ALEX, defaultPreferences);
    expect(await load(SAM)).toEqual(samplePreferences);
    await deleteUser(SAM, database.db);
    expect(await load(SAM)).toBeNull();
    expect(await load(ALEX)).toEqual(defaultPreferences);
  });
});

describe("revisions", () => {
  const put = (preferences: Preferences, revision: string, replaces: Revision[]) =>
    savePreferences(SAM, preferences, revision, replaces, database.db);

  it("refuses a save based on an older copy, and returns the current one", async () => {
    await put(samplePreferences, "a", [null]);
    const stale = put(defaultPreferences, "b", [null]);
    await expect(stale).rejects.toThrow(ChangedElsewhereError);
    await expect(stale).rejects.toMatchObject({
      current: { preferences: samplePreferences, revision: "a" },
    });
    expect(await load(SAM)).toEqual(samplePreferences);
  });

  it("keeps the newer of one window's saves, in whichever order they arrive", async () => {
    await put(defaultPreferences, "start", [null]);
    await put(samplePreferences, "second", ["start", "first"]);
    await expect(put(defaultPreferences, "first", ["start"])).rejects.toThrow();
    expect(await load(SAM)).toEqual(samplePreferences);
  });

  it("accepts the same request twice", async () => {
    await put(samplePreferences, "a", [null]);
    await put(samplePreferences, "a", [null]);
    expect(await revisionOf(SAM)).toBe("a");
  });

  it("lets only one of two saves at the same moment win", async () => {
    await put(defaultPreferences, "start", [null]);
    const results = await Promise.allSettled([
      put(samplePreferences, "a", ["start"]),
      put(samplePreferences, "b", ["start"]),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("does not bring deleted data back", async () => {
    await put(samplePreferences, "a", [null]);
    await deleteUser(SAM, database.db);
    await expect(put(samplePreferences, "b", ["a"])).rejects.toMatchObject({
      current: { preferences: null, revision: null },
    });
    expect(Object.values(await countRows()).every((count) => count === 0)).toBe(true);
  });
});

describe("deleting a user", () => {
  it("leaves no rows in any table", async () => {
    await save(SAM, samplePreferences);
    // If this fails for a new table, add its data to samplePreferences.
    expect(Object.entries(await countRows()).filter(([, count]) => count === 0)).toEqual([]);

    await deleteUser(SAM, database.db);
    expect(Object.entries(await countRows()).filter(([, count]) => count > 0)).toEqual([]);
  });

  it("the migration has the same tables and columns as the schema", async () => {
    const result = await database.client.query<{ name: string }>(
      `select table_name || '.' || column_name as name
       from information_schema.columns where table_schema = 'public'`,
    );
    const expected = Object.values(schema)
      .filter((value) => is(value, PgTable))
      .flatMap((table) =>
        Object.values(getTableColumns(table)).map(
          (column) => `${getTableName(table)}.${column.name}`,
        ),
      );
    expect(result.rows.map((row) => row.name).sort()).toEqual(expected.sort());
  });
});
