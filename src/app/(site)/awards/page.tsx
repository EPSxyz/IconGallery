import Link from "next/link";
import { Award } from "lucide-react";
import { PageIntro } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import { buildAwards, type Honoree } from "@/lib/awards";
import { getIcons } from "@/lib/directory";
import { iconLabel } from "@/lib/format";
import { pageMetadata, SERIF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Honored for Giving Back",
  description: "Athletes, coaches and sports broadcasters recognized for their charity and community work, and the awards they received.",
  path: "/awards",
});

export const revalidate = 300;

const mixed = ["All sports", "More awards"]; // sections where a person's sport isn't obvious
const anchor = (sport: string) => sport.toLowerCase().replace(/ /g, "-");

export default async function AwardsPage() {
  const sports = buildAwards(await getIcons());
  return (
    <>
      <PageIntro title="Honored for Giving Back">
        <p>People in our directory who have been recognized for their charity and community work.</p>
        <p className="mt-3 text-sm">For seasons that span two years, we show the year the season began.</p>
        <div className="mt-6"><ShareButton title="Honored for giving back, on Fan Funds" /></div>
      </PageIntro>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <nav aria-label="Awards by sport" className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-sans">
          {sports.map(({ sport }) => (
            <a key={sport} href={`#${anchor(sport)}`} className="py-1.5 text-[#3f6b4c] underline underline-offset-4 hover:text-[#2c2c2c]">{sport}</a>
          ))}
        </nav>
        {sports.map(({ sport, awards }) => (
          <section key={sport} id={anchor(sport)} aria-label={sport} className="pt-10 scroll-mt-20">
            <h2 className="text-3xl font-bold text-[#2c2c2c] text-center" style={SERIF}>{sport}</h2>
            <div className="mt-6 space-y-8">
              {awards.map((g) => (
                <section key={g.name} aria-label={g.name} className="border-2 border-[#3a2e1e] rounded-sm">
                  <h3 className="flex items-center justify-center gap-3 bg-[#3a2e1e] text-[#fdfbf7] text-xl sm:text-2xl font-bold px-5 py-4 text-center leading-snug" style={SERIF}>
                    <Award className="w-5 h-5 text-[#c9b98a] flex-shrink-0" aria-hidden="true" />
                    {g.name}
                  </h3>
                  <div className="p-5 sm:p-8 space-y-8">
                    <Honorees title="Winners" people={g.winners} showSport={mixed.includes(sport)} />
                    <Honorees title={g.nomineeTitle} people={g.nominees} showSport={mixed.includes(sport)} />
                  </div>
                </section>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function Honorees({ title, people, showSport }: { title: string; people: Honoree[]; showSport: boolean }) {
  if (people.length === 0) return null;
  return (
    <div>
      <h4 className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-3">{title}</h4>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {people.map(({ icon, years }) => (
          <li key={icon.id}>
            <Link
              href={`/profiles/${icon.slug}`}
              prefetch={false}
              className="h-full flex items-baseline justify-between gap-3 border border-[#d4c9b0] hover:border-[#2c2c2c] rounded-sm px-4 py-3 transition-colors"
            >
              <span>
                <span className="block font-bold text-[#2c2c2c] leading-snug" style={SERIF}>{icon.name}</span>
                {showSport && <span className="block text-xs text-[#6b6252] font-sans">{iconLabel(icon)}</span>}
              </span>
              <span className="font-mono text-sm font-bold text-[#3f6b4c] text-right">{years.join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
