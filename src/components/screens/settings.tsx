import { SettingsContent } from "@/components/settings/settings-content";
import { isDatabaseConfigured } from "@/lib/storage/db/client";

/** Runs on the server, because only the server knows if there is a database. */
export function SettingsScreen() {
  return <SettingsContent hasDatabase={isDatabaseConfigured()} />;
}
