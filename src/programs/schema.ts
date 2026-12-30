import { z } from "zod";
import type { Program } from "@/lib/types";

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isPattern(value: string): boolean {
  try {
    new RegExp(value, "i");
    // A pattern that accepts empty text would match every label.
    return !new RegExp(value, "i").test("");
  } catch {
    return false;
  }
}

function hasNoDuplicates(values: string[]): boolean {
  return new Set(values.map((value) => value.toLowerCase())).size === values.length;
}

const text = z.string().trim().min(1);
const day = z.iso.date();
const httpsUrl = z.url({ protocol: /^https$/ });
const pattern = z.string().refine(isPattern, "Must be a regular expression that needs some text");
const project = z
  .string()
  .regex(/^[a-z\d](?:[a-z\d-]*[a-z\d])?\/[\w.-]+$/i, 'Must look like "owner/name"');
const projectList = z.array(project).refine(hasNoDuplicates, "A project is listed twice");

const level = z.strictObject({
  name: text,
  pattern,
  points: z.int(),
  industryPoints: z.int().optional(),
});

/** Checks a program file. The tests run it on every program in index.ts. */
export const programSchema: z.ZodType<Program> = z
  .strictObject({
    id: z.string().regex(/^[a-z\d]+(-[a-z\d]+)*$/, 'Must look like "swoc-7"'),
    name: text,
    shortName: text,
    url: httpsUrl,
    rulesUrl: httpsUrl,
    startDate: day,
    endDate: day,
    timeZone: z.string().refine(isTimeZone, 'Must be a time zone such as "Asia/Kolkata"'),
    labelPattern: pattern,
    labelRequired: z.boolean(),
    levels: z
      .array(level)
      .refine((levels) => hasNoDuplicates(levels.map((l) => l.name)), "A level is listed twice"),
    certificateTarget: z.int().positive().nullable(),
    projects: projectList,
    industryProjects: projectList,
    notes: z.array(text),
    rulesCheckedOn: day,
  })
  .refine((program) => program.startDate <= program.endDate, {
    path: ["endDate"],
    message: "The season must end after it starts",
  })
  .refine(
    (program) => {
      const projects = new Set(program.projects.map((name) => name.toLowerCase()));
      return program.industryProjects.every((name) => projects.has(name.toLowerCase()));
    },
    { path: ["industryProjects"], message: "Industry projects must also be in projects" },
  );
