import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { DemoWorkProvider, LiveWorkProvider } from "@/components/app/work-provider";
import { demoPreferences, demoWork } from "@/fixtures/demo";
import { getViewer } from "@/lib/auth/session";
import { DEMO_SCOPE } from "@/lib/storage/browser-store";
import { PreferencesProvider } from "@/lib/storage/use-preferences";
import { VerdictTable } from "./verdict-table";

/**
 * For developers: what the rules decided about every item.
 * Demo data by default. Add ?live=1 to see your own while signed in.
 */
export default async function VerdictsPage({
  searchParams,
}: {
  searchParams: Promise<{ live?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  await connection();

  if ((await searchParams).live === "1") {
    const viewer = await getViewer();
    if (!viewer) redirect("/");
    return (
      <LiveWorkProvider login={viewer.login}>
        <PreferencesProvider scope={viewer.login} mode="browser">
          <VerdictTable />
        </PreferencesProvider>
      </LiveWorkProvider>
    );
  }

  const now = new Date().toISOString();
  return (
    <DemoWorkProvider data={demoWork(now)}>
      <PreferencesProvider scope={DEMO_SCOPE} mode="browser" initial={demoPreferences(now)}>
        <VerdictTable />
      </PreferencesProvider>
    </DemoWorkProvider>
  );
}
