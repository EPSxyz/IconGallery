# The home page's seasonal section

The home page features whatever sport fans are watching, so that a fan can thank the athlete who won them a fantasy league or saved their bracket by giving to that athlete's charity.

Two files decide it. The site and `ff.py` read both.

- `src/data/seasons.json`: the calendar. `types` holds the wording and the rules, `seasons` holds the dates. `lead` is when a season is the main feature. `shown` is when it can be picked from the buttons above it. `lead` ranges must cover every day and never overlap: run `python3 pipeline/tests/seasons.py` after any edit.
- `src/data/season-picks.json`: starter lineups, used until a run has set one. Only people already on the site may be in it, because this repository is public.

## Who is featured

1. The person is on the site with a live charity tie, and at least one of their charities has a donate link. Nobody is added just because they're in the news.
2. They fit one of the season's groups. Each group's `who` says exactly who belongs. Groups with an `award` fill themselves from awards on the site.
3. Five people show at a time, one from each group in turn. Ranked groups, such as fantasy positions, keep their order. The others move along one place each day, so everyone gets a turn.
4. If the groups give fewer than five, others from the sport fill in where the season has a `fallback`. Fantasy football, women's competitions, the Olympics and college basketball have none, because "same sport" isn't enough there.
5. With fewer than three people, the season waits and the next one in `shown` takes its place. If none is ready, a daily mix of sports appears.

**Charity in focus:** one of the five people each day, in turn. It's their first charity with a donate link, their own organization first.

## Setting a lineup (Claude)

`ff.py season` lists each season's groups, sources and current lineup, and under `sports` who is on the site. For each season with `lineup_due`:

1. Open the `sources` and find who fits each group **today**. If a source won't open, use the league's own site or an independent newsroom.
   Fantasy points: the FantasyPros leader pages show no table to a script. Use nflverse's season totals instead, `https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_reg_YEAR.csv` (YEAR is when the season began). Sort by `fantasy_points_ppr` within `position`, and cite that file as the source.
2. Match them against people on the site. For the Olympics and other mixed seasons, look at every sport, using the site's public list.
3. Leave out anyone in `lineup.removed`, anyone who has died, and anyone currently suspended, or facing charges or a serious allegation. Don't write that reason down anywhere: just leave them out.
4. Put the best fit first in each group, then run `ff.py season-set SEASON picks.json`. It replaces the whole lineup, so include everyone who should stay.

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
