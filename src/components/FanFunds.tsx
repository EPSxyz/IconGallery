"use client";

import { useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CheckCircle2, ChevronDown, Heart, RotateCw, SlidersHorizontal } from "lucide-react";
import DonateLink from "@/components/DonateLink";
import SearchBox from "@/components/SearchBox";
import SportArt, { SportArtDefs } from "@/components/SportArt";
import { CAUSES } from "@/lib/causes";
import { headlineMetric, iconLabel, isOldFiling, plain, relationshipLabel, safeUrl } from "@/lib/format";
import { useBatches } from "@/lib/useBatches";
import { useHashFilters } from "@/lib/useHashFilters";
import type { Icon } from "@/lib/icons";
import { SERIF } from "@/lib/site";
import { hasDrawing, sportStyle } from "@/lib/sports";

const PAGE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

// ─── Sub-components ───────────────────────────────────────────────────────────

const CARD = "card-face rounded-md h-full flex flex-col bg-[#e8dfc8] border-2 border-[#3a2e1e] p-[5px]";

// Card Front
function CardFront({ icon, tag, hidden, onFlip }: { icon: Icon; tag?: string | null; hidden: boolean; onFlip: (e: MouseEvent) => void }) {
  const sport = iconLabel(icon);
  // The drawing says which sport it is, so words appear only when they add something.
  const label = tag ?? (hasDrawing(sport) ? null : sport);
  const [main, ...others] = icon.charities;
  return (
    <div inert={hidden} className={`${CARD} card-front`}>
      {/* the sport's color and drawing */}
      <div className="relative overflow-hidden h-[38%] max-sm:h-[33%] flex-shrink-0" style={{ background: sportStyle(sport).color }}>
        <SportArt sport={sport} className="absolute h-[142%] aspect-square -top-[16%] -right-[12%]" />
        {!label && <span className="sr-only">{sport}</span>}
        {(label || icon.claimed) && (
          <span className="absolute left-0 bottom-0 flex items-center gap-1.5 bg-[#3a2e1e] text-[#e8dfc8] text-[13px] max-[374px]:text-xs leading-none font-medium font-sans px-2.5 py-[7px]">
            {label}
            {icon.claimed && (
              <CheckCircle2 className="w-3.5 h-3.5 text-white flex-shrink-0" style={{ fill: "#2e7d32" }} role="img" aria-label="Claimed profile" />
            )}
          </span>
        )}
        {/* flips the card for touch and keyboard; a mouse does it by hovering */}
        <button
          type="button"
          onClick={onFlip}
          aria-label={`Flip card for ${icon.name}`}
          className="card-button absolute top-0 right-0 w-11 h-11 flex items-start justify-end cursor-pointer opacity-0 focus-visible:opacity-100 pointer-coarse:opacity-100"
        >
          <span className="bg-[#3a2e1e] text-[#e8dfc8] p-1.5"><RotateCw className="w-3.5 h-3.5" aria-hidden="true" /></span>
        </button>
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-2.5 pt-3 pb-1.5 max-[374px]:px-1.5">
        <h3 className="text-xl max-sm:text-lg max-[374px]:text-base font-bold text-[#2c2c2c] leading-[1.12] break-words" style={SERIF}>
          {icon.name}
        </h3>
        <p className="mt-1.5 text-sm max-[374px]:text-[13px] font-semibold italic text-[#4a3e2e] leading-[1.25] line-clamp-3 max-[374px]:line-clamp-2" style={SERIF}>
          {main.name}
        </p>
        {/* how they are connected to that charity, and how many more they support */}
        <p className="mt-auto pt-1.5 flex flex-wrap justify-between gap-x-2 text-[13px] max-[374px]:text-xs leading-snug font-sans">
          <span className="font-semibold text-[#34593f]">{relationshipLabel(main)}</span>
          {others.length > 0 && <span className="text-[#5f5646]">+{others.length} more</span>}
        </p>
      </div>
    </div>
  );
}

