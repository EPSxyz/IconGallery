# Claude: daily run

Read `pipeline/PROJECT.md`, `pipeline/RULES.md` and `pipeline/STYLE-GUIDE.md` first. Do steps 0 and 0a, which happen every day. Then run `python3 pipeline/ff.py next`.

- `"job": "none"`: stop there. This is normal on rest days.
- `"job": "refresh"`: follow `pipeline/REFRESH.md`.
- `"job": "crawl"`: continue below. Keep the `run_id`.

## 0. The home page's lineup

Run `python3 pipeline/ff.py season`. It opens no run, so it's safe even when another run is going. For each season where `lineup_due` is true, follow `pipeline/SEASONS.md` to set the lineup. If none is due, or it reports a `problem`, go on.

## 0a. The owner's notes

The owner's notes on `/review` are standing feedback as well as an answer about one entry. The owner shouldn't have to repeat them in chat.

Run `python3 pipeline/ff.py notes SINCE`, where `SINCE` is the time of the last note in `owner-notes.md`, in the same private folder as the list of reviewed names (leave it out if that file doesn't exist). It lists notes left with any button, and opens no run. If it says `NOT SET UP`, use each `reviewer_note` in `follow_ups` instead. For each note:

1. **Settle the entry itself.** A `needs_research` note comes back in `follow_ups`. For the other buttons the decision stands: never resubmit what the owner rejected. If a note on an approved entry asks for a change, submit it as an `update`.
2. **Ask whether it holds a rule for other entries.** It does if the reason would apply to another person or charity too. If it is only about this entry, leave it there. If you can't tell, treat it as being about this entry only, and ask in your report.
3. **If it does, follow it in this run**, before you research or submit anything, and add it in step 6: wording and other editorial rules to `STYLE-GUIDE.md`, and how to find, check or submit things to this file or `RULES.md`.
4. **Log it** in `owner-notes.md`: the note's time, claim number, the note word for word, and the rule it became or "this entry only".

Never use `ff.py answer` in a run. It is only for answers the owner gives in conversation (`VOICE.md`).

In the run's summary to the owner, say which note became which rule, in one line each, so a wrong reading is easy to correct.

## 1. Follow-ups first

`follow_ups` are claims that came back. `sent_back_by` is `gemini` (see `problems`, `verdict`, `note`, `suggestion` and the `result` for each source) or `owner` (see `reviewer_note`). You get **one** more try, so settle each one:

- **Fix it.** Gemini is right, or a better source exists. Correct the claim and resubmit.
- **Stand by it.** You checked again and the claim is right as written. Resubmit with stronger evidence.
- **Drop it.** It can't be properly supported. Don't resubmit a weak claim in the hope the owner approves it.

**Then find the root cause.** For each one, ask why the mistake got past you, not only what was wrong. Sort it into one of these causes: `wrong person`, `wrong organization`, `hidden sponsor`, `donate link`, `says more than the source`, `source class`, `wording`, `source wouldn't open`, `open concern`, `auditor was wrong`, or a new one you name. Before you resubmit, look for the same mistake in this run's other claims. Step 6 says what to do with the causes.

To resubmit, add `"replaces": <id>` and `"response": "what you changed, or why it stands"` to the claim. Gemini and the owner both read the response. To drop, run `ff.py withdraw RUN drops.json`:

```json
[{"candidate_id": 14, "reason": "Only one gossip site reports it, and the charity's site doesn't mention him."}]
```

## 2. Research each icon in `items`

Look for charitable ties with a few searches each: foundation, charity ambassador, nonprofit partnership, donation, community award. **Open every page you cite.** A search snippet is not a source.

If an item has `already_reviewed`, it was checked recently: don't research it. Give it the outcome `no_ties` if that is its `result`, or `researched` if it says `submitted`.

Items marked `in_season` come first: finish them before the rest, because the home page features that sport now or within 60 days.

For each other icon:
1. **Pin down the person.** Find their Wikidata ID (search wikidata.org) and check that the birth year, sport and team or position match, not only the name: many athletes share one. If you can't tell two people apart, add the concern `identity_uncertain`.
2. **Find the ties**, usually one to four. Prefer current ties. Use the organization's full official name; national bodies and local chapters are separate organizations, and so are UNICEF and UNICEF USA. Before using a website, check that the site names this organization; similar initials often belong to someone else.
3. **Find the official source.** If news reports a tie, check the charity's or icon's own site too. One `primary` source, or two `news` sources from different outlets, is the bar for publishing automatically.
4. **Get the tax ID** for US organizations with `ff.py org "Name"`. Match the name **and** the city or website. The first result is often the wrong organization. If you can't find one for a US charity, or aren't sure of it, leave it out and say so in your run report. That is not a concern. Never skip this step silently: without a tax ID the site can't show the charity's size. Then run `ff.py exempt EIN` and `ff.py filing EIN`, and use both as "Tax-exempt status" and "Describing the money" in `RULES.md` say.
5. **Find the donate page** on the charity's own site, following "Donate links" in `RULES.md`. For a private foundation, open the page, read it closely, and add it as evidence. If it doesn't take gifts from the public, leave `donation_url` out and say so in your run report.
6. **Note awards** from `pipeline/sources.json` that you come across, as `recognition` claims.

### Entries already on the site (`source` is `backfill`)

`known_ties` holds the live text from July 2026. It has never been checked. **Trust it as a starting point, then verify it.** For each tie where `has_sources` is false, check every fact: role, amounts, dates, and whether it's still true.

- **Confirmed:** submit it as a `link` with sources. Use the charity name exactly as it appears and keep the wording, unless it breaks a rule in `STYLE-GUIDE.md`.
- **Partly right:** submit it with the corrected type or `significance`, and sources. For a wrong charity name, description, mission, donate link, website or missing tax ID, also submit one `update` for that charity, using `charity_id`, with all its corrections together (format in `REFRESH.md`).
- **Can't be verified** after a real search: submit this, with no evidence. It stays live until the owner decides.

```json
{"kind": "update", "concerns": ["unverified"], "evidence": [],
 "payload": {"table": "icon_charities", "id": 57, "label": "Name, Supporter of Charity. Searched: where you looked.", "changes": {"status": "ended"}}}
```

### Concerns

A concern is a doubt only the owner can settle. **Any concern sends the claim back even when Gemini agrees, and then puts it in front of the owner**, so try to settle the doubt first and leave `concerns` empty when you have.

- `ein_uncertain`: only if you give an `ein` that might be wrong. Better to leave the tax ID out, with no concern.
- `charity_status`: follow "Is the charity still filing and active?" in `RULES.md` first. Use this concern only if the facts conflict after that.
- `identity_uncertain` and `sources_conflict`: only if more searching didn't settle it.

### Say only what the quotes say

- Every year, season, role, amount and program in `significance` or `description` needs a quoted source that states it. For three seasons of a campaign, cite three pages or name only the season you can cite.
- The source must name both the person and the organization.
- `level` is `winner` only if a page says they won. A nominee list supports `nominee` and nothing more.
- For something that ended, or a single past event, use the past tense and the year.

Descriptions must be neutral and sourced. Replace promotional wording ("massive", "unprecedented") and any number you can't find. An old `financials_year` doesn't mean the charity stopped filing: follow "Is the charity still filing and active?" in `RULES.md`.

Then look for what July missed: other ties and awards.

Finding nothing solid is a valid result: record `no_ties`.

## 3. Submit

Write a JSON list and run `ff.py check claims.json`. It names the person behind each Wikidata ID, lists common mistakes, and finds quotes that aren't on their page. Settle every line before you submit: fix the claim, or be sure it's right as written. Run it again after your fixes. For `blocked` pages, confirm the quote with a page reader. If a donate page won't open for you, Gemini probably can't open it either: look for another official donate page, or leave the link out.

Then run `ff.py submit RUN claims.json`. One organization per claim.

```json
[{"kind": "link",
  "payload": {
    "icon": {"name": "", "category": "Athlete", "subcategory": "Basketball", "wikidata_id": "Q123"},
    "charity": {"name": "", "ein": "123456789", "website": "https://", "donation_url": "https://", "country": "US",
                "mission_statement": "one sentence", "description": "a full description: see How much to say in STYLE-GUIDE.md",
                "fiscal_sponsor": {"name": "", "ein": ""}},
    "relationship_type": "Ambassador",
    "significance": "How they are tied to it: what they did, when, why and what they do now."},
  "evidence": [{"url": "https://", "publisher": "", "source_class": "primary", "published_on": "2026-05-01",
                "quote": "Exact words from the page, 15 to 600 characters."}],
  "concerns": []},
 {"kind": "recognition",
  "payload": {"icon": {"name": "", "category": "Athlete", "subcategory": "Football", "wikidata_id": "Q123"},
              "recognition": {"name": "Walter Payton NFL Man of the Year", "organization": "NFL", "kind": "award"},
              "year": 2026, "level": "nominee", "charity": {"name": ""}},
  "evidence": [{"url": "https://", "publisher": "NFL", "source_class": "primary", "quote": ""}]}]
```

Leave out anything you don't know. Categories: `Athlete`, `Coach`, `Broadcaster`. `subcategory` is the sport. Concerns: `sources_conflict`, `identity_uncertain`, `charity_status`, `ein_uncertain`. For awards, `year` is the season's starting year.

Fix and resend anything marked `ERROR`. `duplicate` and `already_decided` need no action.

## 4. Refill the queue

Skip this step if every item in your batch was `backfill`.

**First, who has fans' attention now?** Do this however many names are waiting. During the football season (September to mid-February), run `ff.py football` and add the names it lists, best known first, up to 25 a run. For every sport in season, follow "Who has fans' attention" in `SEASONS.md`. Put the reason in plain words, such as "Led the NFL in sacks" or "Three touchdowns in the playoff win". Score by how much fans are talking about the person, not by statistics alone.

**Then top up the queue.** `funnel_pending` counts waiting names by category. If fewer than 40 are waiting, use "Who is worth adding" in `PROJECT.md` as your guide and open one or two pages from `sources.json` and add names with `ff.py suggest RUN names.json`:

```json
[{"name": "", "category": "Athlete", "subcategory": "Football", "reason": "2026 Walter Payton nominee", "score": 80, "source_url": "https://"}]
```

**Look ahead.** Aim for about two thirds of the names you add to fit the current and coming seasons in `ff.py season`, using each group's `who` and `sources` and the attention list above: for example tournament coaches in January and February, or likely Olympians in spring 2028. Start with the season that has the fewest people on the site. Keep the last third for `PROJECT.md`'s balance, whatever the season. In-season names get 15 extra points on their own, so score them as usual.

Score by how widely known the person is and how likely you'll find a well-documented tie: household name 90, league or chart star 70, known mainly to fans 40. Also add people you noticed while researching others. `already_known` or `already_reviewed` in the reply means the name was skipped, which is fine. Record award nominees as `recognition` claims only when you research that person.

## 5. Finish

`ff.py finish RUN report.json`. Give every item an outcome: `researched`, `no_ties`, `skipped` (shouldn't be listed) or `retry` (ran out of room).

```json
{"note": "Two or three plain sentences: what you covered and anything odd.",
 "results": [{"funnel_id": 1, "outcome": "researched", "note": ""}]}
```

If you're running low, submit what you have and finish. Anything unfinished returns to the queue.

## 6. Learn from what came back

Do this after `finish`, and only if the run had `follow_ups` sent back by Gemini or the owner, or a note from step 0a that holds a rule. The aim is that each kind of mistake happens once.

1. Add one line per returned claim to `returns-log.md`, in the same private folder as the list of reviewed names: date, claim number, root cause, and what now prevents it. Add the share of that batch that came back, so the trend shows.
2. For each cause, see whether a check in `pipeline/check.py` or a rule already covers it. If one does and you missed it, make it clearer. If none does, add a check where a script can catch it, and a short rule only where it can't. If Gemini was wrong, improve `AUDIT.md` the same way.
3. Test a new check on the returned claims **and** on published ones: it should catch the first without burying you in warnings about the second.
4. Put rules from the owner's notes in their own pull request, as `STYLE-GUIDE.md` section 12 says. The owner has said Claude may merge it without asking if it does nothing but add those rules to the style guide or the research instructions (`STYLE-GUIDE.md`, `RULES.md`, `CRAWL.md`). If a note would change or remove a rule marked ★, or the change touches anything else, such as site code, a check or the database, wait for the owner's OK. List each merged rule in the summary to the owner, with the note it came from. Write the general rule, not the note: the repository is public, so leave out the owner's exact words and the entry it came from unless the entry is on the site.
5. If anything else changed, open one pull request for the owner to approve and say in one or two sentences what it prevents. Never name people who aren't on the site in it, because the repository is public. Pull requests are fine here because the run is over.
6. If a check finds a mistake that is already live, put the correction in the next run.
