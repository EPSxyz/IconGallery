"use client";

import { useState, useEffect, useRef, type MouseEvent } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { CheckCircle2, X, Heart, FileText, UserCheck, Search, ChevronDown, RotateCw } from "lucide-react";
import STATIC_RECORDS_RAW from "@/data/athletes.json";

// ─── Types ────────────────────────────────────────────────────────────────────

type Charity = {
  id: number;
  name: string;
  mission_statement: string | null;
  description: string | null;
  propublica_url: string | null;
  donation_url: string | null;
  entity_type: string | null; // "990" | "990-EZ" | "990-PF" | null (no US filing)
  annual_revenue: number | null;
  total_expenses: number | null;
  grant_expense_ratio: number | null;
  net_assets: number | null;
  financials_year?: number | null;
  image_url: string | null;
  fiscal_sponsor?: SponsorFigures | null;
  relationship_type: string | null; // "Founder" | "Fiscally sponsored program" | "Ambassador" | "Supporter"
  significance: string | null;
  sources: Source[];
};

type Source = { url: string; publisher?: string | null };

type SponsorFigures = Pick<
  Charity,
  "name" | "entity_type" | "annual_revenue" | "total_expenses" | "net_assets" | "grant_expense_ratio" | "financials_year" | "propublica_url"
>;

type Recognition = {
  id: number;
  year: number;
  level: "winner" | "nominee" | "participant";
  sources: Source[];
  recognitions: { name: string };
  charities: { name: string } | null;
};

type Icon = {
  id: number;
  name: string;
  category: string | null;
  subcategory: string | null;
  claimed: boolean;
  image_url: string | null;
  charities: Charity[];
  recognitions: Recognition[];
};

// Shape returned by /api/athletes (Supabase nested read)
type RawIconRow = {
  id: number;
  name: string;
  category: string | null;
  subcategory: string | null;
  claimed: boolean | null;
  image_url: string | null;
  icon_charities: {
    relationship_type: string | null;
    significance: string | null;
    sources: Source[] | null;
    charities: Omit<Charity, "relationship_type" | "significance" | "sources">;
  }[];
  icon_recognitions?: Recognition[];
};

type Page = "directory" | "about" | "claim" | "contact";

const DATA_URL = "/api/athletes";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? null : n;
}

// The icon's own organizations come first; within that, public charities lead.
const RELATIONSHIP_RANK = ["Founder", "Fiscally sponsored program", "Ambassador", "Supporter"];
const FILING_RANK = ["990", "990-EZ", "990-PF"];
function rankIn(list: string[], v: string | null): number {
  const i = list.indexOf(v ?? "");
  return i === -1 ? list.length : i;
}

function isPublicCharity(c: { entity_type: string | null }) {
  return c.entity_type === "990" || c.entity_type === "990-EZ";
}

function sizeValue(c: Charity): number {
  return (c.entity_type === "990-PF" ? c.net_assets : c.annual_revenue) ?? 0;
}

function sortCharities(list: Charity[]): Charity[] {
  return [...list].sort(
    (a, b) =>
      rankIn(RELATIONSHIP_RANK, a.relationship_type) - rankIn(RELATIONSHIP_RANK, b.relationship_type) ||
      rankIn(FILING_RANK, a.entity_type) - rankIn(FILING_RANK, b.entity_type) ||
      sizeValue(b) - sizeValue(a) || a.name.localeCompare(b.name)
  );
}

// The one figure that best shows an organization's size: revenue for public charities,
// net assets for private foundations. Every figure is stored; only the choice lives here.
type Figures = Pick<Charity, "entity_type" | "annual_revenue" | "net_assets">;
function headlineMetric(c: Figures): { label: string; value: string } | null {
  const [label, raw] = isPublicCharity(c)
    ? ["Annual Revenue", c.annual_revenue]
    : c.entity_type === "990-PF"
      ? ["Net Assets", c.net_assets]
      : ["", null];
  return raw === null || raw === undefined ? null : { label: label as string, value: formatMoney(raw) };
}

// Filings run a year or two behind, so only flag ones well past that.
function isOldFiling(year: number): boolean {
  return new Date().getFullYear() - year > 3;
}

