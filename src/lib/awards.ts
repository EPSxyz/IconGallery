// The awards page: which awards belong to which sport, and who is listed for each.
// Winners and nominees come from src/data/award-honorees.json, copied from each award's public
// records, so everyone is listed whether or not they have a profile.

import honorees from "@/data/award-honorees.json";
import type { Icon, Recognition } from "@/lib/icons";

// Team: each club names one person, so 30 or more a year. Finalist: a handful from the whole league.
type Nominee = "team" | "finalist";
type AwardInfo = { name: string; nominee: Nominee };

// In page order. Names match pipeline/sources.json. An award missing here still shows, under "More awards".
// `profileSport` is the sport as profiles spell it, where that differs from the heading.
const SPORTS: { sport: string; profileSport?: string; awards: AwardInfo[] }[] = [
  {
    sport: "Football",
    awards: [
      { name: "Walter Payton NFL Man of the Year", nominee: "team" },
      { name: "NFLPA Alan Page Community Award", nominee: "finalist" },
      { name: "Salute to Service Award", nominee: "finalist" },
    ],
  },
  {
    sport: "Basketball",
    awards: [
      { name: "J. Walter Kennedy Citizenship Award", nominee: "finalist" },
      { name: "Kareem Abdul-Jabbar Social Justice Champion", nominee: "finalist" },
      { name: "Dawn Staley Community Leadership Award", nominee: "finalist" },
      { name: "WNBA Cares Community Assist Award", nominee: "finalist" },
    ],
  },
  {
    sport: "Baseball",
    awards: [
      { name: "Roberto Clemente Award", nominee: "team" },
      { name: "Lou Gehrig Memorial Award", nominee: "finalist" },
      { name: "Players Trust Philanthropist of the Year", nominee: "finalist" },
    ],
  },
  { sport: "Hockey", awards: [{ name: "King Clancy Memorial Trophy", nominee: "team" }] },
  {
    sport: "Soccer",
    awards: [
      { name: "MLS Humanitarian of the Year", nominee: "finalist" },
      { name: "Lauren Holiday Impact Award", nominee: "team" },
    ],
  },
  {
    sport: "Golf",
    awards: [
      { name: "Payne Stewart Award", nominee: "finalist" },
      { name: "Dow Impact Award", nominee: "finalist" },
    ],
  },
  { sport: "Tennis", awards: [{ name: "Arthur Ashe Humanitarian Award", nominee: "finalist" }] },
  { sport: "NASCAR", profileSport: "Motorsport", awards: [{ name: "Comcast Community Champion of the Year", nominee: "finalist" }] },
  { sport: "UFC", awards: [{ name: "Forrest Griffin Community Award", nominee: "finalist" }] },
  {
    sport: "All sports",
    awards: [
      { name: "Muhammad Ali Sports Humanitarian Award", nominee: "finalist" },
      { name: "Heisman Humanitarian Award", nominee: "finalist" },
    ],
  },
];

const AWARDS = new Map(SPORTS.flatMap((s) => s.awards.map((a) => [a.name, a] as const)));

export function levelLabel({ level, recognitions }: Pick<Recognition, "level" | "recognitions">): string {
  if (level === "winner") return "Winner";
  if (level === "participant") return "Participant";
  const kind = AWARDS.get(recognitions.name)?.nominee;
  return kind === "team" ? "Team nominee" : kind === "finalist" ? "Finalist" : "Nominee";
}

export type Honoree = { name: string; team?: string; slug?: string; won?: boolean }; // slug: only with a profile
export type AwardYear = { year: number; people: Honoree[] };
export type AwardGroup = { name: string; nominee: Nominee; winners: AwardYear[]; nominees: AwardYear[] }; // newest first
export type SportAwards = { sport: string; awards: AwardGroup[] };

type Listed = { winners: [number, string][]; nominees: Record<string, (string | [string, string])[]> };
const LISTED = honorees as unknown as Record<string, Listed>;
const MIXED = "All sports"; // the one section where a person can be from any sport

// "José Ramírez Jr." and "Jose Ramirez" are the same person.
export function nameKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f.'’]/g, "")
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/ (jr|sr|ii|iii|iv)$/, "")
    .trim();
}

export function buildAwards(icons: Icon[]): SportAwards[] {
  const profiles = new Map(icons.map((icon) => [nameKey(icon.name), icon]));

  const known = SPORTS.map(({ sport, profileSport = sport, awards }) => ({
    sport,
    awards: awards.map(({ name, nominee }): AwardGroup => {
      const listed = LISTED[name] ?? { winners: [], nominees: {} };
      const person = (fullName: string, team?: string): Honoree => {
        const icon = profiles.get(nameKey(fullName));
        // Two people can share a name, so the sport has to match too.
        const same = icon && (sport === MIXED || icon.subcategory === profileSport);
        return { name: fullName, team, slug: same ? icon.slug : undefined };
      };

      const winners = new Map<number, Honoree[]>();
      for (const [year, winner] of listed.winners) winners.set(year, [...(winners.get(year) ?? []), person(winner)]);
      // A win the research run has published but the file doesn't have yet.
      for (const [year, icon] of winsOnProfiles(icons, name)) {
        const people = winners.get(year) ?? [];
        if (!people.some((p) => nameKey(p.name) === nameKey(icon.name))) {
          winners.set(year, [...people, { name: icon.name, slug: icon.slug }]);
        }
      }

      const nominees = Object.entries(listed.nominees).map(([year, people]) => {
        const won = new Set(winners.get(Number(year))?.map((p) => nameKey(p.name)));
        return {
          year: Number(year),
          people: people.map((p) => {
            const [fullName, team] = typeof p === "string" ? [p] : p;
            return { ...person(fullName, team), won: won.has(nameKey(fullName)) };
          }),
        };
      });
      return { name, nominee, winners: newestFirst(winners), nominees: nominees.sort((a, b) => b.year - a.year) };
    }),
  }));

  // Awards on profiles that aren't in the table above. Taking part in a campaign isn't an award, so
  // "participant" entries stay on the person's own page.
  const names = new Set(icons.flatMap((icon) => icon.recognitions.map((r) => r.recognitions.name)));
  const others = [...names].filter((name) => !AWARDS.has(name)).sort().map((name): AwardGroup => {
    const winners = new Map<number, Honoree[]>();
    for (const [year, icon] of winsOnProfiles(icons, name)) {
      winners.set(year, [...(winners.get(year) ?? []), { name: icon.name, slug: icon.slug }]);
    }
    return { name, nominee: "finalist", winners: newestFirst(winners), nominees: [] };
  });

  return [...known, { sport: "More awards", awards: others }]
    .map((s) => ({ ...s, awards: s.awards.filter((a) => a.winners.length + a.nominees.length > 0) }))
    .filter((s) => s.awards.length > 0);
}

function winsOnProfiles(icons: Icon[], award: string): [number, Icon][] {
  return icons.flatMap((icon) =>
    icon.recognitions.filter((r) => r.recognitions.name === award && r.level === "winner").map((r): [number, Icon] => [r.year, icon]),
  );
}

function newestFirst(byYear: Map<number, Honoree[]>): AwardYear[] {
  return [...byYear].map(([year, people]) => ({ year, people })).sort((a, b) => b.year - a.year);
}
