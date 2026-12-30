import type { Metadata } from "next";
import { ImpactScreen } from "@/components/screens/impact";

export const metadata: Metadata = { title: "Impact" };

export default function Page() {
  return <ImpactScreen />;
}