function relationshipLabel(c: Charity): string {
  return c.relationship_type === "Fiscally sponsored program" ? "Sponsored program" : c.relationship_type || "Supporter";
}

function iconLabel(icon: Icon): string {
  return icon.subcategory || icon.category || "Icon";
}

function safeUrl(u: string | null | undefined): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null;
}

function filingLabel(c: Pick<Charity, "entity_type">): string {
  return `View ${c.entity_type ?? "990"} Filing`;
}

function buildIcons(rows: RawIconRow[]): Icon[] {
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    subcategory: r.subcategory,
    claimed: !!r.claimed,
    image_url: r.image_url,
    charities: sortCharities(
      (r.icon_charities || []).map((j) => ({
        ...j.charities,
        relationship_type: j.relationship_type,
        significance: j.significance,
        sources: j.sources ?? [],
      }))
    ),
    recognitions: [...(r.icon_recognitions ?? [])].sort((a, b) => b.year - a.year),
  })).filter((icon) => icon.charities.length > 0);
}

// Fallback: map the flat static 990 dataset into the nested Icon shape.
function fallbackIcons(): Icon[] {
  return (STATIC_RECORDS_RAW as Record<string, string>[]).map((r, i) => ({
    id: i + 1,
    name: r.icon_name,
    category: r.icon_source ?? null,
    subcategory: r.icon_subcategory ?? null,
    claimed: false, // the bundled copy's flags were test data
    image_url: r.image_url || null,
    charities: [
      {
        id: i + 1,
        name: r.philanthropy_name,
        mission_statement: r.mission_statement || null,
        description: r.philanthropy_description || null,
        propublica_url: r.propublica_url || null,
        donation_url: r.donation_url || null,
        // the bundled figures are out of date, so the offline copy shows none
        entity_type: null,
        annual_revenue: null,
        total_expenses: null,
        grant_expense_ratio: null,
        net_assets: null,
        image_url: null,
        relationship_type: "Founder",
        significance: null,
        sources: [],
      },
    ],
    recognitions: [],
  }));
}

