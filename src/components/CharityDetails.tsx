import { FileText, Heart, Info } from "lucide-react";
import DonateAndTell from "@/components/DonateAndTell";
import DonateLink from "@/components/DonateLink";
import { charityNavigatorUrl } from "@/lib/charityNavigator";
import { filingLabel, filingUrl, formatMoney, headlineMetric, safeUrl } from "@/lib/format";
import { lastFiledYear } from "@/lib/filings";
import { standingNotice } from "@/lib/standing";
import { isPublicCharity, type CharityEntry, type SponsorFigures } from "@/lib/icons";

type CharityInfo = CharityEntry["charity"];

// Financial rows from the latest tax filing
function FigureRows({ c, filed }: { c: SponsorFigures; filed: number | null }) {
  const metric = headlineMetric(c);
  if (!metric) {
    return (
      <div className="px-4 py-2.5 border-b border-[#d4c9b0]">
        <p className="text-[11px] text-[#6b6252] font-sans">US tax filing figures aren&apos;t available for this organization.{filed && ` It last filed for ${filed}.`}</p>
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
          {metric.label}{c.financials_year ? ` · ${c.financials_year}` : ""}
        </span>
        <span className="font-mono text-base font-bold text-[#2c2c2c]">{metric.value}</span>
      </div>
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between px-4 py-2.5 border-b border-[#d4c9b0]">
          <span className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans">{label}</span>
          <span className="font-mono text-sm font-bold text-[#2c2c2c]">{value}</span>
        </div>
      ))}
      {c.financials_year && filed && <LastFiled figures={c.financials_year} filed={filed} small={(c.annual_revenue ?? 0) < SMALL} />}
    </>
  );
}

// Charities taking in $50,000 or less may send the postcard. Figures here are a few years old, so allow for some change.
const SMALL = 250_000;

// Beside old figures, so they don't read as if the charity stopped filing
function LastFiled({ figures, filed, small }: { figures: number; filed: number; small: boolean }) {
  return (
    <div className="px-4 py-2.5 border-b border-[#d4c9b0]">
      <p className="text-[11px] text-[#6b6252] font-sans leading-relaxed">
        {filed > figures ? (
          <>
            <strong>Last filed with the IRS for {filed}.</strong> The latest figures available to us are from {figures}.
            {small && " Charities that usually take in $50,000 or less a year can file a short electronic postcard, which has no figures."}
          </>
        ) : (
          <>The latest tax filing on record is for {filed}.</>
        )}
      </p>
    </div>
  );
}

// Shown above everything else about a charity that lost its tax-exempt status or dissolved
export function StandingNotice({ c }: { c: Pick<CharityInfo, "ein"> }) {
  const notice = standingNotice(c.ein);
  if (!notice) return null;
  return (
    <div role="note" className="flex gap-3 border border-[#b45309] bg-[#fdf3e0] rounded-sm px-4 py-3">
      <Info className="w-5 h-5 shrink-0 text-[#8a3f06]" aria-hidden="true" />
      <div className="text-sm text-[#2c2c2c] font-sans leading-relaxed">
        <p className="font-bold text-[#8a3f06]">{notice.title}</p>
        <p>{notice.text}</p>
      </div>
    </div>
  );
}

// Size and mission, plus who runs the money for a sponsored program
export async function CharityFacts({ c, children }: { c: CharityInfo; children?: React.ReactNode }) {
  const figures = c.fiscal_sponsor ?? c;
  // The notice above already says when one of these last filed
  const filed = standingNotice(figures.ein) ? null : await lastFiledYear(figures);
  return (
    <div className="border border-[#d4c9b0] rounded-sm [&>*:last-child]:border-b-0">
      {c.fiscal_sponsor && (
        <div className="px-4 py-3 border-b border-[#d4c9b0]">
          <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">
            Program of <strong>{c.fiscal_sponsor.name}</strong>, the nonprofit that receives donations on its behalf.
            The figures below cover the sponsor as a whole, not this program.
          </p>
        </div>
      )}
      <FigureRows c={figures} filed={filed} />
      {c.mission_statement && <Fact label="Mission">{c.mission_statement}</Fact>}
      {children}
    </div>
  );
}

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 py-3 border-b border-[#d4c9b0]">
      <p className="text-[11px] uppercase tracking-widest text-[#6b6252] font-sans mb-1">{label}</p>
      <p className="text-sm text-[#2c2c2c] font-sans leading-relaxed">{children}</p>
    </div>
  );
}

// Tax filing and donate buttons, with the Charity Navigator link kept small beneath them
// `iconId` is whose profile this is on, if anyone's. With `donor`, visitors can also tell us about a gift made in that person's honor.
export function CharityActions({ c, iconId, donor }: { c: CharityInfo; iconId?: number; donor?: { to: string; trial: boolean } }) {
  const donate = safeUrl(c.donation_url);
  const filing = filingUrl(c);
  // Many private foundations are funded by the athlete and don't take gifts, so don't invite any without a link
  const closed = !donate && c.entity_type === "990-PF";
  const ratingPage = charityNavigatorUrl(c.ein);
  return (
    <>
      <div className="flex flex-col sm:flex-row gap-3 empty:hidden">
        {filing && c.entity_type && (
          <a href={filing} target="_blank" rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 border border-[#d4c9b0] text-[#6b6252] hover:text-[#2c2c2c] hover:border-[#2c2c2c] text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            {filingLabel(c)}
          </a>
        )}
        {donor && !closed ? (
          <DonateAndTell person={donor.to} charity={c.name} donate={donate ? { href: donate, charityId: c.id, iconId } : null} trial={donor.trial} />
        ) : donate && (
          <DonateLink href={donate} charityId={c.id} iconId={iconId}
            className="flex-1 flex items-center justify-center gap-2 bg-[#4a7c59] hover:bg-[#3a6147] text-white text-[11px] tracking-widest uppercase font-sans py-3 rounded-sm transition-colors duration-200">
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            Donate
          </DonateLink>
        )}
      </div>
      {!donate && (
        <p className="text-xs text-[#6b6252] font-sans">
          {closed
            ? "This is a private foundation, and we haven't found a way for the public to donate to it."
            : "We haven't found a donation page for this organization yet."}
        </p>
      )}
      {ratingPage && (
        <p className="text-[11px] text-[#6b6252] font-sans">
          <a href={ratingPage} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#2c2c2c]">
            See this charity on Charity Navigator
          </a>
        </p>
      )}
    </>
  );
}
