import Link from "next/link";
import { Award } from "lucide-react";
import { PageIntro } from "@/components/PageParts";
import ShareButton from "@/components/ShareButton";
import { buildAwards, type AwardGroup, type AwardYear, type Honoree } from "@/lib/awards";
import { getIcons } from "@/lib/directory";
import { anchor } from "@/lib/format";
import { pageMetadata, SERIF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Athletes Honored for Charity Work: Award Winners and Nominees",
  description: "The winners and nominees of the awards that honor charity and community work in sports.",
  path: "/awards",
});

export const revalidate = 300;

const RECENT = 9; // award years shown before "Earlier winners"

export default async function AwardsPage() {
  const sports = buildAwards(await getIcons());
  return (
    <>
      <PageIntro title="Honored for Giving Back">
        <p>The winners and nominees of the awards that honor charity and community work in sports.</p>
        <p className="mt-3 text-sm">Underlined names open a profile. For seasons that span two years, we show the year the season began.</p>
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
                    {g.info && (
                      <p className="max-w-2xl text-sm text-[#2c2c2c] font-sans leading-relaxed">
                        {g.info.about}{" "}
                        <a href={g.info.url} target="_blank" rel="noopener noreferrer" className="text-[#3f6b4c] underline underline-offset-2 hover:text-[#2c2c2c]">
                          More from {g.info.site}
                        </a>
                      </p>
                    )}
                    <Winners years={g.winners} />
                    <Nominees award={g} />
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

const HEADING = "text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-3";
const SUMMARY = "cursor-pointer py-2 text-sm font-sans font-bold text-[#3f6b4c] hover:text-[#2c2c2c]";

function Winners({ years }: { years: AwardYear[] }) {
  if (years.length === 0) return null;
  // Don't hide only a few.
  const shown = years.length > RECENT + 3 ? RECENT : years.length;
  const earlier = years.slice(shown);
  return (
    <div>
      <h4 className={HEADING}>Winners</h4>
      <YearList years={years.slice(0, shown)} />
      {earlier.length > 0 && (
        <details className="mt-3">
          <summary className={SUMMARY}>Earlier winners, {earlier[earlier.length - 1].year} to {earlier[0].year}</summary>
          <div className="mt-2"><YearList years={earlier} /></div>
        </details>
      )}
    </div>
  );
}

function Nominees({ award: { nominee, nominees } }: { award: AwardGroup }) {
  if (nominees.length === 0) return null;
  if (nominee === "finalist") {
    return (
      <div>
        <h4 className={HEADING}>Finalists</h4>
        <dl className="space-y-2">
          {nominees.map(({ year, people }) => (
            <div key={year} className="flex gap-4 border-b border-[#e6dcc6] pb-2">
              <dt className="font-mono text-sm font-bold text-[#3f6b4c] leading-6">{year}</dt>
              <dd className="flex flex-wrap gap-x-5 gap-y-1">{people.map((p) => <Name key={p.name} person={p} />)}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }
  return (
    <div>
      <h4 className={HEADING}>Team nominees</h4>
      {nominees.map(({ year, people }, i) => (
        <details key={year} open={i === 0} className="border-b border-[#e6dcc6]">
          <summary className={SUMMARY}>{year}, {people.length} nominees</summary>
          <ul className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 pt-2 pb-5">
            {people.map((p) => (
              <li key={p.team ?? p.name}>
                <Name person={p} />
                {p.team && <span className="block text-xs text-[#6b6252] font-sans">{p.team}</span>}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

function YearList({ years }: { years: AwardYear[] }) {
  return (
    <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8">
      {years.map(({ year, people }) => (
        <li key={year} className="flex gap-4 border-b border-[#e6dcc6] py-2">
          <span className="font-mono text-sm font-bold text-[#3f6b4c] leading-6">{year}</span>
          <span className="flex flex-col">{people.map((p) => <Name key={p.name} person={p} />)}</span>
        </li>
      ))}
    </ul>
  );
}

function Name({ person: { name, slug, won } }: { person: Honoree }) {
  return (
    <span className="leading-6 text-[#2c2c2c]" style={SERIF}>
      {slug ? (
        <Link href={`/profiles/${slug}`} prefetch={false} className="font-bold underline underline-offset-4 decoration-[#3f6b4c] hover:text-[#3f6b4c]">{name}</Link>
      ) : name}
      {won && <span className="ml-1.5 text-[11px] font-sans font-bold text-[#3f6b4c]">Winner</span>}
    </span>
  );
}
