// Search for the resource library. Every word typed must be in the guide, in any order.

import { plain } from "@/lib/format";
import type { GuideSummary } from "@/lib/resources";

// "501(c)(3)" becomes "501c3", and "Athlete's" becomes "athletes"
export const wordsOf = (text: string) => plain(text).replace(/[()'.]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

const SMALL = new Set("a an and are as at be by can do does for from how i in is it my of on or should that the their them they to vs was what when which who why with you your".split(" "));

// Plurals count as the same word: "taxes" finds "tax", "charities" finds "charity"
function stem(word: string) {
  if (word.length < 4 || /\d/.test(word) || word.endsWith("ss")) return word;
  return word.replace(/ies$/, "y").replace(/(x|ch|sh|ss)es$/, "$1").replace(/s$/, "");
}

const has = (words: string[], q: string) => words.some((w) => w.startsWith(q) || stem(w).startsWith(stem(q)));

export function searchGuides(guides: GuideSummary[], search: string) {
  const typed = wordsOf(search);
  const useful = typed.filter((w) => !SMALL.has(w));
  const query = useful.length > 0 ? useful : typed;
  if (query.length === 0) return guides;
  return guides
    .map((guide) => {
      const places: [string[], number][] = [
        [wordsOf(guide.title), 8],
        [wordsOf(`${guide.topic} ${guide.terms}`), 4],
        [wordsOf(guide.description), 3],
        [guide.words.split(" "), 1],
      ];
      const scores = query.map((q) => places.find(([words]) => has(words, q))?.[1] ?? 0);
      return { guide, score: scores.includes(0) ? 0 : scores.reduce((a, b) => a + b) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score) // equal matches keep the order they came in
    .map((r) => r.guide);
}
