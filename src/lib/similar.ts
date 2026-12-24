// For people whose charities don't take donations: charities that do, and work on the same causes.

import { safeUrl } from "@/lib/format";
import type { CharityEntry } from "@/lib/icons";

// Words in what a charity says about itself, without endings, so "scholarship" meets "scholarships"
function words(c: CharityInfo): Set<string> {
  const text = [c.mission_statement, c.description].filter(Boolean).join(" ").toLowerCase();
  return new Set((text.match(/[a-z]{4,}/g) ?? []).map((w) => w.replace(/(ing|es|s)$/, "")));
}

type CharityInfo = CharityEntry["charity"];
export type Suggestion = { charity: CharityInfo; shared: string[]; supporters: string[] };

const SHOWN = 3;

export function takesDonations(c: Pick<CharityInfo, "donation_url">): boolean {
  return !!safeUrl(c.donation_url);
}

// `like` is what the fan would have given to, most important first. The first one whose causes are known decides.
export function similarCharities(like: CharityInfo[], entries: CharityEntry[], sport?: string | null): Suggestion[] {
  const model = like.find((c) => c.causes.length > 0);
  if (!model) return [];
  const { causes } = model;
  const own = new Set(like.map((c) => c.id));
  const open = entries.filter((e) => takesDonations(e.charity) && !own.has(e.charity.id));

  // How much two lists share, from 0 to 1. Something rare in common, such as animals, says more than
  // something common, such as children.
  function overlap(a: string[], b: string[], lists: string[][]): number {
    const total = (list: string[]) =>
      list.reduce((sum, x) => sum + Math.log((lists.length + 1) / (lists.filter((l) => l.includes(x)).length + 1)), 0);
    return total(a.filter((x) => b.includes(x))) / (total([...new Set([...a, ...b])]) || 1);
  }
  const allCauses = open.map((e) => e.charity.causes);
  const allWords = open.map((e) => [...words(e.charity)]);
  const modelWords = [...words(model)];

  return open
    .map(({ charity, supporters }, i) => {
      const shared = causes.filter((cause) => charity.causes.includes(cause));
      const sameSport = !!sport && supporters.some((s) => s.icon.subcategory === sport);
      return {
        charity,
        shared,
        supporters: supporters.map((s) => s.icon.name),
        // causes first, then how alike the descriptions are, leaning slightly towards the same sport
        score: (overlap(causes, charity.causes, allCauses) + 2 * overlap(modelWords, allWords[i], allWords)) * (sameSport ? 1.1 : 1),
      };
    })
    .filter((s) => s.shared.length > 0)
    .sort((a, b) => b.score - a.score || b.supporters.length - a.supporters.length || a.charity.name.localeCompare(b.charity.name))
    .slice(0, SHOWN)
    .map(({ charity, shared, supporters }) => ({ charity, shared, supporters }));
}
