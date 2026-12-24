import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, UserCheck } from "lucide-react";
import AwardsPanel from "@/components/AwardsPanel";
import { CharityActions, CharityFacts, Fact } from "@/components/CharityDetails";
import MissedSomething from "@/components/MissedSomething";
import { Breadcrumb, RuledFrame, SectionHeading } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import SimilarCharities from "@/components/SimilarCharities";
import SourceLinks from "@/components/SourceLinks";
import { getIcons } from "@/lib/directory";
import { donationForm } from "@/lib/donations";
import { countPeople, iconLabel, listNames, relationshipLabel } from "@/lib/format";
import { buildCharities, type Icon } from "@/lib/icons";
import { similarCharities, takesDonations } from "@/lib/similar";
import { pageMetadata, SERIF } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

// Rebuilt from the database at most every five minutes. People added later get a page on first visit.
export const revalidate = 300;
export async function generateStaticParams() {
  return (await getIcons()).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const icon = (await getIcons()).find((i) => i.slug === slug);
  if (!icon) return {};
  return pageMetadata({
    title: `${icon.name}: Charities and Causes`,
    description: `${icon.name} champions ${listNames(icon.charities.map((c) => c.name))}. See how they are involved, and how you can support the same work.`,
    path: `/profiles/${slug}`,
  });
}

export default async function ProfilePage({ params }: Props) {
  const { slug } = await params;
  const icons = await getIcons();
  const icon = icons.find((i) => i.slug === slug);
  if (!icon) notFound();

  const donations = await donationForm();
  const donor = donations === "closed" ? undefined : { to: icon.name, trial: donations === "trial" };
  const entries = buildCharities(icons);
  // With nowhere to give, point the fan to charities that work on the same causes
  const similar = icon.charities.some(takesDonations) ? [] : similarCharities(icon.charities, entries, icon.subcategory);
  const supportersOf = new Map(entries.map((e) => [e.charity.id, e.supporters.map((s) => s.icon)]));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <Breadcrumb href="/" label="Directory" current={icon.name} />
      <RuledFrame>
        <header className="px-6 py-10 sm:px-10 text-center">
          <p className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans">{iconLabel(icon)}</p>
          <h1 className="mt-3 text-4xl sm:text-5xl font-bold text-[#2c2c2c] leading-tight" style={SERIF}>{icon.name}</h1>
          {icon.claimed && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-[#6b6252] font-sans">
              <CheckCircle2 className="w-4 h-4 text-white" style={{ fill: "#2e7d32" }} aria-hidden="true" />
              Claimed profile
            </p>
          )}
          <div className="mt-6">
            <ShareButton title={`${icon.name} on Fan Funds`} />
          </div>
        </header>

        <AwardsPanel awards={icon.recognitions} />

        {/* one section per charity, their own organizations first */}
        {icon.charities.map((c) => (
          <section key={c.id} aria-labelledby={`charity-${c.id}`} className="px-6 py-8 sm:px-10 space-y-4">
            <div>
              <p className="text-[11px] tracking-widest uppercase text-[#3f6b4c] font-sans font-semibold mb-1">{relationshipLabel(c)}</p>
              <h2 id={`charity-${c.id}`} className="text-2xl font-semibold italic text-[#3a2e1e] leading-snug" style={SERIF}>
                <Link href={`/charities/${c.slug}`} className="underline decoration-[#c9b98a] decoration-1 underline-offset-4 hover:decoration-[#2c2c2c]">
                  {c.name}
                </Link>
              </h2>
            </div>
            {c.description && <p className="text-[#2c2c2c] font-sans text-sm leading-relaxed">{c.description}</p>}
            <CharityFacts c={c}>
              {c.significance && <Fact label="How They're Involved">{c.significance}</Fact>}
            </CharityFacts>
            <CharityActions c={c} donor={donor} />
            <SourceLinks sources={c.sources} />
            <AlsoSupporting charity={c} others={(supportersOf.get(c.id) ?? []).filter((i) => i.id !== icon.id)} />
          </section>
        ))}

        {similar.length > 0 && (
          <SimilarCharities
            heading={`Give in ${icon.name}'s honor`}
            intro={`We haven't found a way for fans to donate to ${icon.name}'s ${icon.charities.length === 1 ? "charity" : "charities"}. You can still say thank you by giving to a charity that works on the same causes.`}
            suggestions={similar}
            donor={donor}
          />
        )}

        <MissedSomething about={`${icon.name} (/profiles/${icon.slug})`} />

        {!icon.claimed && (
          <div className="px-6 py-6 sm:px-10">
            <Link
              href={`/claim?name=${encodeURIComponent(icon.name)}`}
              className="w-full flex items-center justify-center gap-2 border border-[#d4c9b0] hover:border-[#2c2c2c] text-[#6b6252] hover:text-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Claim This Profile
            </Link>
          </div>
        )}
      </RuledFrame>
    </div>
  );
}

const SHOWN = 6;

function AlsoSupporting({ charity, others }: { charity: { name: string; slug: string }; others: Icon[] }) {
  if (others.length === 0) return null;
  return (
    <div className="pt-2">
      <SectionHeading>Also supporting {charity.name}</SectionHeading>
      <ul className="flex flex-wrap gap-2 font-sans text-sm">
        {others.slice(0, SHOWN).map((i) => (
          <li key={i.id}>
            <Link href={`/profiles/${i.slug}`} className="inline-block border border-[#d4c9b0] hover:border-[#2c2c2c] px-3 py-2 rounded-sm transition-colors">
              {i.name}
            </Link>
          </li>
        ))}
        {others.length > SHOWN && (
          <li>
            <Link href={`/charities/${charity.slug}`} className="inline-block px-1 py-2 underline underline-offset-2 text-[#6b6252] hover:text-[#2c2c2c]">
              and {countPeople(others.slice(SHOWN)).replace(" ", " more ")}
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
