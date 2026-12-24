// The directory's data: its shape and its order.

import { causesOf } from "@/lib/causes";

export type Charity = {
  id: number;
  slug: string; // its address: /charities/<slug>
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
  causes: string[]; // see causes.ts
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
  slug: string; // their address: /profiles/<slug>
  name: string;
  category: string | null;
  subcategory: string | null;
  claimed: boolean;
  image_url: string | null;
  charities: Charity[];
  recognitions: Recognition[];
};

// Cards show little of an entry. Blanking the rest keeps the home page light.
const NOT_ON_CARDS = { description: null, significance: null, propublica_url: null, ein: null, sources: [] };

export function toCard(icon: Icon): Icon {
  return { ...icon, recognitions: [], charities: icon.charities.map((c) => ({ ...c, ...NOT_ON_CARDS })) };
}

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
    charities: Omit<Charity, "slug" | "relationship_type" | "significance" | "sources" | "causes">;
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

// "Luka Dončić" becomes "luka-doncic", and "Boys & Girls Clubs" becomes "boys-and-girls-clubs".
const PLAIN_LETTERS: Record<string, string> = { ø: "o", ł: "l", đ: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i" };
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f.'’‘]/g, "")
    .replace(/[øłđßæœı]/g, (c) => PLAIN_LETTERS[c])
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// One address per id. If two names match, the one added first keeps the plain address.
function assignSlugs(items: { id: number; name: string }[]): Map<number, string> {
  const slugs = new Map<number, string>();
  const taken = new Set<string>();
  for (const { id, name } of [...items].sort((a, b) => a.id - b.id)) {
    if (slugs.has(id)) continue;
    const base = slugify(name);
    const slug = !base || taken.has(base) ? `${base || "entry"}-${id}` : base;
    taken.add(slug);
    slugs.set(id, slug);
  }
  return slugs;
}

export function buildIcons(rows: RawIconRow[]): Icon[] {
  const iconSlugs = assignSlugs(rows);
  const charitySlugs = assignSlugs(rows.flatMap((r) => (r.icon_charities || []).map((j) => j.charities)));
  return rows.map((r) => ({
    id: r.id,
    slug: iconSlugs.get(r.id)!,
    name: r.name,
    category: r.category,
    subcategory: r.subcategory,
    claimed: !!r.claimed,
    image_url: r.image_url,
    charities: sortCharities(
      (r.icon_charities || []).map((j) => ({
        ...j.charities,
        slug: charitySlugs.get(j.charities.id)!,
        relationship_type: j.relationship_type,
        significance: j.significance,
        sources: j.sources ?? [],
        causes: causesOf(j.charities),
      }))
    ),
    recognitions: [...(r.icon_recognitions ?? [])].sort((a, b) => b.year - a.year),
  })).filter((icon) => icon.charities.length > 0);
}

// ─── Charities ────────────────────────────────────────────────────────────────

export type Supporter = Pick<Charity, "relationship_type" | "significance" | "sources"> & { icon: Icon };
export type CharityEntry = {
  charity: Omit<Charity, "relationship_type" | "significance" | "sources">;
  supporters: Supporter[]; // founders first, then by name
};

const sortName = (name: string) => name.replace(/^the /i, "");

// The same data seen from the charity's side, in alphabetical order.
export function buildCharities(icons: Icon[]): CharityEntry[] {
  const entries = new Map<number, CharityEntry>();
  for (const icon of icons) {
    for (const { relationship_type, significance, sources, ...charity } of icon.charities) {
      const entry = entries.get(charity.id) ?? { charity, supporters: [] };
      entry.supporters.push({ icon, relationship_type, significance, sources });
      entries.set(charity.id, entry);
    }
  }
  for (const { supporters } of entries.values()) {
    supporters.sort(
      (a, b) =>
        rankIn(RELATIONSHIP_RANK, a.relationship_type) - rankIn(RELATIONSHIP_RANK, b.relationship_type) ||
        a.icon.name.localeCompare(b.icon.name)
    );
  }
  return [...entries.values()].sort((a, b) => sortName(a.charity.name).localeCompare(sortName(b.charity.name)));
}

// ─── Awards ───────────────────────────────────────────────────────────────────

export type AwardGroup = { name: string; entries: { icon: Icon; award: Recognition }[] };

// Every award for giving back, with its winners and nominees, newest first. Taking part in a
// campaign isn't an award, so "participant" entries stay on the person's own page.
export function buildAwards(icons: Icon[]): AwardGroup[] {
  const groups = new Map<string, AwardGroup>();
  for (const icon of icons) {
    for (const award of icon.recognitions) {
      if (award.level === "participant") continue;
      const { name } = award.recognitions;
      const group = groups.get(name) ?? { name, entries: [] };
      group.entries.push({ icon, award });
      groups.set(name, group);
    }
  }
  for (const { entries } of groups.values()) {
    entries.sort((a, b) => b.award.year - a.award.year || a.icon.name.localeCompare(b.icon.name));
  }
  return [...groups.values()].sort((a, b) => b.entries.length - a.entries.length || a.name.localeCompare(b.name));
}
