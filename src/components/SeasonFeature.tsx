"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import DonateLink from "@/components/DonateLink";
import { IconCard } from "@/components/FanFunds";
import type { Icon } from "@/lib/icons";
import type { Featured } from "@/lib/seasons";
import { SERIF } from "@/lib/site";
import { sportStyle } from "@/lib/sports";

// The home page's seasonal section: today's lead season, with up to two others a click away.
export default function SeasonFeature({ seasons, icons }: { seasons: Featured[]; icons: Icon[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  if (seasons.length === 0) return null;
  const season = seasons.find((s) => s.id === chosen) ?? seasons[0];
  const { color, path } = sportStyle(season.sport);
  const people = season.people.flatMap(({ id, tag }) => {
    const icon = icons.find((i) => i.id === id);
    return icon ? [{ icon, tag }] : [];
  });

  return (
    <section aria-label="In season" className="relative overflow-hidden text-[#fdfbf7] font-sans" style={{ background: color }}>
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute -right-20 -top-36 w-[30rem] h-[30rem] max-sm:w-72 max-sm:h-72 max-sm:-top-20">
        <path d={path} fill="none" stroke="#fdfbf7" strokeOpacity={0.3} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {seasons.length > 1 && (
          <div role="group" aria-label="In season now" className="flex flex-wrap gap-2 mb-4 sm:mb-6">
            {seasons.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === season.id}
                onClick={() => setChosen(s.id)}
                className={`text-[13px] leading-tight px-3 py-2 pointer-coarse:py-3 rounded-sm border border-[#fdfbf7] transition-colors cursor-pointer ${
                  s.id === season.id ? "bg-[#fdfbf7] text-[#2c2c2c]" : "hover:bg-[#fdfbf7]/15"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}

        <div aria-live="polite">
          <p className="text-sm">In season</p>
          <h2 className="mt-1 text-3xl sm:text-4xl font-bold leading-tight" style={SERIF}>{season.title}</h2>
          <p className="mt-2 max-w-xl leading-relaxed">{season.intro}</p>
        </div>

        {/* one row, with cards as wide as the directory's (2, 3, 4 or 5 to a row); it slides sideways when they don't all fit */}
        <div className="mt-3 sm:mt-4 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 grid grid-flow-col gap-3 sm:gap-5 auto-cols-[calc((100%-1.25rem)/2)] sm:auto-cols-[calc((100%-2.5rem)/3)] lg:auto-cols-[calc((100%-3.75rem)/4)] xl:auto-cols-[calc((100%-5rem)/5)] overflow-x-auto xl:overflow-visible snap-x scroll-px-4 sm:scroll-px-6 lg:scroll-px-8 *:snap-start">
          {people.map(({ icon, tag }) => (
            <IconCard key={`${season.id}-${icon.id}`} icon={icon} tag={tag} />
          ))}
        </div>

        <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          {season.focus && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span>
                <strong className="font-semibold">Charity in focus:</strong>{" "}
                <Link href={`/charities/${season.focus.slug}`} prefetch={false} className="underline underline-offset-2">
                  {season.focus.name}
                </Link>
                , championed by {season.focus.supporter}
              </span>
              <DonateLink
                href={season.focus.donate}
                charityId={season.focus.charityId}
                iconId={season.focus.iconId}
                aria-label={`Donate to ${season.focus.name}`}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#fdfbf7] text-[#2c2c2c] hover:bg-[#e8dfc8] text-[13px] font-semibold px-3 py-2 pointer-coarse:py-3 transition-colors"
              >
                <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                Donate
              </DonateLink>
            </p>
          )}
          {/* a plain link, because the directory listens for the address changing after the # */}
          <a
            href={season.seeAll.href.slice(1)}
            onClick={() => document.getElementById("directory")?.scrollIntoView()}
            className="font-semibold underline underline-offset-4 py-2"
          >
            {season.seeAll.label}
          </a>
        </div>
      </div>
    </section>
  );
}
