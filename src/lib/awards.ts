// The awards page: which awards belong to which sport, and who is listed for each.
// Winners and nominees come from src/data/award-honorees.json, copied from each award's public
// records, so everyone is listed whether or not they have a profile.

import honorees from "@/data/award-honorees.json";
import type { Icon, Recognition, Source } from "@/lib/icons";

// Team: each club names one person, so 30 or more a year. Finalist: a handful from the whole league.
type Nominee = "team" | "finalist";
// `site` and `url`: the award's own page, or the nearest one its organizer has.
type AwardInfo = { name: string; nominee: Nominee; about: string; site: string; url: string };

// In page order. Names match pipeline/sources.json. An award missing here still shows, under "More awards".
// `profileSport` is the sport as profiles spell it, where that differs from the heading.
const SPORTS: { sport: string; profileSport?: string; awards: AwardInfo[] }[] = [
  {
    sport: "Football",
    awards: [
      {
        name: "Walter Payton NFL Man of the Year",
        nominee: "team",
        about: "Given by the NFL for excellence on and off the field. Each team names one player for his work in the community, and one of the 32 wins. It was renamed in 1999 for Hall of Fame running back Walter Payton.",
        site: "NFL.com",
        url: "https://www.nfl.com/honors/man-of-the-year/",
      },
      {
        name: "NFLPA Alan Page Community Award",
        nominee: "finalist",
        about: "The players' union's highest honor, for a player who goes above and beyond in community service. It is named for Alan Page, a Hall of Famer who became a Minnesota Supreme Court justice. Until 2018 it was named for Byron \"Whizzer\" White.",
        site: "the NFL Players Association",
        url: "https://nflpa.com/community-mvp",
      },
      {
        name: "Salute to Service Award",
        nominee: "finalist",
        about: "Honors players, coaches and others in the NFL who support service members, veterans and their families.",
        site: "NFL.com",
        url: "https://www.nfl.com/causes/salute/",
      },
    ],
  },
  {
    sport: "Basketball",
    awards: [
      {
        name: "J. Walter Kennedy Citizenship Award",
        nominee: "finalist",
        about: "Chosen by the Professional Basketball Writers Association for a player, coach or athletic trainer who shows outstanding service to the community. It is named for the NBA's second commissioner.",
        site: "the Professional Basketball Writers Association",
        url: "https://probasketballwriters.org/category/j-walter-kennedy-citizenship-award/",
      },
      {
        name: "Kareem Abdul-Jabbar Social Justice Champion",
        nominee: "finalist",
        about: "Honors an NBA player who works for social justice, carrying on the mission of Hall of Famer Kareem Abdul-Jabbar.",
        site: "NBA.com",
        url: "https://www.nba.com/news/history-kaj-social-justice-champion-award-winners",
      },
      {
        name: "Dawn Staley Community Leadership Award",
        nominee: "finalist",
        about: "Honors a WNBA player who leads in her community and reflects Hall of Famer Dawn Staley's spirit, charitable work and love for the game.",
        site: "WNBA.com",
        url: "https://www.wnba.com/history-dawn-staley-community-leadership-award/",
      },
      {
        name: "WNBA Cares Community Assist Award",
        nominee: "finalist",
        about: "Honors community work across a full WNBA season. It usually goes to one player, but a whole team won in 2017 and every player in the league shared it in 2020.",
        site: "WNBA.com",
        url: "https://www.wnba.com/communityassist",
      },
    ],
  },
  {
    sport: "Baseball",
    awards: [
      {
        name: "Roberto Clemente Award",
        nominee: "team",
        about: "Goes to the MLB player who best represents the game through character, community involvement and philanthropy. Each club nominates one player. It is named for Roberto Clemente, who died in 1972 while delivering aid to earthquake victims in Nicaragua.",
        site: "MLB.com",
        url: "https://www.mlb.com/community/roberto-clemente-award",
      },
      {
        name: "Lou Gehrig Memorial Award",
        nominee: "finalist",
        about: "Given by Phi Delta Theta, Lou Gehrig's fraternity, to the MLB player who best shows Gehrig's spirit and character, on and off the field.",
        site: "Phi Delta Theta",
        url: "https://museum.phideltatheta.org/lou-gehrig-award/",
      },
      {
        name: "Players Trust Philanthropist of the Year",
        nominee: "finalist",
        about: "Given by the Players Trust, the charitable arm of the baseball players' union, for a player's community work and positive impact beyond the diamond.",
        site: "the Players Trust",
        url: "https://trust.mlbplayers.com/",
      },
    ],
  },
  {
    sport: "Hockey",
    awards: [
      {
        name: "King Clancy Memorial Trophy",
        nominee: "team",
        about: "Goes to the NHL player who best shows leadership on and off the ice and has made a noteworthy humanitarian contribution in his community. Each team nominates one player.",
        site: "NHL.com",
        url: "https://www.nhl.com/news/nhl-king-clancy-memorial-trophy-winners-complete-list-287975040",
      },
    ],
  },
  {
    sport: "Soccer",
    awards: [
      {
        name: "MLS Humanitarian of the Year",
        nominee: "finalist",
        about: "Honors an MLS player for outstanding dedication to charity and to serving the community. From 2023 to 2025 it was called the Audi Goals Drive Progress Impact Award.",
        site: "MLSsoccer.com",
        url: "https://www.mlssoccer.com/news/mls-works-humanitarian-of-the-year-winners",
      },
      {
        name: "Lauren Holiday Impact Award",
        nominee: "team",
        about: "Honors an NWSL player for outstanding service and character off the field. Each club nominates one player. It is named for two-time NWSL champion Lauren Holiday.",
        site: "Nationwide",
        url: "https://news.nationwide.com/nwsl-announces-nominees-for-2026-lauren-holiday-impact-award-presented-by-nationwide/",
      },
    ],
  },
  {
    sport: "Golf",
    awards: [
      {
        name: "Payne Stewart Award",
        nominee: "finalist",
        about: "Given by the PGA TOUR to a golfer who shares Payne Stewart's character, sportsmanship and commitment to charitable giving.",
        site: "PGATOUR.com",
        url: "https://www.pgatour.com/payne-stewart-award",
      },
      {
        name: "Dow Impact Award",
        nominee: "finalist",
        about: "Honors LPGA players who excel in golf while making a real difference in their communities. Fans vote for the winner from a small group of nominees.",
        site: "the Dow Championship",
        url: "https://dowchampionship.com/news/2025-dow-impact-award",
      },
    ],
  },
  {
    sport: "Tennis",
    awards: [
      {
        name: "Arthur Ashe Humanitarian Award",
        nominee: "finalist",
        about: "Given by the ATP, the men's tennis tour, for outstanding humanitarian work. It can go to people who aren't players, as it did to Nelson Mandela in 1997.",
        site: "ATPTour.com",
        url: "https://www.atptour.com/en/news/atp-awards-honour-roll",
      },
    ],
  },
  {
    sport: "NASCAR",
    profileSport: "Motorsport",
    awards: [
      {
        name: "Comcast Community Champion of the Year",
        nominee: "finalist",
        about: "Honors people across NASCAR, from drivers to crew and track staff, for their work in the community.",
        site: "Comcast",
        url: "https://www.comcastcommunitychampion.com/",
      },
    ],
  },
  {
    sport: "UFC",
    awards: [
      {
        name: "Forrest Griffin Community Award",
        nominee: "finalist",
        about: "Honors a UFC athlete for volunteer and charity work and its effect on the community.",
        site: "UFC.com",
        url: "https://www.ufc.com/forrest-griffin-community-award",
      },
    ],
  },
  {
    sport: "All sports",
    awards: [
      {
        name: "Muhammad Ali Sports Humanitarian Award",
        nominee: "finalist",
        about: "Given by ESPN to an athlete whose leadership has made a measured, positive difference in their community through sports.",
        site: "ESPN.com",
        url: "https://www.espn.com/espn/citizenship/story/_/page/Muhammad-Ali-Sports-Humanitarian-Award-/muhammad-ali-sports-humanitarian-award",
      },
      {
        name: "Heisman Humanitarian Award",
        nominee: "finalist",
        about: "Given by the Heisman Trophy Trust to people in the sports world who use their platform to help others.",
        site: "Heisman.com",
        url: "https://www.heisman.com/humanitarians/",
      },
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
export type AwardGroup = { name: string; nominee: Nominee; info?: AwardInfo; winners: AwardYear[]; nominees: AwardYear[] }; // newest first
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

// Two people can share a name, so the sport has to match too.
function sportFits(icon: Icon, { sport, profileSport = sport }: (typeof SPORTS)[number]): boolean {
  return sport === MIXED || icon.subcategory === profileSport;
}

export function buildAwards(icons: Icon[]): SportAwards[] {
  const profiles = new Map(icons.map((icon) => [nameKey(icon.name), icon]));

  const known = SPORTS.map((section) => ({
    sport: section.sport,
    awards: section.awards.map((info): AwardGroup => {
      const { name, nominee } = info;
      const listed = LISTED[name] ?? { winners: [], nominees: {} };
      const person = (fullName: string, team?: string): Honoree => {
        const icon = profiles.get(nameKey(fullName));
        return { name: fullName, team, slug: icon && sportFits(icon, section) ? icon.slug : undefined };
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
      return { name, nominee, info, winners: newestFirst(winners), nominees: nominees.sort((a, b) => b.year - a.year) };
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

export type ProfileAward = {
  name: string;
  honors: { label: string; years: number[]; charity: string | null }[]; // newest year first
  sources: Source[];
};

// Everything the awards page lists for one person, together with the entries on their own profile,
// which can also have older nominations and the charity an award was for.
export function profileAwards(icon: Icon): ProfileAward[] {
  const key = nameKey(icon.name);
  const names = new Set(icon.recognitions.map((r) => r.recognitions.name));
  const wins = new Map<string, number[]>();
  const nominations = new Map<string, number[]>();
  for (const section of SPORTS) {
    if (!sportFits(icon, section)) continue;
    for (const { name } of section.awards) {
      const listed = LISTED[name];
      if (!listed) continue;
      wins.set(name, listed.winners.filter(([, winner]) => nameKey(winner) === key).map(([year]) => year));
      nominations.set(
        name,
        Object.entries(listed.nominees)
          .filter(([, people]) => people.some((p) => nameKey(typeof p === "string" ? p : p[0]) === key))
          .map(([year]) => Number(year)),
      );
      if (wins.get(name)!.length + nominations.get(name)!.length > 0) names.add(name);
    }
  }

  return [...names]
    .map((name) => {
      const own = icon.recognitions.filter((r) => r.recognitions.name === name);
      const entries = [
        ...own.map((r) => ({ level: r.level, year: r.year, charity: r.charities?.name ?? null })),
        ...(wins.get(name) ?? []).map((year) => ({ level: "winner" as const, year, charity: null })),
        ...(nominations.get(name) ?? []).map((year) => ({ level: "nominee" as const, year, charity: null })),
      ];
      const won = new Set(entries.filter((e) => e.level === "winner").map((e) => e.year));
      const seen = new Set<string>();
      const honors = new Map<string, ProfileAward["honors"][number]>();
      for (const { level, year, charity } of entries) {
        if (level === "nominee" && won.has(year)) continue; // a win says it all
        if (seen.has(`${level} ${year}`)) continue;
        seen.add(`${level} ${year}`);
        const label = levelLabel({ level, recognitions: { name } });
        const group = honors.get(`${label} ${charity}`) ?? { label, years: [], charity };
        group.years.push(year);
        honors.set(`${label} ${charity}`, group);
      }
      const lines = [...honors.values()];
      for (const line of lines) line.years.sort((a, b) => b - a);
      lines.sort((a, b) => Number(b.label === "Winner") - Number(a.label === "Winner") || b.years[0] - a.years[0]);

      const info = AWARDS.get(name);
      const links = [...own.flatMap((r) => r.sources ?? []), ...(info ? [{ url: info.url, publisher: info.site.replace(/^the /, "") }] : [])];
      return { name, honors: lines, sources: [...new Map(links.map((l) => [l.url, l])).values()] };
    })
    .sort(
      (a, b) =>
        Number(b.honors[0].label === "Winner") - Number(a.honors[0].label === "Winner") ||
        b.honors[0].years[0] - a.honors[0].years[0],
    );
}
