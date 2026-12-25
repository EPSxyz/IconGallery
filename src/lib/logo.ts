// Which sport the logo's heart shows, and when it changes. Server only: it reads the whole calendar.
//
// The heart changes less often than the home page's featured season, so that people get to know it.
// SPORT_OF_THE_SEASON is the slow schedule. A big event in src/data/seasons.json takes over for a while.

import type { HeartMark } from "@/components/SeasonHeart";
import { SEASONS } from "@/lib/seasons";

export type LogoChange = { from: string; mark: HeartMark };

// The first day of each, until the next one starts
const SPORT_OF_THE_SEASON: LogoChange[] = [
  { from: "2026-08-01", mark: "Football" },
  { from: "2027-02-16", mark: "Basketball" }, // after the Super Bowl, through the NBA Finals
  { from: "2027-07-31", mark: "Football" }, // fantasy drafts
  { from: "2027-09-28", mark: "Baseball" }, // the postseason
  { from: "2027-11-02", mark: "Football" },
  { from: "2028-02-15", mark: "Basketball" },
  { from: "2028-06-19", mark: "Baseball" },
  { from: "2028-08-01", mark: "Football" },
  { from: "2028-10-03", mark: "Baseball" },
  { from: "2028-11-06", mark: "Football" },
];

// "all": from the first day of play to the Friday after the last.
// "finish": the last weekend of play and the five weekdays after it.
type BigEvent = { types: string[]; mark: HeartMark; days: "all" | "finish" };

// Types from seasons.json. When two overlap, the one listed first is shown.
const BIG_EVENTS: BigEvent[] = [
  { types: ["olympics", "winter-olympics", "paralympics", "winter-paralympics"], mark: "Medal", days: "all" },
  { types: ["masters", "pga-championship", "us-open-golf", "the-open"], mark: "Golf", days: "finish" },
  { types: ["womens-world-cup"], mark: "Soccer", days: "all" },
  { types: ["australian-open", "french-open", "wimbledon", "us-open-tennis"], mark: "Tennis", days: "finish" },
  { types: ["womens-golf-major"], mark: "Golf", days: "finish" },
  { types: ["daytona", "indy-500"], mark: "Motorsport", days: "finish" },
  { types: ["world-cup-of-hockey"], mark: "Hockey", days: "finish" },
];

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const TAKEOVERS = BIG_EVENTS.flatMap(({ types, mark, days }) =>
  SEASONS.filter((s) => types.includes(s.type)).map(({ event: [first, last] }) => {
    const weekday = new Date(`${last}T00:00:00Z`).getUTCDay(); // Sunday is 0, Saturday 6
    const saturday = addDays(last, -((weekday + 1) % 7));
    return { from: days === "all" ? first : saturday, to: addDays(saturday, 6), mark };
  })
);

function markOn(day: string): HeartMark {
  const event = TAKEOVERS.find((t) => t.from <= day && day <= t.to);
  return event?.mark ?? SPORT_OF_THE_SEASON.findLast((s) => s.from <= day)?.mark ?? "Football";
}

// Today's mark, then every change over the days ahead. The browser picks from these by its own date,
// so a page that was built days ago still shows the right heart.
export function logoChanges(today: string, daysAhead = 400): LogoChange[] {
  const changes: LogoChange[] = [];
  for (let i = 0; i <= daysAhead; i++) {
    const from = addDays(today, i);
    const mark = markOn(from);
    if (changes.at(-1)?.mark !== mark) changes.push({ from, mark });
  }
  return changes;
}
