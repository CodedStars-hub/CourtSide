"use client";

import { useRef, useState } from "react";
import { buttonStyles } from "@/components/ui/styles";
import { usePreferences } from "@/lib/storage/use-preferences";
import { clearSavedWork } from "@/lib/sync";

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
      if (!isDemo) await clearSavedWork();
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
        className={buttonStyles.secondary}
        onClick={() => {
          setStep("idle");
          dialog.current?.showModal();
        }}
      >
        Delete my {what}
      </button>
      <p role="status" className={step === "done" ? "mt-3" : undefined}>
        {step === "done" && successText(isDemo)}
      </p>

      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] bg-raised p-7 text-ink shadow-2xl backdrop:bg-black/75"
      >
        <h2 id="delete-title" className="font-display text-2xl">
          Delete your {what}?
        </h2>
        <p id="delete-text" className="mt-2 text-muted">
          {isDemo
            ? "This puts the demo back to how it started. It does not touch the real app."
            : "This removes your choices and the copy of your work in this browser. You can't undo it. Nothing changes on GitHub, and your work is read again while you stay signed in."}
        </p>
        {step === "failed" && (
          <p role="alert" className="mt-4 font-medium text-turn">
            We couldn&apos;t delete your data. Please try again.
          </p>
        )}
        <div className="mt-7 flex flex-wrap justify-end gap-x-6 gap-y-3">
          <button
            type="button"
            className={buttonStyles.quiet}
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
    : "Done. Everything you saved is deleted.";
}