// Card Back
function CardBack({
  icon,
  hidden,
  onFlip,
}: {
  icon: Icon;
  hidden: boolean;
  onFlip: (e: MouseEvent) => void;
}) {
  const single = icon.charities.length === 1;
  return (
    <div inert={hidden} className={`${CARD} card-back`}>
      <p className="bg-[#3a2e1e] text-[#e8dfc8] text-center text-[13px] font-semibold font-sans leading-tight px-2 py-1.5">
        {icon.name}
      </p>

      <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto px-2 py-2.5">
        {/* one entry per charity, each with its own size and donate button */}
        {icon.charities.map((c) => {
          const metric = headlineMetric(c);
          const donate = safeUrl(c.donation_url);
          return (
            <div key={c.id} className="font-sans text-xs leading-snug text-[#4a3e2e] not-first:border-t border-[#b8a888] not-first:pt-3">
              <p className="text-sm font-bold text-[#2c2c2c] leading-tight" style={SERIF}>{c.name}</p>
              <p className="mt-1 font-semibold text-[#34593f]">{relationshipLabel(c)}</p>
              {c.fiscal_sponsor && <p className="mt-0.5">Program of {c.fiscal_sponsor.name}</p>}
              {metric && (
                <p className="mt-0.5">
                  <strong className="text-[#2c2c2c]">{metric.value}</strong> {metric.label.toLowerCase()}
                  {c.financials_year && isOldFiling(c.financials_year) ? `, ${c.financials_year}` : ""}
                </p>
              )}
              {single && c.mission_statement && <p className="mt-1.5 line-clamp-4 max-sm:hidden">{c.mission_statement}</p>}
              {/* donate button — only when this charity has a donation url */}
              {donate && (
                <DonateLink
                  href={donate}
                  charityId={c.id}
                  iconId={icon.id}
                  onClick={(e) => e.stopPropagation()}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 rounded-sm bg-[#3f6b4c] hover:bg-[#34593f] text-white text-[13px] font-semibold py-1.5 pointer-coarse:py-2.5 transition-colors duration-300"
                >
                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                  Donate
                </DonateLink>
              )}
            </div>
          );
        })}
      </div>

      {/* footer band — turning the card back and opening the profile are separate controls */}
      <div className="bg-[#3a2e1e] flex items-stretch text-[#e8dfc8] text-[13px] font-medium leading-none font-sans">
        <button
          type="button"
          onClick={onFlip}
          aria-label={`Flip card back for ${icon.name}`}
          className="card-button px-3 py-2 pointer-coarse:py-3 border-r border-[#e8dfc8]/30 hover:text-white transition-colors cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <Link
          href={`/profiles/${icon.slug}`}
          prefetch={false}
          data-card-details
          onClick={(e) => e.stopPropagation()}
          aria-label={`View details for ${icon.name}`}
          className="card-button flex-1 text-center py-2 pointer-coarse:py-3 hover:text-white transition-colors"
        >
          Details
        </Link>
      </div>
    </div>
  );
}

// Icon Card (flip wrapper)
// Mouse: hovering flips the card and a click opens the profile page.
// Touch: a tap only flips the card; the profile opens from the link on the back.
// Keyboard: the controls on each face do the same two jobs.
const FLIP_SECONDS = 0.55;

// `tag` is a label for the front, such as "Quarterback" in the featured section.
export function IconCard({ icon, tag }: { icon: Icon; tag?: string | null }) {
  const router = useRouter();
  const href = `/profiles/${icon.slug}`;
  const [flipped, setFlipped] = useState(false);
  const reduceMotion = useReducedMotion();
  const wrapper = useRef<HTMLDivElement>(null);
  const lastPointer = useRef("mouse");
  const lastTouchFlip = useRef(-Infinity);

  // Phones have no hover to turn a card back, so flipping another card does it.
  useEffect(() => {
    if (!flipped) return;
    const onDocumentClick = (e: globalThis.MouseEvent) => {
      const card = (e.target as Element).closest(".card-wrapper");
      if (card && card !== wrapper.current) setFlipped(false);
    };
    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [flipped]);

  function flip(e: MouseEvent) {
    e.stopPropagation();
    lastTouchFlip.current = lastPointer.current === "mouse" ? -Infinity : e.timeStamp;
    setFlipped(!flipped);
    // A keyboard press has no click count: keep focus on the face now showing.
    if (e.detail === 0) {
      const next = flipped ? ".card-front .card-button" : "[data-card-details]";
      requestAnimationFrame(() => wrapper.current?.querySelector<HTMLElement>(next)?.focus({ preventScroll: true }));
    }
  }

  function openProfile(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) window.open(href, "_blank");
    else router.push(href);
  }

  return (
    <div
      ref={wrapper}
      className="card-wrapper cursor-pointer aspect-[2/3] max-[374px]:aspect-[4/7] sm:aspect-[3/4]"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { setFlipped(true); router.prefetch(href); } }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setFlipped(false); }}
      onPointerDownCapture={(e) => { lastPointer.current = e.pointerType; }}
      onClickCapture={(e) => {
        // The second tap of a double tap must not land on a button that is still turning into view.
        if (e.timeStamp - lastTouchFlip.current < FLIP_SECONDS * 1000) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => (lastPointer.current === "mouse" ? openProfile(e) : flip(e))}
    >
      <motion.div
        className="card-inner"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: reduceMotion ? 0 : FLIP_SECONDS, ease: PAGE_EASE }}
      >
        <CardFront icon={icon} tag={tag} hidden={flipped} onFlip={flip} />
        <CardBack icon={icon} hidden={!flipped} onFlip={flip} />
      </motion.div>
    </div>
  );
}

