"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonStyles } from "@/components/ui/styles";

const resultText = { copied: "Copied", failed: "Could not copy" };

export function CopySummary({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return (
    <div>
      <button type="button" onClick={copy} className={`min-h-13! ${buttonStyles.primary}`}>
        <Icon name={result === "copied" ? "check" : "copy"} className="size-4.5" />
        {result ? resultText[result] : "Copy summary"}
      </button>
      {/* Outside the button: a status inside it would hide the button's name. */}
      <span role="status" className="sr-only">
        {result && resultText[result]}
      </span>
    </div>
  );
}
