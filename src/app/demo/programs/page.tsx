import type { Metadata } from "next";
import { ProgramsScreen } from "@/components/screens/programs";

export const metadata: Metadata = { title: "Programs (demo)" };

export default function Page() {
  return <ProgramsScreen />;
}
