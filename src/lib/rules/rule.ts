import type { ActionLane, Label, Quote, Reason, RuleId } from "@/lib/types";
import type { Facts } from "./facts";

/** What a rule reports when it fires. The engine adds the id, lane and `why`. */
export interface Finding {
  label: Label;
  /** The task as a short order, such as "Reply to @maya". It starts with a verb. */
  action: string;
  text: string;
  quote?: Quote | null;
  steps?: string[];
  url: string;
  linkText: string;
  since: string;
  /** Only when it differs from the rule's usual lane. */
  lane?: ActionLane;
  /** A reason whose text is already part of this one, so it is not listed twice. */
  replaces?: RuleId;
}

export interface Rule {
  id: RuleId;
  lane: ActionLane;
  /** Plain-language explanation, shown as "Why is this here?" */
  why: string;
  /** Merged items are finished, so only rules that say so look at them. */
  appliesTo?: "merged";
  /** This rule depends on something being absent, so it stays quiet when data is missing. */
  needsAllData?: boolean;
  /** `earlier` holds the reasons already found, which two rules depend on. */
  check(facts: Facts, earlier: Reason[]): Finding | null;
}
