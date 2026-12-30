import type { Metadata } from "next";
import { NeedsYouScreen } from "@/components/screens/needs-you";

export const metadata: Metadata = { title: "Needs you" };

export default function Page() {
  return <NeedsYouScreen />;
}
