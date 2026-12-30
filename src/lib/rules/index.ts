/** The rules engine. HANDOFF.md section 5 describes every rule. */
export { evaluate } from "./evaluate";
export { buildCards, compareCards, stepsToMerge } from "./cards";
export { RULES } from "./registry";
export type { Rule } from "./rule";
