"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CheckCircle2, X, Heart, FileText, UserCheck, Search, RotateCw } from "lucide-react";
import { charityNavigatorUrl } from "@/lib/charityNavigator";
import { isPublicCharity, type Charity, type Icon, type Source, type SponsorFigures } from "@/lib/icons";

const PAGE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return "Not reported";
  if (n < 0) return `-${formatMoney(-n)}`;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toLocaleString()}`;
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
        <p className="text-[11px] text-[#6b6252] font-sans">US tax filing figures aren&apos;t available for this organization.</p>
      </div>
    );
  }
  const rows: [string, string][] = isPublicCharity(c)
    ? [
        ["Total Expenses", formatMoney(c.total_expenses)],
        ["Net Assets", formatMoney(c.net_assets)],
      ]
    : [];
  return (
    <>
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#d4c9b0]">
        <span className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans">
          {metric.label}{c.financials_year ? ` · ${isOldFiling(c.financials_year) ? "last filed " : ""}${c.financials_year}` : ""}
        </span>
        <span className="font-mono text-base font-bold text-[#2c2c2c]">{metric.value}</span>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between px-4 py-2.5 border-b border-[#d4c9b0]">
          <span className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans">{label}</span>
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
    <p className="text-[11px] text-[#6b6252] font-sans">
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
}: {
  icon: Icon;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);

  // Behave as a dialog: hold focus inside, close on Escape, keep the page behind still,
  // and hand focus back afterwards.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panel.current?.focus();

    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const stops = panel.current.querySelectorAll<HTMLElement>("a[href], button");
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      if (e.shiftKey ? at === first || at === panel.current : at === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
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
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-name"
        tabIndex={-1}
        className="relative z-10 flex flex-col bg-[#fdfbf7] w-full max-w-2xl max-h-[90dvh] rounded-sm shadow-2xl outline-none"
        initial={{ scale: 0.95, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 12 }}
        transition={{ duration: 0.3, ease: PAGE_EASE }}
      >
        {/* outside the scrolling area, so it stays in reach on long profiles */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-6 right-6 z-10 p-2 bg-[#fdfbf7] rounded-sm text-[#6b6252] hover:text-[#2c2c2c] transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <div className="overflow-y-auto overscroll-contain">
        <div className="m-4 border border-[#d4c9b0]">
          <div className="m-[3px] border border-[#d4c9b0]">

            {/* header */}
            <div className="border-b border-[#d4c9b0] px-10 py-6 text-center">
              <span className="text-[11px] tracking-widest uppercase text-[#6b6252] font-sans border border-[#d4c9b0] px-2 py-0.5 rounded-sm">
                {iconLabel(icon)}
              </span>
              <div className="mt-3 flex items-center justify-center gap-2">
                <h2
                  id="profile-name"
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
              {icon.charities.map((c) => {
                const donate = safeUrl(c.donation_url);
                const filing = safeUrl(c.propublica_url);
                const ratingPage = charityNavigatorUrl(c.ein);
                return (
                <div key={c.id} className="p-6 space-y-4">
                  {/* charity name */}
                  <h3
                    className="text-xl font-semibold text-[#3a2e1e]"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontStyle: "italic" }}
                  >
                    {c.name}
                      <span className="ml-2 text-[11px] not-italic tracking-widest uppercase text-[#4a7c59] font-sans align-middle">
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
                          Program of <strong>{c.fiscal_sponsor.name}</strong>, the nonprofit that receives donations on its behalf.
                          The figures below cover the sponsor as a whole, not this program.
                        </p>
                      </div>
                    )}
                    <FigureRows c={c.fiscal_sponsor ?? c} />
                    {c.mission_statement && (
                      <div className="px-4 py-3">
                        <p className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-1">Mission</p>
                        <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{c.mission_statement}</p>
                      </div>
                    )}
                    {c.significance && (
                      <div className="px-4 py-3 border-t border-[#d4c9b0]">
                        <p className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-1">How They&apos;re Involved</p>
                        <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{c.significance}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    {filing && c.entity_type && (
                      <a href={filing} target="_blank" rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 border border-[#d4c9b0] text-[#6b6252] hover:text-[#2c2c2c] hover:border-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
                        <FileText className="w-3.5 h-3.5" />
                        {filingLabel(c)}
                      </a>
                    )}
                    {donate && (
                      <a href={donate} target="_blank" rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 bg-[#4a7c59] hover:bg-[#3a6147] text-white text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
                        <Heart className="w-3.5 h-3.5" />
                        Donate
                      </a>
                    )}
                  </div>
                  {!donate && (
                    <p className="text-xs text-[#6b6252] font-sans">We haven&apos;t found a donation page for this organization yet.</p>
                  )}
                  {ratingPage && (
                    <p className="text-[11px] text-[#6b6252] font-sans">
                      <a href={ratingPage} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#2c2c2c]">
                        See this charity on Charity Navigator
                      </a>
                    </p>
                  )}
                  <SourceLinks sources={c.sources} />
                </div>
                );
              })}
            </div>

            {icon.recognitions.length > 0 && (
              <div className="border-t border-[#d4c9b0] p-6">
                <p className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-3">Honored for giving back</p>
                <ul className="space-y-2">
                  {icon.recognitions.map((a) => (
                    <li key={a.id} className="text-sm text-[#2c2c2c] font-sans leading-snug">
                      <span className="font-mono font-bold mr-2">{a.year}</span>
                      {a.recognitions.name}, {a.level}
                      {a.charities && <span className="text-[#6b6252]"> · for {a.charities.name}</span>}
                      <SourceLinks sources={a.sources} />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!icon.claimed && (
              <div className="px-6 pb-6 pt-2">
                <Link
                  href={`/claim?name=${encodeURIComponent(icon.name)}`}
                  className="w-full flex items-center justify-center gap-2 border border-[#d4c9b0] hover:border-[#2c2c2c] text-[#6b6252] hover:text-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Claim This Profile
                </Link>
              </div>
            )}
          </div>
        </div>
        </div>
      </motion.div>
    </motion.div>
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

// Lower case without accents, so "Doncic" finds "Dončić".
function plain(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase();
}

function Directory({ icons, onCardClick }: { icons: Icon[]; onCardClick: (icon: Icon) => void }) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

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

  const categories = Array.from(new Set(icons.map((g) => g.category).filter(Boolean))).sort() as string[];
  const inCategory = icons.filter((g) => !activeCategory || g.category === activeCategory);
  const subcategories = Array.from(new Set(inCategory.map((g) => g.subcategory).filter(Boolean))).sort() as string[];

  const q = plain(search.trim());
  const filtered = inCategory.filter(
    (g) => (!activeFilter || g.subcategory === activeFilter) && (!q || searchable.get(g.id)!.includes(q))
  );

  function reset() {
    setSearch("");
    setActiveCategory(null);
    setActiveFilter(null);
  }

  return (
    <section aria-label="Directory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8 space-y-5">
        <div className="relative max-w-md mx-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b6252]" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search by name, sport, charity or cause"
            placeholder="Search a name, sport or cause"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white border border-[#d4c9b0] rounded-sm pl-10 pr-4 py-2.5 text-base sm:text-sm text-[#2c2c2c] font-sans placeholder-[#7a7060] focus:border-[#2c2c2c] transition-colors"
          />
        </div>

        {categories.length > 1 && (
          <FilterRow
            label="Filter by role"
            options={categories}
            active={activeCategory}
            onChange={(c) => { setActiveCategory(c); setActiveFilter(null); }}
          />
        )}
        {subcategories.length > 0 && (
          <FilterRow label="Filter by sport" options={subcategories} active={activeFilter} onChange={setActiveFilter} />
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
            <IconCard key={icon.id} icon={icon} onClick={() => onCardClick(icon)} />
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Root Component ───────────────────────────────────────────────────────────

export default function FanFunds({ icons }: { icons: Icon[] }) {
  const [selectedIcon, setSelectedIcon] = useState<Icon | null>(null);
  const close = useCallback(() => setSelectedIcon(null), []);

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

      <Directory icons={icons} onCardClick={setSelectedIcon} />

      <AnimatePresence>
        {selectedIcon && <Modal icon={selectedIcon} onClose={close} />}
      </AnimatePresence>
    </MotionConfig>
  );
}