function formatMoney(raw: number | string | null | undefined): string {
  const n = toNum(raw);
  if (n === null) return "—";
  if (n < 0) return `-${formatMoney(-n)}`;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toLocaleString()}`;
}

function formatRatio(raw: number | null | undefined) {
  const n = toNum(raw);
  if (n === null) return "—";
  return `${Math.round(n * 100)}%`;
}

// How the icon is connected to the charity
function RelationshipBadge({ label }: { label: string }) {
  return (
    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#4a7c59] flex-shrink-0">
      {label}
    </span>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

// Shown only when a person or their team has claimed the profile (icons.claimed)
function ClaimedBadge() {
  return (
    <CheckCircle2 className="w-5 h-5 text-white flex-shrink-0" style={{ fill: "#2e7d32" }} role="img" aria-label="Claimed profile" />
  );
}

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
  onDetails,
}: {
  icon: Icon;
  hidden: boolean;
  onFlip: (e: MouseEvent) => void;
  onDetails: (e: MouseEvent) => void;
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

        {/* footer band — turning the card back and opening the details are separate buttons */}
        <div className="bg-[#3a2e1e] flex items-stretch text-[#c9b98a] text-[10px] leading-none tracking-widest uppercase font-sans">
          <button
            type="button"
            onClick={onFlip}
            aria-label={`Flip card back for ${icon.name}`}
            className="card-button px-3 py-2 pointer-coarse:py-3 border-r border-[#c9b98a]/30 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-card-details
            onClick={onDetails}
            aria-label={`View details for ${icon.name}`}
            className="card-button flex-1 uppercase tracking-widest py-2 pointer-coarse:py-3 hover:text-white transition-colors cursor-pointer"
          >
            Details
          </button>
        </div>
      </div>
    </div>
  );
}

// Icon Card (flip wrapper)
// Mouse: hovering flips the card and a click opens the details.
// Touch: a tap only flips the card; the details open from the button on the back.
// Keyboard: the buttons on each face do the same two jobs.
const FLIP_SECONDS = 0.55;

function IconCard({ icon, onClick }: { icon: Icon; onClick: () => void }) {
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

  function openDetails(e: MouseEvent) {
    e.stopPropagation();
    onClick();
  }

  return (
    <div
      ref={wrapper}
      className="card-wrapper cursor-pointer aspect-[2/3] sm:aspect-[3/4]"
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setFlipped(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setFlipped(false); }}
      onPointerDownCapture={(e) => { lastPointer.current = e.pointerType; }}
      onClickCapture={(e) => {
        // The second tap of a double tap must not land on a button that is still turning into view.
        if (e.timeStamp - lastTouchFlip.current < FLIP_SECONDS * 1000) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => (lastPointer.current === "mouse" ? openDetails(e) : flip(e))}
    >
      <motion.div
        className="card-inner"
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: reduceMotion ? 0 : FLIP_SECONDS, ease: PAGE_EASE }}
      >
        <CardFront icon={icon} hidden={flipped} onFlip={flip} />
        <CardBack icon={icon} hidden={!flipped} onFlip={flip} onDetails={openDetails} />
      </motion.div>
    </div>
  );
}

// Financial rows for the detail view
function FigureRows({ c }: { c: SponsorFigures }) {
  const metric = headlineMetric(c);
  if (!metric) {
    return (
      <div className="px-4 py-2.5 border-b border-[#d4c9b0]">
        <p className="text-[11px] text-[#7a7060] font-sans">No US tax filing available</p>
      </div>
    );
  }
  const rows: [string, string][] = isPublicCharity(c)
    ? [
        ["Total Expenses", formatMoney(c.total_expenses)],
        ["Net Assets", formatMoney(c.net_assets)],
        ...(c.grant_expense_ratio !== null ? [["Grant / Expense Ratio", formatRatio(c.grant_expense_ratio)] as [string, string]] : []),
      ]
    : [];
  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#d4c9b0]">
        <span className="text-[10px] uppercase tracking-widest text-[#7a7060] font-sans">
          {metric.label}{c.financials_year ? ` · ${isOldFiling(c.financials_year) ? "last filed " : ""}${c.financials_year}` : ""}
        </span>
        <span className="font-mono text-base font-bold text-[#2c2c2c]">{metric.value}</span>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between px-4 py-2.5 border-b border-[#d4c9b0]">
          <span className="text-[10px] uppercase tracking-widest text-[#7a7060] font-sans">{label}</span>
          <span className="font-mono text-sm font-bold text-[#2c2c2c]">{value}</span>
        </div>
      ))}
    </>
  );
}

function SourceLinks({ sources }: { sources: Source[] }) {
  const ok = (sources ?? []).filter((x) => safeUrl(x.url));
  if (ok.length === 0) return null;
  return (
    <p className="text-[11px] text-[#7a7060] font-sans">
      Sources:{" "}
      {ok.map((x, i) => (
        <span key={x.url}>
          {i > 0 && ", "}
          <a href={x.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#2c2c2c]">
            {x.publisher || new URL(x.url).hostname}
          </a>
        </span>
      ))}
    </p>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────

function Modal({
  icon,
  onClose,
  onClaim,
}: {
  icon: Icon;
  onClose: () => void;
  onClaim: (name: string) => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div className="absolute inset-0 bg-[#2c2c2c]/50 backdrop-blur-sm" onClick={onClose} />

      <motion.div
        className="relative z-10 bg-[#fdfbf7] w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-sm shadow-2xl"
        initial={{ scale: 0.95, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 12 }}
        transition={{ duration: 0.3, ease: PAGE_EASE }}
      >
        <div className="m-4 border border-[#d4c9b0]">
          <div className="m-[3px] border border-[#d4c9b0]">
            <button
              onClick={onClose}
              className="absolute top-7 right-7 text-[#7a7060] hover:text-[#2c2c2c] transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>

            {/* header */}
            <div className="border-b border-[#d4c9b0] p-6 text-center">
              <span className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans border border-[#d4c9b0] px-2 py-0.5 rounded-sm">
                {iconLabel(icon)}
              </span>
              <div className="mt-3 flex items-center justify-center gap-2">
                <h2
                  className="text-3xl font-bold text-[#2c2c2c]"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {icon.name}
                </h2>
                {icon.claimed && <ClaimedBadge />}
              </div>
            </div>

            {/* one section per charity, sorted top-priority first */}
            <div className="divide-y divide-[#d4c9b0]">
              {icon.charities.map((c, i) => {
                const donate = safeUrl(c.donation_url);
                const filing = safeUrl(c.propublica_url);
                return (
                <div key={c.id} className="p-6 space-y-4">
                  {/* charity name */}
                  <h3
                    className="text-xl font-semibold text-[#3a2e1e]"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontStyle: "italic" }}
                  >
                    {c.name}
                    {icon.charities.length > 1 && (
                      <span className="ml-2 text-[10px] not-italic tracking-widest uppercase text-[#7a7060] font-sans align-middle">
                        #{i + 1}
                      </span>
                    )}
                      <span className="ml-2 text-[10px] not-italic tracking-widest uppercase text-[#4a7c59] font-sans align-middle">
                        {relationshipLabel(c)}
                      </span>
                  </h3>

                  {c.description && (
                    <p className="text-[#2c2c2c] font-sans text-sm leading-relaxed">
                      {c.description}
                    </p>
                  )}

                  <div className="border border-[#d4c9b0] rounded-sm">
                    {c.fiscal_sponsor && (
                      <div className="px-4 py-3 border-b border-[#d4c9b0]">
                        <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">
                          Program of <strong>{c.fiscal_sponsor.name}</strong>, the nonprofit that receives donations for it.
                          The figures below are the sponsor&apos;s, not the program&apos;s.
                        </p>
                      </div>
                    )}
                    <FigureRows c={c.fiscal_sponsor ?? c} />
                    {c.mission_statement && (
                      <div className="px-4 py-3">
                        <p className="text-[10px] uppercase tracking-widest text-[#7a7060] font-sans mb-1">Mission</p>
                        <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{c.mission_statement}</p>
                      </div>
                    )}
                    {c.significance && (
                      <div className="px-4 py-3 border-t border-[#d4c9b0]">
                        <p className="text-[10px] uppercase tracking-widest text-[#7a7060] font-sans mb-1">Involvement</p>
                        <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{c.significance}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    {filing && c.entity_type && (
                      <a href={filing} target="_blank" rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 border border-[#d4c9b0] text-[#7a7060] hover:text-[#2c2c2c] hover:border-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
                        <FileText className="w-3.5 h-3.5" />
                        {filingLabel(c)}
                      </a>
                    )}
                    {donate && (
                      <a href={donate} target="_blank" rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 bg-[#4a7c59] hover:bg-[#3a6147] text-white text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
                        <Heart className="w-3.5 h-3.5" />
                        Donate Now
                      </a>
                    )}
                  </div>
                  <SourceLinks sources={c.sources} />
                </div>
                );
              })}
            </div>

            {icon.recognitions.length > 0 && (
              <div className="border-t border-[#d4c9b0] p-6">
                <p className="text-[10px] uppercase tracking-widest text-[#7a7060] font-sans mb-3">Recognition for giving back</p>
                <ul className="space-y-2">
                  {icon.recognitions.map((a) => (
                    <li key={a.id} className="text-sm text-[#2c2c2c] font-sans leading-snug">
                      <span className="font-mono font-bold mr-2">{a.year}</span>
                      {a.recognitions.name}, {a.level}
                      {a.charities && <span className="text-[#7a7060]"> · for {a.charities.name}</span>}
                      <SourceLinks sources={a.sources} />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!icon.claimed && (
              <div className="px-6 pb-6 pt-2">
                <button
                  onClick={() => onClaim(icon.name)}
                  className="w-full flex items-center justify-center gap-2 border border-[#d4c9b0] hover:border-[#2c2c2c] text-[#7a7060] hover:text-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Claim This Profile
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Directory Page ───────────────────────────────────────────────────────────

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

function FilterRow({
  options,
  active,
  onChange,
}: {
  options: string[];
  active: string | null;
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 justify-center">
      {[null, ...options].map((o) => (
        <button
          key={o ?? "all"}
          aria-pressed={active === o}
          onClick={() => onChange(o === active ? null : o)}
          className={`text-[10px] tracking-widest uppercase font-sans px-3 py-1.5 rounded-sm border transition-colors ${
            active === o
              ? "bg-[#2c2c2c] text-[#fdfbf7] border-[#2c2c2c]"
              : "bg-transparent text-[#7a7060] border-[#d4c9b0] hover:border-[#2c2c2c] hover:text-[#2c2c2c]"
          }`}
        >
          {o ?? "All"}
        </button>
      ))}
    </div>
  );
}

function DirectoryPage({
  icons,
  loading,
  onCardClick,
  onNavigateClaim,
}: {
  icons: Icon[];
  loading: boolean;
  onCardClick: (icon: Icon) => void;
  onNavigateClaim: (name: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const categories = Array.from(new Set(icons.map((g) => g.category).filter(Boolean))).sort() as string[];
  const inCategory = icons.filter((g) => !activeCategory || g.category === activeCategory);
  const subcategories = Array.from(new Set(inCategory.map((g) => g.subcategory).filter(Boolean))).sort() as string[];

  const filtered = inCategory.filter((g) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      g.name.toLowerCase().includes(q) ||
      g.charities.some(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.mission_statement ?? "").toLowerCase().includes(q)
      );
    const matchFilter = !activeFilter || g.subcategory === activeFilter;
    return matchSearch && matchFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* search + filters */}
      <div className="mb-10 space-y-5">
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7a7060]" />
          <input
            type="text"
            placeholder="Search athletes, charities…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-[#d4c9b0] rounded-sm pl-10 pr-4 py-2.5 text-sm text-[#2c2c2c] font-sans placeholder-[#bdb3a0] focus:outline-none focus:border-[#2c2c2c] transition-colors"
          />
        </div>

        {categories.length > 1 && (
          <FilterRow
            options={categories}
            active={activeCategory}
            onChange={(c) => { setActiveCategory(c); setActiveFilter(null); }}
          />
        )}
        {subcategories.length > 0 && (
          <FilterRow options={subcategories} active={activeFilter} onChange={setActiveFilter} />
        )}
      </div>

      {/* grid */}
      {loading ? (
        <div className="text-center py-24 text-[#7a7060] font-sans text-sm tracking-widest uppercase">
          Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-24 text-[#7a7060] font-sans text-sm">
          No results found.
        </div>
      ) : (
        <motion.div
          key={`${search}-${activeCategory}-${activeFilter}`}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {filtered.map((icon) => (
            <motion.div key={icon.id} variants={cardVariants}>
              <IconCard icon={icon} onClick={() => onCardClick(icon)} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

// ─── About Page ───────────────────────────────────────────────────────────────

function AboutPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="border border-[#d4c9b0]">
        <div className="m-[3px] border border-[#d4c9b0] p-10 sm:p-14">
          <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-4">About the Project</p>
          <h2
            className="text-4xl sm:text-5xl font-bold text-[#2c2c2c] leading-tight mb-8"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            We believe impact should be visible.
          </h2>

          <div className="space-y-6 text-[#2c2c2c] font-sans text-base leading-relaxed">
            <p>
              Fan Funds is a curated directory of the charities that athletes, coaches and sports broadcasters champion —
              built to make it easy for fans, journalists, and partners to discover, understand,
              and support the causes that matter to the sports figures they admire.
            </p>
            <p>
              The landscape of athlete giving is vast and often opaque. Foundations are formed,
              campaigns are launched, and meaningful work happens — but it&apos;s rarely surfaced in one
              place. Fan Funds changes that. We aggregate publicly available nonprofit data, verify
              organizational claims, and present each philanthropy in a clear, accessible format.
            </p>
            <p>
              Our data is sourced from public IRS filings, ProPublica Nonprofit Explorer, and
              published reporting, with sources listed on each profile where we have them.
              Profiles claimed by the person or their team carry a green badge.
              If you represent someone listed here and would like to claim or update a profile,
              we invite you to do so.
            </p>

            <div className="border-t border-[#d4c9b0] pt-8 mt-8">
              <p className="text-[#7a7060] text-sm italic mb-6">
                {/* Placeholder — edit this section freely in Git */}
                Fan Funds is an independent project. We are not affiliated with any person,
                team, league, or charity listed in this directory. All information is provided
                for informational purposes only.
              </p>
              <button
                onClick={() => onNavigate("claim")}
                className="inline-flex items-center gap-2 border border-[#2c2c2c] text-[#2c2c2c] hover:bg-[#2c2c2c] hover:text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans px-6 py-3 rounded-sm transition-colors duration-200"
              >
                <UserCheck className="w-4 h-4" />
                Claim a Profile
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Claim Page ───────────────────────────────────────────────────────────────

const RELATIONSHIP_OPTIONS = [
  "Self",
  "Manager",
  "Agent",
  "Publicist",
  "Legal Representative",
  "Foundation Staff",
  "Family Member",
  "Business Associate",
  "Other",
];

function ClaimPage({ prefill, onSuccess }: { prefill: string; onSuccess: () => void }) {
  const [form, setForm] = useState({
    icon_name: prefill,
    relationship: "",
    rep_name: "",
    rep_email: "",
    phone: "",
    verification_url: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // update prefill if it changes
  useEffect(() => {
    setForm((f) => ({ ...f, icon_name: prefill }));
  }, [prefill]);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.icon_name.trim()) e.icon_name = "Required";
    if (!form.relationship) e.relationship = "Required";
    if (!form.rep_email.trim()) e.rep_email = "Required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.rep_email)) e.rep_email = "Invalid email";
    return e;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    console.log("Claim submission:", form);
    setSubmitted(true);
  }

  function field(id: keyof typeof form, label: string, required = false, type = "text") {
    return (
      <div>
        <label className="block text-[10px] uppercase tracking-widest text-[#7a7060] font-sans mb-1.5">
          {label}{required && <span className="text-[#c0392b] ml-0.5">*</span>}
        </label>
        <input
          type={type}
          value={form[id]}
          onChange={(e) => { setForm((f) => ({ ...f, [id]: e.target.value })); setErrors((er) => ({ ...er, [id]: "" })); }}
          className={`w-full bg-white border rounded-sm px-3 py-2.5 text-sm text-[#2c2c2c] font-sans placeholder-[#bdb3a0] focus:outline-none transition-colors ${
            errors[id] ? "border-[#c0392b]" : "border-[#d4c9b0] focus:border-[#2c2c2c]"
          }`}
        />
        {errors[id] && <p className="mt-1 text-[10px] text-[#c0392b] font-sans">{errors[id]}</p>}
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
      <div className="border border-[#d4c9b0]">
        <div className="m-[3px] border border-[#d4c9b0] p-8 sm:p-12">
          <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-3">Claim a Profile</p>
          <h2
            className="text-3xl font-bold text-[#2c2c2c] mb-2"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Is this your profile?
          </h2>
          <p className="text-sm text-[#7a7060] font-sans mb-8">
            Tell us who you are and what needs updating. We&apos;ll confirm your identity, then add a green badge to the profile.
          </p>

          {submitted ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-8"
            >
              <CheckCircle2 className="w-12 h-12 text-[#4a7c59] mx-auto mb-4" />
              <h3
                className="text-xl font-bold text-[#2c2c2c] mb-2"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Request Received
              </h3>
              <p className="text-sm text-[#7a7060] font-sans mb-6">
                Thank you. We&apos;ll review your submission and follow up via email.
              </p>
              <button
                onClick={onSuccess}
                className="text-[11px] tracking-widest uppercase font-sans text-[#7a7060] hover:text-[#2c2c2c] border border-[#d4c9b0] hover:border-[#2c2c2c] px-6 py-2.5 rounded-sm transition-colors"
              >
                Back to Directory
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {field("icon_name", "Icon Name", true)}

              <div>
                <label className="block text-[10px] uppercase tracking-widest text-[#7a7060] font-sans mb-1.5">
                  Relationship to Icon<span className="text-[#c0392b] ml-0.5">*</span>
                </label>
                <div className="relative">
                  <select
                    value={form.relationship}
                    onChange={(e) => { setForm((f) => ({ ...f, relationship: e.target.value })); setErrors((er) => ({ ...er, relationship: "" })); }}
                    className={`w-full appearance-none bg-white border rounded-sm px-3 py-2.5 text-sm text-[#2c2c2c] font-sans focus:outline-none transition-colors pr-8 ${
                      errors.relationship ? "border-[#c0392b]" : "border-[#d4c9b0] focus:border-[#2c2c2c]"
                    }`}
                  >
                    <option value="">Select relationship…</option>
                    {RELATIONSHIP_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7a7060] pointer-events-none" />
                </div>
                {errors.relationship && <p className="mt-1 text-[10px] text-[#c0392b] font-sans">{errors.relationship}</p>}
              </div>

              {field("rep_name", "Representative Name")}
              {field("rep_email", "Representative Email", true, "email")}
              {field("phone", "Phone Number", false, "tel")}
              {field("verification_url", "Verification / Agency Link", false, "url")}

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full bg-[#2c2c2c] hover:bg-[#4a7c59] text-[#fdfbf7] text-[11px] tracking-widest uppercase font-sans py-3.5 rounded-sm transition-colors duration-300"
                >
                  Submit Claim Request
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

function Navbar({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <header className="sticky top-0 z-40 bg-[#fdfbf7] border-b border-[#d4c9b0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
        <button
          onClick={() => onNavigate("directory")}
          className="text-2xl font-bold text-[#2c2c2c] tracking-tight"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Fan Funds
        </button>
      </div>
    </header>
  );
}

// ─── Contact Form ─────────────────────────────────────────────────────────────

function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Required";
    if (!form.email.trim()) errs.email = "Required";
    if (!form.message.trim()) errs.message = "Required";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    console.log("Contact:", form);
    setSubmitted(true);
  }

  function field(key: keyof typeof form, placeholder: string, type = "text") {
    return (
      <div>
        <input
          type={type}
          placeholder={placeholder}
          value={form[key]}
          onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setErrors((er) => ({ ...er, [key]: "" })); }}
          className={`w-full bg-white border rounded-sm px-2.5 py-1.5 text-xs text-[#2c2c2c] font-sans placeholder-[#bdb3a0] focus:outline-none transition-colors ${
            errors[key] ? "border-[#c0392b]" : "border-[#d4c9b0] focus:border-[#2c2c2c]"
          }`}
        />
        {errors[key] && <p className="mt-0.5 text-[9px] text-[#c0392b] font-sans">{errors[key]}</p>}
      </div>
    );
  }

  if (submitted) {
    return (
      <p className="text-[11px] text-[#4a7c59] font-sans">
        Thanks! We&apos;ll be in touch.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2" noValidate>
      {field("name", "Name")}
      {field("email", "Email", "email")}
      <div>
        <textarea
          placeholder="Message"
          value={form.message}
          onChange={(e) => { setForm((f) => ({ ...f, message: e.target.value })); setErrors((er) => ({ ...er, message: "" })); }}
          rows={3}
          className={`w-full bg-white border rounded-sm px-2.5 py-1.5 text-xs text-[#2c2c2c] font-sans placeholder-[#bdb3a0] focus:outline-none transition-colors resize-none ${
            errors.message ? "border-[#c0392b]" : "border-[#d4c9b0] focus:border-[#2c2c2c]"
          }`}
        />
        {errors.message && <p className="mt-0.5 text-[9px] text-[#c0392b] font-sans">{errors.message}</p>}
      </div>
      <button
        type="submit"
        className="w-full bg-[#2c2c2c] hover:bg-[#4a7c59] text-[#fdfbf7] text-[10px] tracking-widest uppercase font-sans py-2 rounded-sm transition-colors duration-300"
      >
        Send
      </button>
    </form>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <footer className="border-t border-[#d4c9b0] bg-[#fdfbf7] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div>
            <p
              className="text-lg font-bold text-[#2c2c2c] mb-2"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Fan Funds
            </p>
            <p className="text-[11px] text-[#7a7060] font-sans leading-relaxed">
              A curated directory of the charities athletes champion. Making
              impact visible, one profile at a time.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-3">Quick Links</p>
            <div className="space-y-2">
              {([
                { label: "Directory", page: "directory" },
                { label: "About Us", page: "about" },
                { label: "Claim a Profile", page: "claim" },
              ] as { label: string; page: Page }[]).map(({ label, page }) => (
                <button
                  key={page}
                  onClick={() => onNavigate(page)}
                  className="block text-[11px] text-[#7a7060] hover:text-[#2c2c2c] font-sans transition-colors"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Data Sources */}
          <div>
            <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-3">Data Sources</p>
            <p className="text-[11px] text-[#7a7060] font-sans leading-relaxed">
              IRS public filings · ProPublica Nonprofit Explorer · Official sites and published reporting
            </p>
          </div>

          {/* Contact Us */}
          <div>
            <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-3">Contact Us</p>
            <ContactForm />
          </div>
        </div>

        <div className="border-t border-[#d4c9b0] mt-10 pt-6 text-center">
          <p className="text-[10px] text-[#bdb3a0] font-sans tracking-wide">
            Fan Funds · Independent project · Not affiliated with any person, team, or organization listed.
          </p>
        </div>
      </div>
    </footer>
  );
}

// ─── Page transition wrapper ──────────────────────────────────────────────────

const PAGE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: PAGE_EASE } },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

// ─── Root Component ───────────────────────────────────────────────────────────

export default function FanFunds() {
  const [currentPage, setCurrentPage] = useState<Page>("directory");
  const [icons, setIcons] = useState<Icon[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIcon, setSelectedIcon] = useState<Icon | null>(null);
  const [claimPrefill, setClaimPrefill] = useState("");

  // fetch data from Supabase (via /api/athletes); fall back to the static 990 set
  useEffect(() => {
    fetch(DATA_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((rows: RawIconRow[]) => {
        const built = Array.isArray(rows) && rows.length > 0 ? buildIcons(rows) : fallbackIcons();
        setIcons(built);
      })
      .catch(() => setIcons(fallbackIcons()))
      .finally(() => setLoading(false));
  }, []);

  function navigate(page: Page) {
    setCurrentPage(page);
    setSelectedIcon(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleClaim(name: string) {
    setClaimPrefill(name);
    setSelectedIcon(null);
    navigate("claim");
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#fdfbf7]">
      <Navbar onNavigate={navigate} />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {currentPage === "directory" && (
            <motion.div key="directory" {...pageVariants}>
              {/* hero */}
              <div className="border-b border-[#d4c9b0] py-12 text-center px-4">
                <p className="text-[10px] tracking-widest uppercase text-[#7a7060] font-sans mb-3">
                  The Charities Your Icons Champion
                </p>
                <h1
                  className="text-4xl sm:text-5xl font-bold text-[#2c2c2c] max-w-2xl mx-auto leading-tight"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  Where Fans Give Back.
                </h1>
                <p className="mt-4 text-sm text-[#7a7060] font-sans max-w-md mx-auto leading-relaxed">
                  Discover and support the charities and causes championed by the names you know.
                </p>
              </div>

              <DirectoryPage
                icons={icons}
                loading={loading}
                onCardClick={setSelectedIcon}
                onNavigateClaim={handleClaim}
              />
            </motion.div>
          )}

          {currentPage === "about" && (
            <motion.div key="about" {...pageVariants}>
              <AboutPage onNavigate={navigate} />
            </motion.div>
          )}

          {currentPage === "claim" && (
            <motion.div key="claim" {...pageVariants}>
              <ClaimPage prefill={claimPrefill} onSuccess={() => navigate("directory")} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Footer onNavigate={navigate} />

      {/* Modal */}
      <AnimatePresence>
        {selectedIcon && (
          <Modal
            icon={selectedIcon}
            onClose={() => setSelectedIcon(null)}
            onClaim={handleClaim}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
