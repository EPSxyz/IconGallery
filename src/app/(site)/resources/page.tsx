import Link from "next/link";
import { PageIntro } from "@/components/PageParts";
import { ARTICLES } from "@/lib/resources";
import { pageMetadata, SERIF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Resources: Guides to Athletes' Charities and Giving",
  description: "Plain-language guides to how athletes' charities work and what to know before you give.",
  path: "/resources",
});

export default function ResourcesPage() {
  return (
    <>
      <PageIntro title="Resources">
        <p>Plain-language guides to how athletes&apos; charities work and what to know before you give.</p>
      </PageIntro>
      <ul className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {ARTICLES.map((a) => (
          <li key={a.path} className="relative border border-[#d4c9b0] hover:border-[#2c2c2c] rounded-sm p-6 sm:p-8 transition-colors">
            <h2 className="text-2xl font-bold text-[#2c2c2c] leading-snug" style={SERIF}>
              {/* the whole card opens the guide */}
              <Link href={a.path} className="after:absolute after:inset-0">{a.title}</Link>
            </h2>
            <p className="mt-3 text-base text-[#6b6252] font-sans leading-relaxed">{a.description}</p>
            <p aria-hidden="true" className="mt-4 text-sm font-sans font-semibold text-[#3f6b4c]">Read the guide</p>
          </li>
        ))}
      </ul>
    </>
  );
}
