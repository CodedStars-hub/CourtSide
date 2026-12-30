import type { Metadata } from "next";
import { ProgramsScreen } from "@/components/screens/programs";

export const metadata: Metadata = { title: "Programs" };

export default function Page() {
  return <ProgramsScreen />;
}
