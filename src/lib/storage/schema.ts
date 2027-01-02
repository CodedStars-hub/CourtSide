import { z } from "zod";
import { colorNames } from "@/config/project-colors";
import type { Preferences } from "@/lib/types";

/** These grow with use, so prune.ts drops the oldest entries instead of failing. */
export const MAX_ENTRIES = { snoozes: 2000, notMyTurn: 2000, followUpsSent: 2000 };

/** Text that Postgres can store: it does not accept the zero character. */
const text = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !value.includes("\0"), "Unexpected character");

const itemId = text(250);
const programId = text(60);
const isoDate = z.iso.datetime({ offset: true }).max(40);

/** A record with at most `max` entries. */
function record<T extends z.ZodType>(key: z.ZodString, value: T, max: number) {
  return z
    .record(key, value)
    .refine((entries) => Object.keys(entries).length <= max, `At most ${max} entries`);
}

const joinedPrograms = z
  .array(programId)
  .max(20)
  .transform((ids) => [...new Set(ids)]);
const programOverrides = record(programId, record(itemId, z.enum(["include", "exclude"]), 500), 20);
const snooze = z.union([z.object({ until: isoDate }), z.object({ untilChangeSince: isoDate })]);
const snoozes = record(itemId, snooze, MAX_ENTRIES.snoozes);
const notMyTurn = record(itemId, isoDate, MAX_ENTRIES.notMyTurn);
const followUpDays = record(itemId, z.int().min(1).max(365), 500);
const followUpsSent = record(itemId, z.int().min(0).max(1000), MAX_ENTRIES.followUpsSent);
const kind = z.enum(["open-source", "personal"]);
const projects = record(
  itemId,
  // A color that is no longer offered goes back to automatic.
  z.object({ color: z.enum(colorNames).optional().catch(undefined), kind: kind.optional() }),
  500,
);
const projectScope = z.enum(["open-source", "personal", "all"]);
const lastVisitAt = isoDate.nullable();

/** Strict: used by the API, which refuses anything that does not fit. */
export const preferencesSchema = z.object({
  joinedPrograms,
  programOverrides,
  snoozes,
  notMyTurn,
  followUpDays,
  followUpsSent,
  // A tab opened before these existed does not send them.
  projects: projects.default({}),
  projectScope: projectScope.default("all"),
  lastVisitAt,
});

/** Forgiving: a field that is missing or damaged falls back, and the others are kept. */
const forgivingSchema = z.object({
  joinedPrograms: joinedPrograms.catch(() => []),
  programOverrides: programOverrides.catch(() => ({})),
  snoozes: snoozes.catch(() => ({})),
  notMyTurn: notMyTurn.catch(() => ({})),
  followUpDays: followUpDays.catch(() => ({})),
  followUpsSent: followUpsSent.catch(() => ({})),
  projects: projects.catch(() => ({})),
  projectScope: projectScope.catch("all"),
  lastVisitAt: lastVisitAt.catch(null),
});

export function parsePreferences(value: unknown): Preferences {
  const result = forgivingSchema.safeParse(value);
  // Only fails when `value` is not an object at all.
  return result.success ? result.data : forgivingSchema.parse({});
}

export const defaultPreferences: Preferences = parsePreferences({});
