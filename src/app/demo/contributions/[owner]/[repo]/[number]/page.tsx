import type { Metadata } from "next";
import { ContributionScreen } from "@/components/screens/contribution";

export const metadata: Metadata = { title: "Contribution (demo)" };

export default async function Page({
  params,
}: {
  params: Promise<{ owner: string; repo: string; number: string }>;
}) {
  const { owner, repo, number } = await params;
  return <ContributionScreen id={`${owner}/${repo}#${number}`} />;
}
