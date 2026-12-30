import type { Program } from "@/lib/types";
import { swoc7 } from "./swoc-7";

/**
 * Every program the app knows about.
 *
 * To add one: copy swoc-7.ts, change the values, and add it to this list.
 * Then run `npx vitest run src/programs`, which checks every program here.
 */
export const programs: Program[] = [swoc7];

export function getProgram(id: string): Program | undefined {
  return programs.find((program) => program.id === id);
}
