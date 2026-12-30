import type { Metadata } from "next";
import { ContributionsScreen } from "@/components/screens/contributions";

export const metadata: Metadata = { title: "Contributions" };

export default function Page() {
  return <ContributionsScreen />;
}
