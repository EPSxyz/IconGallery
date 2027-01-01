// When a charity last filed with the IRS. The database only knows its latest filing with figures, and
// the short electronic postcard (Form 990-N) that small charities send has none, so old figures don't
// mean a charity stopped filing. ProPublica's API carries the IRS's own latest tax period.

import type { SponsorFigures } from "@/lib/icons";
import { isOldFiling } from "@/lib/format";

type Organization = { tax_period?: string | null; affiliation_code?: number | null };
type Filings = { organization?: Organization; filings_with_data?: { tax_prd: number }[]; filings_without_data?: { tax_prd: number }[] };

const SUBORDINATE = 9; // covered by its parent's group return, so its own record looks empty

// The year its latest filing covers, or null if that isn't known. Looked up only where the figures
// are old or missing, and kept for a week. A failure here never takes the page down.
export async function lastFiledYear(c: Pick<SponsorFigures, "ein" | "financials_year">): Promise<number | null> {
  if (!c.ein || (c.financials_year && !isOldFiling(c.financials_year))) return null;
  try {
    const res = await fetch(`https://projects.propublica.org/nonprofits/api/v2/organizations/${Number(c.ein)}.json`, {
      next: { revalidate: 604_800 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) throw new Error(`ProPublica answered ${res.status}`);
    return latestYear((await res.json()) as Filings);
  } catch (err) {
    console.warn(`[filings] No latest filing for ${c.ein}:`, err);
    return null;
  }
}

export function latestYear({ organization, filings_with_data = [], filings_without_data = [] }: Filings): number | null {
  if (organization?.affiliation_code === SUBORDINATE) return null;
  const listed = Number(organization?.tax_period?.slice(0, 4) ?? 0);
  const years = [...filings_with_data, ...filings_without_data].map((f) => Math.floor(f.tax_prd / 100));
  return Math.max(listed, ...years) || null;
}
