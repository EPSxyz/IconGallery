# Claude: daily run

Read `pipeline/PROJECT.md` and `pipeline/RULES.md` first. Then run `python3 pipeline/ff.py next`.

- `"job": "none"`: stop immediately. This is normal on rest days.
- `"job": "refresh"`: follow `pipeline/REFRESH.md`.
- `"job": "crawl"`: continue below. Keep the `run_id`.

## 1. Follow-ups

`follow_ups` are claims the reviewer sent back. Read `reviewer_note`, research that point, and resubmit with `"replaces": <id>`.

## 2. Research each icon in `items`

Look for charitable ties with a few searches each: foundation, charity ambassador, nonprofit partnership, donation, community award. **Open every page you cite.** A search snippet is not a source.

For each icon:
1. **Pin down the person.** Find their Wikidata ID (search wikidata.org) and check that the description matches. If you can't tell two people apart, add the concern `identity_uncertain`.
2. **Find the ties**, usually one to four. Prefer current ties. Use the organization's full official name; national bodies and local chapters are separate organizations, and so are UNICEF and UNICEF USA.
3. **Find the official source.** If news reports a tie, check the charity's or icon's own site too. One `primary` source, or two `news` sources from different outlets, is the bar for publishing automatically.
4. **Get the tax ID** for US organizations with `ff.py org "Name"`. Match the name **and** the city or website. The first result is often the wrong organization. If unsure, leave `ein` out and add `ein_uncertain`.
5. **Find the donate page** on the charity's own site.
6. **Note awards** from `pipeline/sources.json` that you come across, as `recognition` claims.

`known_ties` are already on the site. Where `has_sources` is false, find sources for them and submit them again. If one looks wrong, submit what the sources support; the reviewer will see both.

Finding nothing solid is a valid result: record `no_ties`.

## 3. Submit

Write a JSON list and run `ff.py submit RUN claims.json`. One organization per claim.

```json
[{"kind": "link",
  "payload": {
    "icon": {"name": "", "category": "Musician", "subcategory": "Country", "wikidata_id": "Q123"},
    "charity": {"name": "", "ein": "123456789", "website": "https://", "donation_url": "https://", "country": "US",
                "mission_statement": "one sentence", "description": "two or three neutral sentences",
                "fiscal_sponsor": {"name": "", "ein": ""}},
    "relationship_type": "Ambassador",
    "significance": "One plain sentence on what they do, with a year if known."},
  "evidence": [{"url": "https://", "publisher": "", "source_class": "primary", "published_on": "2026-05-01",
                "quote": "Exact words from the page, 15 to 600 characters."}],
  "concerns": []},
 {"kind": "recognition",
  "payload": {"icon": {"name": "", "category": "Athlete", "subcategory": "Football", "wikidata_id": "Q123"},
              "recognition": {"name": "Walter Payton NFL Man of the Year", "organization": "NFL", "kind": "award"},
              "year": 2026, "level": "nominee", "charity": {"name": ""}},
  "evidence": [{"url": "https://", "publisher": "NFL", "source_class": "primary", "quote": ""}]}]
```

Leave out anything you don't know. Categories: Athlete, Musician, Actor/Entertainer, Creator, Author/Journalist, Business, Other public figure. Concerns: `sources_conflict`, `identity_uncertain`, `charity_status`, `ein_uncertain`. For awards, `year` is the season's starting year.

Fix and resend anything marked `ERROR`. `duplicate` and `already_decided` need no action.

## 4. Refill the queue

`funnel_pending` counts waiting names by category. If any of Athlete, Musician or Actor/Entertainer is below 30, use "Who is worth adding" in `PROJECT.md` as your guide and open one or two pages from `sources.json` and add names with `ff.py suggest RUN names.json`:

```json
[{"name": "", "category": "Athlete", "subcategory": "Football", "reason": "2026 Walter Payton nominee", "score": 80, "source_url": "https://"}]
```

Score by how widely known the person is and how likely you'll find a well-documented tie: household name 90, league or chart star 70, known mainly to fans 40. Also add people you noticed while researching others. Record award nominees as `recognition` claims only when you research that person.

## 5. Finish

`ff.py finish RUN report.json`. Give every item an outcome: `researched`, `no_ties`, `skipped` (shouldn't be listed) or `retry` (ran out of room).

```json
{"note": "Two or three plain sentences: what you covered and anything odd.",
 "results": [{"funnel_id": 1, "outcome": "researched", "note": ""}]}
```

If you're running low, submit what you have and finish. Anything unfinished returns to the queue.
