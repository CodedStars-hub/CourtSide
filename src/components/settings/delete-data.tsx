"use client";

import { useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";

type Step = "idle" | "deleting" | "done" | "failed";

export function DeleteData({ isDemo }: { isDemo: boolean }) {
  const { clearAll } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>("idle");
  const what = isDemo ? "demo data" : "data";

  async function confirm() {
    setStep("deleting");
    try {
      await clearAll();
      setStep("done");
      dialog.current?.close();
    } catch {
      setStep("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        className={`mt-4 ${buttonStyles.secondary}`}
        onClick={() => {
          setStep("idle");
          dialog.current?.showModal();
        }}
      >
        Delete my {what}
      </button>
      <p role="status" className="mt-2 text-sm">
        {step === "done" && successText(isDemo)}
      </p>

      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line bg-surface p-6 text-ink shadow-xl backdrop:bg-black/40"
      >
        <h2 id="delete-title" className="font-display text-lg">
          Delete your {what}?
        </h2>
        <p id="delete-text" className="mt-2 text-muted">
          {isDemo
            ? "This puts the demo back to how it started. If you use the real app too, nothing changes there."
            : "This removes your programs, saved views, hidden cards and follow-up times. Nothing changes on GitHub. You can't undo this."}
        </p>
        {step === "failed" && (
          <p role="alert" className="mt-3 text-sm font-medium text-fix">
            We couldn&apos;t delete your data. Please try again.
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className={buttonStyles.secondary}
            onClick={() => dialog.current?.close()}
          >
            Keep it
          </button>
          <button
            type="button"
            className={buttonStyles.primary}
            onClick={confirm}
            disabled={step === "deleting"}
          >
            {step === "deleting" ? "Deleting…" : "Delete"}
          </button>
        </div>
      </dialog>
    </>
  );
}

function successText(isDemo: boolean): string {
  return isDemo
    ? "Done. The demo is back to how it started."
    : "Done. Everything you saved in this app is deleted.";
}