// ─── Directory ────────────────────────────────────────────────────────────────

function FilterSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const id = useId();
  return (
    <div className="sm:w-52">
      <label htmlFor={id} className="block text-sm font-semibold text-[#4a3e2e] font-sans mb-1">{label}</label>
      <div className="relative">
        <select
          id={id}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
          className={`w-full appearance-none rounded-sm border pl-3 pr-8 py-2.5 text-base sm:text-sm font-sans cursor-pointer transition-colors ${
            value ? "bg-[#e8dfc8] border-[#3a2e1e] text-[#2c2c2c] font-semibold" : "bg-white border-[#d4c9b0] hover:border-[#2c2c2c] text-[#2c2c2c]"
          }`}
        >
          <option value="">All</option>
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6252] pointer-events-none" aria-hidden="true" />
      </div>
    </div>
  );
}

function Directory({ icons }: { icons: Icon[] }) {
  const [filters, setFilters] = useHashFilters();
  const search = filters.q ?? "";
  const [showFilters, setShowFilters] = useState(false); // phones only; wider screens always show them

  const searchable = useMemo(
    () =>
      new Map(
        icons.map((g) => [
          g.id,
          plain([g.name, g.subcategory, ...g.charities.flatMap((c) => [c.name, c.mission_statement, ...c.causes])].filter(Boolean).join(" \n ")),
        ])
      ),
    [icons]
  );

  // Values in a shared address may no longer exist, so only known ones count.
  const known = (value: string | null | undefined, options: string[]) => (value && options.includes(value) ? value : null);
  const categories = Array.from(new Set(icons.map((g) => g.category).filter(Boolean))).sort() as string[];
  const activeCategory = known(filters.role, categories);
  const inCategory = icons.filter((g) => !activeCategory || g.category === activeCategory);
  const subcategories = Array.from(new Set(inCategory.map((g) => g.subcategory).filter(Boolean))).sort() as string[];
  const activeFilter = known(filters.sport, subcategories);

  const causes = CAUSES.filter((cause) => icons.some((g) => g.charities.some((c) => c.causes.includes(cause))));
  const activeCause = known(filters.cause, causes);
  const activeCount = [activeCategory, activeFilter, activeCause].filter(Boolean).length;

  const q = plain(search.trim());
  const filtered = inCategory.filter(
    (g) =>
      (!activeFilter || g.subcategory === activeFilter) &&
      (!activeCause || g.charities.some((c) => c.causes.includes(activeCause))) &&
      (!q || searchable.get(g.id)!.includes(q))
  );

  // Everyone is searched and filtered; only the cards near the screen are drawn.
  const { shown, ask, showMore, end } = useBatches(filtered.length, JSON.stringify([activeCategory, activeFilter, activeCause, q]));
  const grid = useRef<HTMLDivElement>(null);
  function showMoreByHand() {
    flushSync(showMore);
    // carry on from the first new card, for people using a keyboard
    grid.current?.children[shown]?.querySelector<HTMLElement>(".card-button")?.focus({ preventScroll: true });
  }

  const sports = Array.from(new Set(icons.map(iconLabel)));

  const reset = () => setFilters({ q: null, role: null, sport: null, cause: null });

  return (
    <section id="directory" aria-label="Directory" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
      <SportArtDefs sports={sports} />
      <div className="mb-5 sm:mb-8 space-y-3 sm:space-y-5">
        <SearchBox
          label="Search by name, sport, charity or cause"
          placeholder="Search a name, sport or cause"
          value={search}
          onChange={(q) => setFilters({ q })}
        />

        <div className="max-w-md sm:max-w-none mx-auto">
          <button
            type="button"
            aria-expanded={showFilters}
            aria-controls="directory-filters"
            onClick={() => setShowFilters(!showFilters)}
            className="sm:hidden w-full flex items-center justify-center gap-2 border border-[#2c2c2c] rounded-sm py-2.5 text-base text-[#2c2c2c] font-sans cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            {activeCount ? `Filters (${activeCount})` : "Filter by sport or cause"}
          </button>
          <div
            id="directory-filters"
            className={`${showFilters ? "grid" : "hidden"} gap-3 pt-3 sm:pt-0 sm:flex sm:justify-center sm:gap-4`}
          >
            <FilterSelect label="Sport" options={subcategories} value={activeFilter} onChange={(sport) => setFilters({ sport })} />
            <FilterSelect label="Cause" options={causes} value={activeCause} onChange={(cause) => setFilters({ cause })} />
            {categories.length > 1 && (
              <FilterSelect label="Role" options={categories} value={activeCategory} onChange={(role) => setFilters({ role, sport: null })} />
            )}
          </div>
        </div>
        <p role="status" className="text-center text-sm text-[#6b6252] font-sans">
          {filtered.length === icons.length ? `${icons.length} profiles` : `Showing ${filtered.length} of ${icons.length} profiles`}
          {filtered.length > 0 && activeCount > 0 && (
            <>
              {" "}
              <button type="button" onClick={reset} className="ml-2 py-1 underline underline-offset-2 hover:text-[#2c2c2c] cursor-pointer">
                Show everyone
              </button>
            </>
          )}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 font-sans">
          <p className="text-base text-[#2c2c2c]">We couldn&apos;t find a match.</p>
          <p className="mt-2 text-sm text-[#6b6252]">
            Try another name, sport or cause. If someone is missing, tell us using the form below.
          </p>
          <button
            onClick={reset}
            className="mt-6 border border-[#d4c9b0] hover:border-[#2c2c2c] text-[#6b6252] hover:text-[#2c2c2c] text-[11px] tracking-widest uppercase px-6 py-3 rounded-sm transition-colors"
          >
            Show Everyone
          </button>
        </div>
      ) : (
        <>
          <div ref={grid} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
            {filtered.slice(0, shown).map((icon) => (
              <IconCard key={icon.id} icon={icon} />
            ))}
          </div>
          <div ref={end} />
          {ask && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={showMoreByHand}
                className="border border-[#3a2e1e] hover:bg-[#3a2e1e] hover:text-[#fdfbf7] text-[#2c2c2c] text-base font-semibold font-sans px-8 py-3 rounded-sm transition-colors cursor-pointer"
              >
                Show more ({filtered.length - shown} left)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ─── Root Component ───────────────────────────────────────────────────────────

export default function FanFunds({ icons, featured }: { icons: Icon[]; featured?: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="border-b border-[#d4c9b0] py-7 sm:py-12 text-center px-4">
        <p className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans mb-3">
          The Charities Your Favorite Athletes Champion
        </p>
        <h1
          className="text-4xl sm:text-5xl font-bold text-[#2c2c2c] max-w-2xl mx-auto leading-tight"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Where Fans Give Back
        </h1>
        <p className="mt-4 text-base text-[#6b6252] font-sans max-w-lg mx-auto leading-relaxed">
          Find out which causes your favorite athletes, coaches and broadcasters care about, and how you can support them too.
          If one of them won you your fantasy league or saved your bracket, this is a way to say thank you.
        </p>
      </div>

      {featured}

      <Directory icons={icons} />
    </MotionConfig>
  );
}
