import type { Metadata } from "next";
import ClaimForm from "@/components/ClaimForm";
import FramedPage from "@/components/FramedPage";

export const metadata: Metadata = {
  title: "Claim a profile",
  description: "Listed on Fan Funds, or represent someone who is? Ask to claim the profile and help us keep it accurate.",
  alternates: { canonical: "/claim" },
};

export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ name?: string | string[] }> }) {
  const { name } = await searchParams;
  const prefill = typeof name === "string" ? name.slice(0, 120) : "";
  return (
    <FramedPage eyebrow="Claim a Profile" title="Is this your profile?">
      <p className="text-sm text-[#6b6252] font-sans mb-8 leading-relaxed">
        Your profile is where fans can find the causes you champion, and we&apos;d love your help getting it right. Tell us
        who you are and what needs updating. Once we have confirmed the details with you, we&apos;ll make the changes and
        add a green badge to show the profile is claimed.
      </p>
      <ClaimForm key={prefill} prefill={prefill} />
    </FramedPage>
  );
}
