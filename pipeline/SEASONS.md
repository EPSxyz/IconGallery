# The home page's seasonal section

The home page features whatever sport fans are watching, so that a fan can thank the athlete who won them a fantasy league or saved their bracket by giving to that athlete's charity.

Two files decide it. The site and `ff.py` read both.

- `src/data/seasons.json`: the calendar. `types` holds the wording and the rules, `seasons` holds the dates. `lead` is when a season is the main feature. `shown` is when it can be picked from the buttons above it. `lead` ranges must cover every day and never overlap: run `python3 pipeline/tests/seasons.py` after any edit.
- `src/data/season-picks.json`: starter lineups, used until a run has set one. Only people already on the site may be in it, because this repository is public.

**Golf majors** are featured from a day or two before play through the Friday after the final round. The site's logo turns to golf from the Saturday of a major to that same Friday. The logo reads each major's `event` dates from this calendar, so `event` must end on the last day of play.

**The Olympics come every two years.** Los Angeles is in July 2028. The next Winter Games are planned for February 1 to 17, 2030, and the Winter Paralympics for March 1 to 10, so whoever extends the calendar past 2028 must add them. Their types, `winter-olympics` and `winter-paralympics`, are ready. Research for any Olympics starts 180 days ahead (`ahead`) instead of 60.

**Cause-led events,** such as the ESPYS, the Invictus Games and the Special Olympics World Games, have no `sport`. They bring together people from every sport by the cause they support, so match them on the charity, using the site's public list.

**Names.** Call each event what fans and its league call it now: "fantasy football playoffs", "NBA Tip-Off", "MLB Opening Day". Names change (NASCAR's playoffs became the Chase again in 2026), so when you confirm a season's dates, check its `title` too, and say in your report if it needs changing. Don't let a name outlast its event: "Opening Day" isn't shown into mid-April.

## Who is featured

1. The person is on the site with a live charity tie, and at least one of their charities has a donate link. Nobody is added just because they're in the news.
2. They fit one of the season's groups. Each group's `who` says exactly who belongs. Groups with an `award` fill themselves from awards on the site.
3. Five people show at a time, one from each group in turn. Ranked groups, such as fantasy positions, keep their order. The others move along one place each day, so everyone gets a turn.
4. If the groups give fewer than five, others from the sport fill in where the season has a `fallback`. Fantasy football, women's competitions, the Olympics, the Euros, college championships and cause-led events other than the ESPYS have none, because "same sport" isn't enough there.
5. With fewer than three people, the season waits and the next one in `shown` takes its place. If none is ready, a daily mix of sports appears.

**Charity in focus:** one of the five people each day, in turn. It's their first charity with a donate link, their own organization first.

## Who has fans' attention

The owner's goal is wider than the home page: anyone who captured fans' attention during a season should have their charity work on the site. Statistics are only a stand-in for attention, and an imperfect one. So no list has a cutoff, and any **one** of these is enough to research someone:

- **Season leaders** in the numbers fans follow, including fantasy points. Work down the list as far as fans would know the names.
- **A strong finish:** the last few weeks, a title race, or the playoffs, even after a quiet season.
- **Big moments:** a record, a famous play or game, a comeback from injury or illness, a farewell season, a breakout rookie.
- **Honors:** finalists and winners of major awards, All-Star and all-league teams, top draft picks.
- **The story of the season:** people the sport's news and fans kept returning to, for any good reason. This covers positions with few statistics, such as linemen, and coaches and broadcasters.

Attention alone never puts someone on the site. They still need a charity tie that meets `RULES.md`. Leave out people known only for a scandal, and anyone under 18.

**Look three times a season:** at the halfway point, in the final weeks, and within two weeks of the last game, when it's clear who was missed. Open two or three current sources, such as the league's awards page and a major outlet's season review, and compare them with `on_site` in `ff.py season`. Queue everyone missing (step 4 of `CRAWL.md`).

**Football:** `ff.py football` does the statistics for you. It lists players who aren't on the site and weren't checked recently: season leaders at each fantasy position, leaders of the last three weeks (which become playoff weeks in January), and leaders in sacks and interceptions. `ff.py football 60` goes further down each list. It can't see moments, honors, linemen or coaches, so look for those yourself.

## Setting a lineup (Claude)

`ff.py season` lists each season's groups, sources and current lineup, and under `sports` who is on the site. For each season with `lineup_due`:

1. Open the `sources` and find who fits each group **today**. If a source won't open, use the league's own site or an independent newsroom.
   Fantasy points: the FantasyPros leader pages show no table to a script. Use nflverse's season totals instead, `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_reg_YEAR.csv` (YEAR is when the season began). Sort by `fantasy_points_ppr` within `position`, and cite that file as the source.
2. Add people who have fans' attention for another reason, where a group allows it (see above).
3. Match them against people on the site. For the Olympics and other mixed seasons, look at every sport, using the site's public list.
4. Leave out anyone in `lineup.removed`, anyone who has died, and anyone currently suspended, or facing charges or a serious allegation. Don't write that reason down anywhere: just leave them out.
5. Put the best fit first in each group, then run `ff.py season-set SEASON picks.json`. It replaces the whole lineup, so include everyone who should stay.

```json
[{"icon_id": 97, "group": "qb", "source": "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_reg_2026.csv"}]
```

The page changes within a few minutes. Gemini checks lineups afterwards. A lineup only places someone in a group; it never adds a charity claim.

**Too few people?** Add the missing names to the queue in step 4 of `CRAWL.md`. **In `cannot_be_featured`?** They have no donate link. Look for one, and submit it as an `update` when you have an open run.

## Dates

Where `dates_confirmed` is false and the event is within 60 days, look for the official dates. If they differ from the calendar, or the event is off, run `ff.py season-dates SEASON dates.json` and mention it in your report:

```json
{"cancelled": false, "shown": ["2027-06-02", "2027-06-19"], "lead": [["2027-06-05", "2027-06-12"]], "source": "https://"}
```

A cancelled season never appears. Move `lead` only as far as the event itself moved.

If `calendar_running_out` is true, say in your report that the calendar needs another year.

## The logo's heart

The heart beside the name in the header wears one sport's lines and changes on its own, from `src/lib/logo.ts`. It has a slower schedule than the home page, with takeovers for the biggest events: the Olympics and Paralympics for the whole event, and golf and tennis majors, the Daytona 500 and the Indianapolis 500 for the last weekend of play and the five weekdays after it. Those dates come from each season's `event` in `seasons.json`, so `event` must end on the last day of play. When the calendar gets another year, add that year to `SPORT_OF_THE_SEASON` too. The browser tab icon never changes.
