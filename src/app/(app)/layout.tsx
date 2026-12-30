import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app/app-shell";
import { LiveWorkProvider } from "@/components/app/work-provider";
import { getViewer } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/storage/db/client";
import { PreferencesProvider } from "@/lib/storage/use-preferences";

/** Everything in this folder needs a signed-in user. */
export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/");

  return (
    <LiveWorkProvider login={viewer.login}>
      <PreferencesProvider
        scope={viewer.login}
        mode={isDatabaseConfigured() ? "server" : "browser"}
      >
        <AppShell viewer={viewer}>
          <Suspense>{children}</Suspense>
        </AppShell>
      </PreferencesProvider>
    </LiveWorkProvider>
  );
}
