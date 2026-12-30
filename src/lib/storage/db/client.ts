import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/** Any Postgres driver, so tests can use an in-memory database. */
export type Database = PgDatabase<PgQueryResultHKT>;

let database: Database | undefined;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Connects the first time it is needed, so the app runs without a database. */
export function getDatabase(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  database ??= drizzle(
    postgres(url, {
      // Every running copy of the app has its own connections, and databases allow few.
      max: 2,
      idle_timeout: 20,
      connect_timeout: 10,
      // Hosted databases often share connections between clients, which breaks prepared statements.
      prepare: false,
    }),
  );
  return database;
}
