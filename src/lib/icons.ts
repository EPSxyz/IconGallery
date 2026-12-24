// The directory's data: its shape and its order.

export type Charity = {
  id: number;
  name: string;
  ein?: string | null; // US tax ID, 9 digits; not in the bundled snapshot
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

export type Source = { url: string; publisher?: string | null };

export type SponsorFigures = Pick<
  Charity,
  "name" | "entity_type" | "annual_revenue" | "total_expenses" | "net_assets" | "grant_expense_ratio" | "financials_year" | "propublica_url"
>;

export type Recognition = {
  id: number;
  year: number;
  level: "winner" | "nominee" | "participant";
  sources: Source[];
  recognitions: { name: string };
  charities: { name: string } | null;
};

export type Icon = {
  id: number;
  name: string;
  category: string | null;
  subcategory: string | null;
  claimed: boolean;
  image_url: string | null;
  charities: Charity[];
  recognitions: Recognition[];
};

// Shape returned by Supabase's nested read
export type RawIconRow = {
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

export function isPublicCharity(c: { entity_type: string | null }) {
  return c.entity_type === "990" || c.entity_type === "990-EZ";
}

// The icon's own organizations come first; within that, public charities lead.
const RELATIONSHIP_RANK = ["Founder", "Fiscally sponsored program", "Ambassador", "Supporter"];
const FILING_RANK = ["990", "990-EZ", "990-PF"];
function rankIn(list: string[], v: string | null): number {
  const i = list.indexOf(v ?? "");
  return i === -1 ? list.length : i;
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

export function buildIcons(rows: RawIconRow[]): Icon[] {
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
