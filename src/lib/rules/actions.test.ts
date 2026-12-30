import { expect, it } from "vitest";
import { demoWork } from "@/fixtures/demo";
import { NOW } from "@/fixtures/builders";
import { evaluate } from ".";

it("every task starts with a verb, is short, and says how to do it", () => {
  const data = demoWork(NOW);
  const reasons = data.items.flatMap(
    (item) =>
      evaluate(item, {
        me: data.me.login,
        now: NOW,
        followUpDays: data.followUpDays,
        programs: [],
        programOverrides: {},
      }).reasons,
  );
  expect(reasons.length).toBeGreaterThan(5);
  for (const { action, steps } of reasons) {
    expect(action).toMatch(
      /^(Reply|Make|Read|Answer|Fix|Sign|Start|Finish|Send|Ask|Talk|Share|Resolve) /,
    );
    expect(action.length).toBeLessThan(60);
    expect(action).not.toMatch(/\.$/);
    expect(steps.length).toBeGreaterThan(0);
  }
});
