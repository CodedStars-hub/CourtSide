import { Icon } from "@/components/ui/icon";
import { getJourney } from "@/lib/stages/journey";
import type { Stage } from "@/lib/stages/stages";
import type { Card } from "@/lib/types";
import { stageText } from "./paths";

/** The path from opened to merged, drawn downwards. */
export function JourneyPath({
  card,
  stage,
  isRoomy = false,
}: {
  card: Card;
  stage: Stage | null;
  isRoomy?: boolean;
}) {
  const steps = getJourney(card);
  return (
    <ol aria-label="Progress">
      {steps.map(({ name, state, at }, index) => (
        <li
          key={name}
          aria-current={state === "current" ? "step" : undefined}
          className={`relative flex justify-between gap-3 pl-9 leading-6 last:pb-0 ${isRoomy ? "pb-8 text-[1.0625rem]" : "pb-4"} ${
            state === "current" ? "font-semibold" : "text-muted"
          }`}
        >
          {index < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={`absolute top-5.5 -bottom-0.5 left-[0.6875rem] w-0.5 ${state === "done" ? "bg-done" : "bg-line-strong"}`}
            />
          )}
          <Dot state={state} color={stage ? stageText[stage] : "text-muted"} />
          <span>
            {name}
            {state === "done" && <span className="sr-only"> (done)</span>}
          </span>
          {at && <time dateTime={at}>{shortDate(at)}</time>}
        </li>
      ))}
    </ol>
  );
}

function Dot({ state, color }: { state: "done" | "current" | "ahead"; color: string }) {
  const place = "absolute top-px left-px size-5.5 rounded-full";
  if (state === "done") {
    return (
      <span aria-hidden="true" className={`grid place-items-center bg-done text-page ${place}`}>
        <Icon name="check" className="size-3.5 stroke-3" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${place} ${state === "current" ? `border-6 border-current ${color}` : "border-2 border-line-strong"}`}
    />
  );
}

/** "28 Dec". UTC, so the server and the browser agree. */
function shortDate(date: string): string {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
