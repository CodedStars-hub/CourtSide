import { ME, NOW } from "@/fixtures/builders";
import type { Program, Reason, RuleContext, RuleId, WorkItem } from "@/lib/types";
import { evaluate } from "./index";

export function testContext(extra: Partial<RuleContext> = {}): RuleContext {
  return { me: ME, now: NOW, followUpDays: {}, programs: [], programOverrides: {}, ...extra };
}

/** The reason one rule gave for an item, or undefined if it stayed quiet. */
export function findReason(
  rule: RuleId,
  item: WorkItem,
  extra: Partial<RuleContext> = {},
): Reason | undefined {
  return evaluate(item, testContext(extra)).reasons.find((reason) => reason.rule === rule);
}

/** An invented program that includes example/app. It ends 5 days after the test clock. */
export function testProgram(extra: Partial<Program> = {}): Program {
  return {
    id: "winter",
    name: "Winter of Tests",
    shortName: "WoT",
    url: "https://example.com",
    rulesUrl: "https://example.com/rules",
    startDate: "2027-01-01",
    endDate: "2027-01-25",
    timeZone: "UTC",
    labelPattern: "\\bwot\\b",
    labelRequired: true,
    levels: [{ name: "Easy", pattern: "\\beasy\\b", points: 20 }],
    certificateTarget: null,
    projects: ["example/app"],
    industryProjects: [],
    notes: [],
    rulesCheckedOn: "2027-01-01",
    ...extra,
  };
}
