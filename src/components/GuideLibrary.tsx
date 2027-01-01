"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import { searchGuides } from "@/lib/guideSearch";
import { guideMonth, guidePath, TOPICS, type GuideSummary } from "@/lib/resources";
import { SERIF } from "@/lib/site";
import { useBatches } from "@/lib/useBatches";
import { useHashFilters } from "@/lib/useHashFilters";

const HEADING = "text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-4";

export default function GuideLibrary({ guides, featured }: { guides: GuideSummary[]; featured: string[] }) {
  const [filters, setFilters] = useHashFilters();
  const search = filters.q ?? "";
  const topics = TOPICS.filter((t) => guides.some((g) => g.topic === t));
  const topic = topics.find((t) => t === filters.topic) ?? null;
  const browsing = !search.trim() && !topic;

  // Guides that stay at the top are left out of the list below them, and take their place in it during a search.
  const start = browsing ? featured.flatMap((slug) => guides.find((g) => g.slug === slug) ?? []) : [];
  const list = browsing
    ? guides.filter((g) => !featured.includes(g.slug))
    : searchGuides(guides.filter((g) => !topic || g.topic === topic), search);

  const { shown, ask, showMore, end } = useBatches(list.length, JSON.stringify([topic, search.trim()]));
  const rows = useRef<HTMLUListElement>(null);
  function showMoreByHand() {
    flushSync(showMore);
    rows.current?.children[shown]?.querySelector("a")?.focus({ preventScroll: true }); // carry on from the first new one
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <search className="block space-y-5">
        <SearchBox
          label="Search the guides"
          placeholder="Search a topic, such as tax deductions"
          value={search}
          onChange={(q) => setFilters({ q })}
        />
        {topics.length > 1 && (
          <div role="group" aria-label="Topics" className="flex flex-wrap justify-center gap-2">
            {[null, ...topics].map((t) => (
              <button
                key={t ?? "all"}
                type="button"
                aria-pressed={t === topic}
                onClick={() => setFilters({ topic: t })}
                className="min-h-11 px-4 rounded-sm border border-[#d4c9b0] text-sm font-sans text-[#5f5646] hover:border-[#2c2c2c] aria-pressed:bg-[#3a2e1e] aria-pressed:border-[#3a2e1e] aria-pressed:text-[#fdfbf7] transition-colors cursor-pointer"
              >
                {t ?? "All Topics"}
              </button>
            ))}
          </div>
        )}
        <p role="status" className="text-center text-xs text-[#6b6252] font-sans empty:hidden">
          {!browsing && `${list.length} ${list.length === 1 ? "guide" : "guides"}`}
        </p>
      </search>

      {start.length > 0 && (
        <section aria-labelledby="start-here">
          <h2 id="start-here" className={HEADING}>Start Here</h2>
          <ul className={`grid gap-5 ${start.length > 1 ? "md:grid-cols-2" : ""}`}>
            {start.map((g) => (
              <li key={g.slug} className="relative flex flex-col border-2 border-[#3a2e1e] bg-[#f4edda] hover:bg-[#efe5cb] rounded-sm p-6 sm:p-8 transition-colors">
                <Meta guide={g} />
                <h3 className="mt-2 text-2xl font-bold text-[#2c2c2c] leading-snug" style={SERIF}><CardLink guide={g} /></h3>
                <p className="mt-3 mb-5 text-base text-[#4a3e2e] font-sans leading-relaxed">{g.description}</p>
                <p aria-hidden="true" className="mt-auto text-sm font-sans font-semibold text-[#3f6b4c]">Read the guide</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {list.length > 0 && (
        <section aria-labelledby="guide-list">
          <h2 id="guide-list" className={HEADING}>{browsing ? "More Guides" : topic && !search.trim() ? topic : "Results"}</h2>
          <ul ref={rows} className="border-t border-[#d4c9b0]">
            {list.slice(0, shown).map((g) => (
              <li key={g.slug} className="relative border-b border-[#d4c9b0] py-5 group">
                <Meta guide={g} />
                <h3 className="mt-1 text-lg font-bold text-[#2c2c2c] leading-snug group-hover:underline underline-offset-4" style={SERIF}><CardLink guide={g} /></h3>
                <p className="mt-1 text-sm text-[#4a3e2e] font-sans leading-relaxed">{g.description}</p>
              </li>
            ))}
          </ul>
          <div ref={end} />
          {ask && (
            <button type="button" onClick={showMoreByHand} className="mt-6 mx-auto block min-h-11 px-6 border border-[#2c2c2c] rounded-sm text-sm font-sans text-[#2c2c2c] hover:bg-[#2c2c2c] hover:text-[#fdfbf7] transition-colors cursor-pointer">
              Show more
            </button>
          )}
        </section>
      )}

      {!browsing && list.length === 0 && (
        <p className="text-center py-10 font-sans text-base text-[#2c2c2c]">
          We don&apos;t have a guide on that yet. Try another word, or{" "}
          <a href="#get-in-touch" className="text-[#3f6b4c] underline underline-offset-2 hover:text-[#2c2c2c]">suggest a topic</a>.
        </p>
      )}
    </div>
  );
}

function Meta({ guide }: { guide: GuideSummary }) {
  return <p className="text-xs text-[#6b6252] font-sans">{guide.topic} · Updated {guideMonth(guide.updated)}</p>;
}

// Covers its whole card or row, so a tap anywhere on it opens the guide
function CardLink({ guide }: { guide: GuideSummary }) {
  return <Link href={guidePath(guide)} prefetch={false} className="after:absolute after:inset-0">{guide.title}</Link>;
}
