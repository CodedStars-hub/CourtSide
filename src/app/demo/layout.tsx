import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { DemoWorkProvider } from "@/components/app/work-provider";
import { demoPreferences, demoWork } from "@/fixtures/demo";
import { DEMO_SCOPE } from "@/lib/storage/browser-store";
import { PreferencesProvider } from "@/lib/storage/use-preferences";

/** The same screens as the real app, with made-up data and no sign-in. */
export default async function DemoLayout({ children }: { children: React.ReactNode }) {
  // Wait for a real visit, so "2 days ago" is counted from now and not from the build.
  await connection();
  const now = new Date().toISOString();
  const data = demoWork(now);

  return (
    <DemoWorkProvider data={data}>
      <PreferencesProvider scope={DEMO_SCOPE} mode="browser" initial={demoPreferences(now)}>
        <AppShell viewer={data.me}>
          <Suspense>{children}</Suspense>
        </AppShell>
      </PreferencesProvider>
    </DemoWorkProvider>
  );
}
