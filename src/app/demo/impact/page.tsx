import type { Metadata } from "next";
import { ImpactScreen } from "@/components/screens/impact";

export const metadata: Metadata = { title: "Impact (demo)" };

export default function Page() {
  return <ImpactScreen />;
}
