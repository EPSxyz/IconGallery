import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award } from "lucide-react";
import { CharityActions, CharityFacts } from "@/components/CharityDetails";
import MissedSomething from "@/components/MissedSomething";
import { Breadcrumb, RuledFrame, SectionHeading } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import SimilarCharities from "@/components/SimilarCharities";
import SourceLinks from "@/components/SourceLinks";
import { getIcons } from "@/lib/directory";
import { countPeople, iconLabel, levelLabel, listNames, relationshipLabel } from "@/lib/format";
import { buildCharities } from "@/lib/icons";
import { similarCharities, takesDonations } from "@/lib/similar";
import { pageMetadata, SERIF } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

// Rebuilt from the database at most every five minutes. Charities added later get a page on first visit.
export const revalidate = 300;
export async function generateStaticParams() {
  return buildCharities(await getIcons()).map(({ charity }) => ({ slug: charity.slug }));
}

async function findCharity(slug: string) {
  return buildCharities(await getIcons()).find((e) => e.charity.slug === slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const entry = await findCharity(slug);
  if (!entry) return {};
  const names = entry.supporters.map((s) => s.icon.name);
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return pageMetadata({
    title: `${entry.charity.name}: Who Supports It`,
    description: `See how ${listNames(shown)} ${names.length === 1 ? "is" : "are"} involved with ${entry.charity.name}, what it does, and how you can support it.`,
    path: `/charities/${slug}`,
  });
}

export default async function CharityPage({ params }: Props) {
  const { slug } = await params;
  const entry = await findCharity(slug);
  if (!entry) notFound();
  const { charity, supporters } = entry;
  const similar = takesDonations(charity)
    ? []
    : similarCharities([charity], buildCharities(await getIcons()), supporters[0]?.icon.subcategory);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <Breadcrumb href="/charities" label="Charities" current={charity.name} />
      <RuledFrame>
        <header className="px-6 py-10 sm:px-10 text-center">
          <p className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans">
            Supported by {countPeople(supporters.map((s) => s.icon))}
          </p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-bold text-[#2c2c2c] leading-tight text-balance" style={SERIF}>{charity.name}</h1>
          <div className="mt-6">
            <ShareButton title={`${charity.name} on Fan Funds`} />
          </div>
        </header>

        <section aria-label="About this charity" className="px-6 py-8 sm:px-10 space-y-4">
          {charity.description && <p className="text-[#2c2c2c] font-sans text-sm leading-relaxed">{charity.description}</p>}
          <CharityFacts c={charity} />
          <CharityActions c={charity} />
        </section>

        {similar.length > 0 && (
          <SimilarCharities
            heading="Give to a similar charity"
            intro="`We haven't found a way for the public to donate to this charity. These charities work on the same causes and take donations."
            suggestions={similar}
          />
        )}

        <section className="px-6 py-8 sm:px-10">
          <SectionHeading>
            {supporters.every((s) => s.icon.category === "Athlete") ? "Athletes who support it" : "Who supports it"}
          </SectionHeading>
          <ul className="divide-y divide-[#d4c9b0] border-y border-[#d4c9b0]">
            {supporters.map(({ icon, relationship_type, significance, sources }) => {
              const awards = icon.recognitions.filter((a) => a.charities?.name === charity.name);
              return (
                <li key={icon.id} className="py-5 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 className="text-xl font-bold leading-snug" style={SERIF}>
                      <Link href={`/profiles/${icon.slug}`} className="underline decoration-[#c9b98a] decoration-1 underline-offset-4 hover:decoration-[#2c2c2c]">
                        {icon.name}
                      </Link>
                    </h3>
                    <p className="text-[11px] tracking-widest uppercase font-sans text-[#6b6252]">
                      {iconLabel(icon)} · <span className="text-[#3f6b4c] font-semibold">{relationshipLabel({ relationship_type })}</span>
                    </p>
                  </div>
                  {significance && <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{significance}</p>}
                  {awards.map((a) => (
                    <p key={a.id} className="flex items-center gap-1.5 text-sm text-[#3a2e1e] font-sans font-semibold">
                      <Award className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      {a.recognitions.name}, {levelLabel(a.level).toLowerCase()}, {a.year}
                    </p>
                  ))}
                  <SourceLinks sources={sources} />
                </li>
              );
            })}
          </ul>
        </section>

        <MissedSomething about={`${charity.name} (/charities/${charity.slug})`} />
      </RuledFrame>
    </div>
  );
}
