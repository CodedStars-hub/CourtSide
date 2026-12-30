import type { Metadata } from "next";
import { MyWorkScreen } from "@/components/screens/my-work";

export const metadata: Metadata = { title: "My work (demo)" };

export default function Page() {
  return <MyWorkScreen />;
}
