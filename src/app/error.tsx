"use client";

import { Message } from "@/components/ui/message";
import { buttonStyles } from "@/components/ui/styles";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center px-5">
      <Message
        isAlert
        title="This page could not be shown"
        action={
          <button onClick={retry} className={buttonStyles.primary}>
            Try again
          </button>
        }
      >
        Something went wrong in the app. Your work on GitHub is not affected.
      </Message>
    </main>
  );
}
