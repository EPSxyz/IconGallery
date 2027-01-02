// Finding someone from the header's search.

import { plain } from "@/lib/format";

export type Person = { slug: string; name: string; sport: string; charities: string[] };
export type Match = { slug: string; name: string; note: string };

// Names that start with what was typed come first, then last names that do, then any other match.
export function findPeople(people: Person[], typed: string): Match[] {
  const q = plain(typed.trim());
  if (!q) return [];
  const ranked: { rank: number; match: Match }[] = [];
  for (const { slug, name, sport, charities } of people) {
    const n = plain(name);
    const charity = charities.find((c) => plain(c).includes(q));
    const rank = n.startsWith(q) ? 0 : n.includes(` ${q}`) ? 1 : n.includes(q) ? 2 : plain(sport).startsWith(q) ? 3 : charity ? 4 : null;
    if (rank !== null) ranked.push({ rank, match: { slug, name, note: rank === 4 ? `${sport} · ${charity}` : sport } });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ match }) => match); // ties stay alphabetical
}

let loading: Promise<Person[]> | null = null;

// Fetched once, when someone first reaches for the search. A failed try is forgotten, so the next one starts again.
export function loadPeople(): Promise<Person[]> {
  loading ??= fetch("/api/people")
    .then((res) => {
      if (!res.ok) throw new Error(`The list of people answered ${res.status}`);
      return res.json();
    })
    .catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}
