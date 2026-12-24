"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CheckCircle2, Heart, RotateCw } from "lucide-react";
import SearchBox from "@/components/SearchBox";
import { headlineMetric, iconLabel, isOldFiling, plain, relationshipLabel, safeUrl } from "@/lib/format";
import { useHashFilters } from "@/lib/useHashFilters";
import type { Icon } from "@/lib/icons";

const PAGE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

// How the icon is connected to the charity
function RelationshipBadge({ label }: { label: string }) {
  return (
    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#4a7c59] flex-shrink-0">
      {label}
    </span>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

// Card Front
function CardFront({ icon, hidden, onFlip }: { icon: Icon; hidden: boolean; onFlip: (e: MouseEvent) => void }) {
  return (
    <div inert={hidden} className="card-face card-front rounded-sm h-full flex flex-col bg-[#e8dfc8] border-2 border-[#3a2e1e]">
      <div className="m-[5px] border border-[#3a2e1e] flex-1 min-h-0 flex flex-col">
        {/* header band */}
        <div className="bg-[#3a2e1e] px-2 py-1.5 flex items-center justify-between">
          {icon.claimed ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-white flex-shrink-0" style={{ fill: "#2e7d32" }} role="img" aria-label="Claimed profile" />
          ) : (
            <span className="w-3.5 h-3.5 flex-shrink-0" />
          )}
          <span className="text-[9px] tracking-widest uppercase text-[#c9b98a] font-sans flex-1 text-center mx-1">{iconLabel(icon)}</span>
          <span className="w-3.5 h-3.5 flex-shrink-0" />
        </div>

        {/* card body — icon name always centered, charities listed below */}
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col text-center px-3 max-[374px]:px-2 py-3">
          <div className="my-auto flex flex-col items-center">
            <h3
              className="text-xl max-[374px]:text-base font-bold text-[#2c2c2c] leading-tight"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {icon.name}
            </h3>

            {/* divider */}
            <div className="w-8 border-t border-[#b8a888] my-2.5" />

            {/* philanthropy names — sorted top-priority charity first */}
            <div className="flex flex-col items-center gap-1.5">
              {icon.charities.map((c) => (
                <p
                  key={c.id}
                  className="text-[12px] max-[374px]:text-[11px] font-semibold text-[#4a3e2e] leading-tight"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontStyle: "italic" }}
                >
                  {c.name}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* footer band — flips the card for touch and keyboard; the hint only shows on touch screens */}
        <button
          type="button"
          onClick={onFlip}
          aria-label={`Flip card for ${icon.name}`}
          className="card-button bg-[#3a2e1e] px-2 py-1.5 pointer-coarse:py-2.5 flex items-center justify-center gap-1.5 text-[#c9b98a] text-[10px] leading-none tracking-widest uppercase font-sans cursor-pointer"
        >
          <span className="hidden pointer-coarse:flex items-center gap-1.5">
            <RotateCw className="w-3 h-3" />
            Tap to flip
          </span>
        </button>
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
    <div inert={hidden} className="card-face card-back rounded-sm h-full flex flex-col bg-[#e8dfc8] border-2 border-[#3a2e1e]">
      <div className="m-[5px] border border-[#3a2e1e] flex-1 min-h-0 flex flex-col">
        {/* header band */}
        <div className="bg-[#3a2e1e] px-2 py-1.5">
          <p className="text-center text-[9px] font-bold tracking-widest uppercase text-[#c9b98a] font-sans leading-tight">
            {icon.name}
          </p>
        </div>

        <div className="flex-1 min-h-0 flex flex-col p-3 pointer-coarse:p-2 gap-2 overflow-y-auto">
          {/* one stat box per charity, each with its own size indicator + donate button */}
          {icon.charities.map((c) => {
            const metric = headlineMetric(c);
            return (
              <div key={c.id} className="border border-[#3a2e1e] p-2 bg-[#d6c9a8]">
                <div className="flex items-baseline justify-between mb-1 gap-2">
                  <p className="text-[9px] font-semibold text-[#3a2e1e] font-sans leading-tight line-clamp-1 flex-1"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontStyle: "italic" }}>
                    {c.name}
                  </p>
                  {metric && (
                    <span className="font-mono text-[10px] font-bold text-[#2c2c2c] flex-shrink-0">{metric.value}</span>
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <RelationshipBadge label={relationshipLabel(c)} />
                  {metric && (
                    <span className="text-[8px] uppercase tracking-wider text-[#4a3e2e] font-sans">
                      {metric.label}{c.financials_year && isOldFiling(c.financials_year) ? ` · ${c.financials_year}` : ""}
                    </span>
                  )}
                </div>
                {c.fiscal_sponsor && (
                  <p className="text-[9px] text-[#4a3e2e] font-sans leading-snug mt-0.5">Program of {c.fiscal_sponsor.name}</p>
                )}
                {single && c.mission_statement && (
                  <>
                    <div className="border-t border-[#b8a888] my-1.5" />
                    <p className="text-[10px] text-[#4a3e2e] font-sans leading-relaxed line-clamp-3">
                      {c.mission_statement}
                    </p>
                  </>
                )}
                {/* donate button — only when this charity has a donation url */}
                {safeUrl(c.donation_url) && (
                  <a
                    href={safeUrl(c.donation_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 bg-[#3a2e1e] hover:bg-[#4a7c59] text-[#c9b98a] text-[10px] tracking-widest uppercase font-sans py-1.5 transition-colors duration-300"
                  >
                    <Heart className="w-3 h-3" />
                    Donate
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {/* footer band — turning the card back and opening the profile are separate controls */}
        <div className="bg-[#3a2e1e] flex items-stretch text-[#c9b98a] text-[10px] leading-none tracking-widest uppercase font-sans">
          <button
            type="button"
            onClick={onFlip}
            aria-label={`Flip card back for ${icon.name}`}
            className="card-button px-3 py-2 pointer-coarse:py-3 border-r border-[#c9b98a]/30 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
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
    </div>
  );
}

// Icon Card (flip wrapper)
// Mouse: hovering flips the card and a click opens the profile page.
// Touch: a tap only flips the card; the profile opens from the link on the back.
// Keyboard: the controls on each face do the same two jobs.
const FLIP_SECONDS = 0.55;

function IconCard({ icon }: { icon: Icon }) {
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
      className="card-wrapper cursor-pointer aspect-[2/3] sm:aspect-[3/4]"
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
        <CardFront icon={icon} hidden={flipped} onFlip={flip} />
        <CardBack icon={icon} hidden={!flipped} onFlip={flip} />
      </motion.div>
    </div>
  );
}

// ─── Directory ────────────────────────────────────────────────────────────────

function FilterRow({
  label,
  options,
  active,
  onChange,
}: {
  label: string;
  options: string[];
  active: string | null;
  onChange: (v: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2 justify-center">
      {[null, ...options].map((o) => (
        <button
          key={o ?? "all"}
          aria-pressed={active === o}
          onClick={() => onChange(o === active ? null : o)}
          className={`text-[11px] tracking-widest uppercase font-sans px-3 py-2 rounded-sm border transition-colors ${
            active === o
              ? "bg-[#2c2c2c] text-[#fdfbf7] border-[#2c2c2c]"
              : "bg-transparent text-[#6b6252] border-[#d4c9b0] hover:border-[#2c2c2c] hover:text-[#2c2c2c]"
          }`}
        >
          {o ?? "All"}
        </button>
      ))}
    </div>
  );
}

function Directory({ icons }: { icons: Icon[] }) {
  const [filters, setFilters] = useHashFilters();
  const search = filters.q ?? "";

  const searchable = useMemo(
    () =>
      new Map(
        icons.map((g) => [
          g.id,
          plain([g.name, g.subcategory, ...g.charities.flatMap((c) => [c.name, c.mission_statement])].filter(Boolean).join(" \n ")),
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

  const q = plain(search.trim());
  const filtered = inCategory.filter(
    (g) => (!activeFilter || g.subcategory === activeFilter) && (!q || searchable.get(g.id)!.includes(q))
  );

  const reset = () => setFilters({ q: null, role: null, sport: null });

  return (
    <section aria-label="Directory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8 space-y-5">
        <SearchBox
          label="Search by name, sport, charity or cause"
          placeholder="Search a name, sport or cause"
          value={search}
          onChange={(q) => setFilters({ q })}
        />

        {categories.length > 1 && (
          <FilterRow
            label="Filter by role"
            options={categories}
            active={activeCategory}
            onChange={(role) => setFilters({ role, sport: null })}
          />
        )}
        {subcategories.length > 0 && (
          <FilterRow label="Filter by sport" options={subcategories} active={activeFilter} onChange={(sport) => setFilters({ sport })} />
        )}
        <p role="status" className="text-center text-xs text-[#6b6252] font-sans">
          {filtered.length === icons.length
            ? `${icons.length} profiles`
            : `Showing ${filtered.length} of ${icons.length} profiles`}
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {filtered.map((icon) => (
            <IconCard key={icon.id} icon={icon} />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Root Component ───────────────────────────────────────────────────────────

export default function FanFunds({ icons }: { icons: Icon[] }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="border-b border-[#d4c9b0] py-12 text-center px-4">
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
        </p>
      </div>

      <Directory icons={icons} />
    </MotionConfig>
  );
}
