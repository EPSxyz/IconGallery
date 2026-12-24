// Wording and number formats shared by the cards, profiles and charity pages.

import { isPublicCharity, type Charity, type Icon } from "@/lib/icons";

// The one figure that best shows an organization's size: revenue for public charities,
// net assets for private foundations. Every figure is stored; only the choice lives here.
type Figures = Pick<Charity, "entity_type" | "annual_revenue" | "net_assets">;
export function headlineMetric(c: Figures): { label: string; value: string } | null {
  const [label, raw] = isPublicCharity(c)
    ? ["Annual Revenue", c.annual_revenue]
    : c.entity_type === "990-PF"
      ? ["Net Assets", c.net_assets]
      : ["", null];
  return raw === null || raw === undefined ? null : { label: label as string, value: formatMoney(raw) };
}

// Filings run a year or two behind, so only flag ones well past that.
export function isOldFiling(year: number): boolean {
  return new Date().getFullYear() - year > 3;
}

export function relationshipLabel(c: Pick<Charity, "relationship_type">): string {
  return c.relationship_type === "Fiscally sponsored program" ? "Sponsored program" : c.relationship_type || "Supporter";
}

export function iconLabel(icon: Pick<Icon, "category" | "subcategory">): string {
  return icon.subcategory || icon.category || "Icon";
}

export function safeUrl(u: string | null | undefined): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null;
}

// Built from the tax ID, so the link stays right when a tax ID is corrected
export function filingUrl(c: Pick<Charity, "ein" | "propublica_url">): string | null {
  return c.ein ? `https://projects.propublica.org/nonprofits/organizations/${c.ein.replace(/^0+/, "")}` : safeUrl(c.propublica_url);
}

export function filingLabel(c: Pick<Charity, "entity_type">): string {
  return `View ${c.entity_type ?? "990"} Filing`;
}

export function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return "Not reported";
  if (n < 0) return `-${formatMoney(-n)}`;
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toLocaleString()}`;
}

// "2026-12-24" becomes "December 24, 2026", without shifting a day in western time zones
export function formatDay(day: string): string {
  return new Date(day).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
}

// The exact amount of a gift: "$25" or "$1,250.50"
export function formatGift(amount: string): string {
  const n = Number(amount);
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: n % 1 ? 2 : 0 });
}

const LEVELS = { winner: "Winner", nominee: "Nominee", participant: "Participant" };

export function levelLabel(level: keyof typeof LEVELS): string {
  return LEVELS[level] ?? level;
}

// "2 athletes", or "2 people" once coaches or broadcasters are among them
export function countPeople(people: Pick<Icon, "category">[]): string {
  const athletes = people.every((p) => p.category === "Athlete");
  if (people.length === 1) return athletes ? "1 athlete" : "1 person";
  return `${people.length} ${athletes ? "athletes" : "people"}`;
}

// "A", "A and B", "A, B and C"
export function listNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// Lower case without accents, so a search for "Doncic" finds "Dončić".
export function plain(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").toLowerCase();
}
