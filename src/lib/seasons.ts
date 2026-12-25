// Which season the home page features today, and who is in it.
//
// The calendar is src/data/seasons.json. Lineups come from the daily research run (public.season_picks),
// or from src/data/season-picks.json until a run has set one. pipeline/SEASONS.md explains the rules.

import calendar from "@/data/seasons.json";
import starters from "@/data/season-picks.json";
import { iconLabel, safeUrl } from "@/lib/format";
import type { Charity, Icon } from "@/lib/icons";

type Range = [string, string]; // first and last day, both included

type AwardRule = { name: string; level?: string; season_year?: boolean };
type Group = { key: string; label: string; who: string; ranked?: boolean; award?: AwardRule };
type Fallback = { sports?: string[]; mix?: boolean; founders?: boolean };
type SeasonType = {
  title: string;
  intro: string;
  sport: string;
  groups: Group[];
  fallback: Fallback | null;
  see_all: { label: string; href: string };
};
export type Season = {
  id: string;
  type: string;
  title?: string;
  event: Range;
  confirmed: boolean;
  lead: Range[];
  shown: Range;
  award_year?: number;
};

export type SeasonPick = { season: string; icon_id: number; grp: string; pos: number };
export type SeasonChange = { season: string; cancelled: boolean; shown: Range | null; lead: Range[] | null };
export type SeasonData = { picks: SeasonPick[]; changes: SeasonChange[] };

export type Featured = {
  id: string;
  title: string;
  intro: string;
  sport: string;
  people: { id: number; tag: string | null }[];
  focus: { charityId: number; iconId: number; name: string; slug: string; donate: string; supporter: string } | null;
  seeAll: { label: string; href: string };
};

const TYPES = calendar.types as unknown as Record<string, SeasonType>;
export const SEASONS = calendar.seasons as unknown as Season[];
const STARTERS = starters.picks as Record<string, { icon_id: number; group: string }[]>;

const MOST_PEOPLE = 5; // one row of the directory on a computer
const FEWEST_PEOPLE = 3; // with fewer, the season waits and another one is shown
const MOST_SEASONS = 3;

// The day in New York, so that a season changes at midnight Eastern.
export function sportsDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

const covers = ([from, to]: Range, day: string) => from <= day && day <= to;
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

// Starts the list one place further along each day, so everyone gets a turn at the front.
function rotate<T>(list: T[], by: number): T[] {
  if (list.length === 0) return list;
  const n = by % list.length;
  return [...list.slice(n), ...list.slice(0, n)];
}

// Takes the first of each list, then the second of each, and so on.
function deal<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l.slice(i, i + 1))).flat();
}

// The charity a fan is sent to: the person's first with a working donate link. Charities are already
// sorted with the person's own organization first.
function giveTo(icon: Icon): Charity | undefined {
  return icon.charities.find((c) => safeUrl(c.donation_url));
}

function awardWinners(icons: Icon[], rule: AwardRule, year: number | undefined): Icon[] {
  return icons.filter((icon) =>
    icon.recognitions.some(
      (r) =>
        r.recognitions.name === rule.name &&
        r.level !== "participant" &&
        (!rule.level || r.level === rule.level) &&
        (!rule.season_year || r.year === year)
    )
  );
}

function bySport(icons: Icon[], day: number): Icon[] {
  const sports = new Map<string, Icon[]>();
  for (const icon of icons) sports.set(iconLabel(icon), [...(sports.get(iconLabel(icon)) ?? []), icon]);
  return deal(rotate([...sports.values()].map((list) => rotate(list, day)), day));
}

function fill(rule: Fallback, icons: Icon[], day: number): Icon[] {
  const pool = icons.filter(
    (i) =>
      (!rule.sports || rule.sports.includes(i.subcategory ?? "")) &&
      (!rule.founders || giveTo(i)?.relationship_type === "Founder")
  );
  return rule.mix ? bySport(pool, day) : rotate(pool, day);
}

function lineup(season: Season, type: SeasonType, icons: Icon[], picks: SeasonPick[], day: number) {
  const set = picks.filter((p) => p.season === season.id).sort((a, b) => a.pos - b.pos);
  const chosen = set.length
    ? set.map((p) => ({ icon_id: p.icon_id, group: p.grp }))
    : STARTERS[season.id] ?? STARTERS[season.type] ?? [];
  const byId = new Map(icons.map((i) => [i.id, i]));

  const groups = type.groups.map((group) => {
    const members = group.award
      ? awardWinners(icons, group.award, season.award_year)
      : chosen.filter((c) => c.group === group.key).flatMap((c) => byId.get(c.icon_id) ?? []);
    return (group.ranked ? members : rotate(members, day)).map((icon) => ({ icon, tag: group.label as string | null }));
  });
  const extra = type.fallback ? fill(type.fallback, icons, day).map((icon) => ({ icon, tag: null })) : [];

  const seen = new Set<number>();
  return [...deal(groups), ...extra].filter(({ icon }) => !seen.has(icon.id) && seen.add(icon.id)).slice(0, MOST_PEOPLE);
}

function feature(season: Season, icons: Icon[], picks: SeasonPick[], today: string): Featured | null {
  const type = TYPES[season.type];
  const day = dayNumber(today);
  const people = lineup(season, type, icons, picks, day);
  if (people.length < FEWEST_PEOPLE) return null;
  const { icon } = people[day % people.length];
  const charity = giveTo(icon)!;
  return {
    id: season.id,
    title: season.title ?? type.title,
    intro: type.intro,
    sport: type.sport,
    people: people.map(({ icon, tag }) => ({ id: icon.id, tag })),
    focus: { charityId: charity.id, iconId: icon.id, name: charity.name, slug: charity.slug, donate: safeUrl(charity.donation_url)!, supporter: icon.name },
    seeAll: type.see_all,
  };
}

// Shown when no season is ready, so the section is never empty.
TYPES.mix = {
  title: "Champions for good",
  intro: "A few of the people in our directory, and the causes they champion.",
  sport: "",
  groups: [],
  fallback: { mix: true },
  see_all: { label: "See everyone", href: "/#directory" },
};

// Changes the daily run has recorded, such as a postponed event, win over the calendar.
export function applyChanges(changes: SeasonChange[]): Season[] {
  const byId = new Map(changes.map((c) => [c.season, c]));
  return SEASONS.flatMap((s) => {
    const change = byId.get(s.id);
    if (change?.cancelled) return [];
    return { ...s, shown: change?.shown ?? s.shown, lead: change?.lead ?? s.lead };
  });
}

// Today's seasons, the leading one first. Only people a fan can give through are included.
export function featuredOn(today: string, allIcons: Icon[], { picks, changes }: SeasonData): Featured[] {
  const icons = allIcons.filter(giveTo);
  const leads = (s: Season) => s.lead.some((range) => covers(range, today));
  const active = applyChanges(changes)
    .filter((s) => covers(s.shown, today) || leads(s))
    // the lead first, then whatever finishes soonest
    .sort((a, b) => Number(leads(b)) - Number(leads(a)) || a.shown[1].localeCompare(b.shown[1]));
  const ready = active.flatMap((s) => feature(s, icons, picks, today) ?? []);
  if (ready.length > 0) return ready.slice(0, MOST_SEASONS);
  const mix: Season = { id: "mix", type: "mix", event: [today, today], confirmed: true, lead: [], shown: [today, today] };
  return [feature(mix, icons, picks, today) ?? []].flat();
}
