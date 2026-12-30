"use client";

import { useEffect, useState } from "react";
import { buttonStyles, panelStyles } from "@/components/ui/styles";

const steps = [
  {
    title: "Start with Do now",
    text: "Someone is waiting for you there, or you could lose the work. The most urgent card is first.",
  },
  {
    title: "Each card has one button",
    text: "It opens the exact place on GitHub. When you have done it, the card goes away by itself.",
  },
  {
    title: "Everything else can wait",
    text: "Waiting on them shows who moves next. If a card is wrong, choose Not my turn.",
  },
];

/** Three short steps on the first visit. It sits in the page, so it never covers anything, and it does not take focus. */
export function Tour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const isLast = step === steps.length - 1;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // Escape belongs to an open filter panel or profile menu first.
      if (document.querySelector("dialog[open], header details[open]")) return;
      onDone();
    }
    // "true" runs this before the panel or menu closes itself, while it still counts as open.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onDone]);

  return (
    <section
      aria-label="Quick tour"
      className={`p-3 sm:flex sm:items-center sm:gap-6 sm:px-4 ${panelStyles}`}
    >
      <div aria-live="polite" className="sm:flex-1">
        <p className="font-semibold">{steps[step].title}</p>
        <p className="text-sm text-muted">{steps[step].text}</p>
      </div>
      <div className="mt-1 flex items-center gap-4 sm:mt-0">
        <span className="mr-auto text-sm text-muted">
          {step + 1} of {steps.length}
        </span>
        {!isLast && (
          <button type="button" onClick={onDone} className={buttonStyles.quiet}>
            Skip the tour
          </button>
        )}
        {/* One button for both, so it keeps focus from step to step. */}
        <button
          type="button"
          onClick={() => (isLast ? onDone() : setStep(step + 1))}
          className={buttonStyles.secondary}
        >
          {isLast ? "Got it" : "Next"}
        </button>
      </div>
    </section>
  );
}
