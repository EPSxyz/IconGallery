// The awards page: which awards belong to which sport, and who is listed for each.

import type { Icon, Recognition } from "@/lib/icons";

// Team: each club names one person, so 30 or more a year. Finalist: a handful from the whole league.
type Nominee = "team" | "finalist";
type AwardInfo = { name: string; nominee: Nominee };

// In page order. Names match pipeline/sources.json. An award missing here still shows, under "More awards".
const SPORTS: { sport: string; awards: AwardInfo[] }[] = [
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
      { name: "Lauren Holiday Impact Award", nominee: "finalist" },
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
  { sport: "NASCAR", awards: [{ name: "Comcast Community Champion of the Year", nominee: "finalist" }] },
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

// Winners are listed from every year. Nominees are listed for the latest seasons only; older
// nominations stay on the person's own page.
const SEASONS_LISTED: Record<Nominee, number> = { team: 3, finalist: 5 };

export function levelLabel({ level, recognitions }: Pick<Recognition, "level" | "recognitions">): string {
  if (level === "winner") return "Winner";
  if (level === "participant") return "Participant";
  const kind = AWARDS.get(recognitions.name)?.nominee;
  return kind === "team" ? "Team nominee" : kind === "finalist" ? "Finalist" : "Nominee";
}

export type Honoree = { icon: Icon; years: number[] }; // newest year first
export type AwardGroup = { name: string; winners: Honoree[]; nominees: Honoree[]; nomineeTitle: string };
export type SportAwards = { sport: string; awards: AwardGroup[] };

// Taking part in a campaign isn't an award, so "participant" entries stay on the person's own page.
export function buildAwards(icons: Icon[]): SportAwards[] {
  const entries = icons.flatMap((icon) => icon.recognitions.map((award) => ({ icon, award })));
  const latest = Math.max(...entries.map((e) => e.award.year));

  const group = (name: string): AwardGroup => {
    const own = entries.filter((e) => e.award.recognitions.name === name);
    const kind = AWARDS.get(name)?.nominee;
    const seasons = SEASONS_LISTED[kind ?? "finalist"];
    return {
      name,
      winners: honorees(own.filter((e) => e.award.level === "winner")),
      nominees: honorees(own.filter((e) => e.award.level === "nominee" && e.award.year > latest - seasons)),
      nomineeTitle: `${kind === "team" ? "Team nominees" : kind === "finalist" ? "Finalists" : "Nominees"}, last ${seasons === 3 ? "three" : "five"} seasons`,
    };
  };

  const others = [...new Set(entries.map((e) => e.award.recognitions.name))].filter((name) => !AWARDS.has(name)).sort();
  return [...SPORTS.map((s) => ({ sport: s.sport, names: s.awards.map((a) => a.name) })), { sport: "More awards", names: others }]
    .map(({ sport, names }) => ({ sport, awards: names.map(group).filter((g) => g.winners.length + g.nominees.length > 0) }))
    .filter((s) => s.awards.length > 0);
}

// One line per person, with all their years, most recent first.
function honorees(entries: { icon: Icon; award: Recognition }[]): Honoree[] {
  const people = new Map<number, Honoree>();
  for (const { icon, award } of entries) {
    const person = people.get(icon.id) ?? { icon, years: [] };
    person.years.push(award.year);
    people.set(icon.id, person);
  }
  for (const { years } of people.values()) years.sort((a, b) => b - a);
  return [...people.values()].sort((a, b) => b.years[0] - a.years[0] || a.icon.name.localeCompare(b.icon.name));
}
