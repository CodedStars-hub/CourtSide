import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Never store the GitHub token or anyone's comments here.
 *
 * Every table points to `users` with "on delete cascade", so deleting the user
 * deletes everything. A test checks this for all tables, including new ones.
 *
 * GitHub dates are kept as text, exactly as GitHub wrote them, because they are
 * compared with GitHub's dates later. Postgres would return another format.
 */

/** The key is GitHub's numeric user id. Logins can be renamed, and then taken by someone else. */
export const users = pgTable("users", {
  id: bigint({ mode: "number" }).primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Changes with every save. See ../revision.ts. */
  revision: text().notNull(),
});

const userId = () =>
  bigint("user_id", { mode: "number" })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const settings = pgTable("settings", {
  userId: userId().primaryKey(),
  lastVisitAt: text("last_visit_at"),
  tourDone: boolean("tour_done").notNull(),
  /** Repo in lower case -> days to wait before following up. */
  followUpDays: jsonb("follow_up_days").$type<Record<string, number>>().notNull(),
});

/** Exactly one of `until` and `untilChangeSince` is set. */
export const snoozes = pgTable(
  "snoozes",
  {
    userId: userId(),
    cardId: text("card_id").notNull(),
    until: text(),
    untilChangeSince: text("until_change_since"),
  },
  (table) => [primaryKey({ columns: [table.userId, table.cardId] })],
);

/** "Not my turn". */
export const corrections = pgTable(
  "corrections",
  {
    userId: userId(),
    cardId: text("card_id").notNull(),
    itemUpdatedAt: text("item_updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.cardId] })],
);

export const savedViews = pgTable(
  "saved_views",
  {
    userId: userId(),
    position: integer().notNull(),
    name: text().notNull(),
    query: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.position] })],
);

/** Joining a program is a row with an empty item id. Other rows add or remove one item. */
export const programChoices = pgTable(
  "program_choices",
  {
    userId: userId(),
    programId: text("program_id").notNull(),
    itemId: text("item_id").notNull(),
    choice: text({ enum: ["joined", "include", "exclude"] }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.programId, table.itemId] })],
);

/** How many follow-up messages the user copied for each item. */
export const followUps = pgTable(
  "follow_ups",
  {
    userId: userId(),
    itemId: text("item_id").notNull(),
    /** Keeps the oldest first, so we know which to drop when there are too many. */
    position: integer().notNull(),
    sentCount: integer("sent_count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.itemId] })],
);
