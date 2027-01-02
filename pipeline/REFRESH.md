# Claude: monthly full audit

Read `pipeline/STYLE-GUIDE.md` first, and check each item's live text against its wording rules.

You have a `run_id`, `items` (icons to re-check, most overdue first) and `links_to_check` (every charity's links).

## 1. Links

Put every `donation_url` and `website` into a JSON list and run `ff.py links urls.json`. It prints only the problems. `blocked` means the site refuses robots: ignore it. For `failed`, or a `final` address on an unrelated site, retry once, then find the charity's current donate page and submit an `update`:

```json
[{"kind": "update",
  "payload": {"table": "charities", "id": 12, "label": "Example Foundation", "changes": {"donation_url": "https://"}},
  "evidence": [{"url": "https://", "publisher": "", "source_class": "primary", "quote": ""}]}]
```

**Private foundations:** run `ff.py private`. It lists every one on the site, with its links. Open each donate link and read it, even if it loads, following "Donate links" in `RULES.md`. For those without a link, check whether one has appeared on their site.

If there's no working page, or the foundation doesn't take gifts from the public, set it to `null` and cite whatever shows that. You may change:
- `charities`: name, mission_statement, description, donation_url, website, ein, country, status (`active`, `closed`, `unknown`)
- `icons`: name, category, subcategory, wikidata_id
- `icon_charities` (use `link_id`): relationship_type, significance, status (`live`, `ended`)

**Wording only:** to reword live text without changing what it says, add `"wording_only": true` to the payload, next to `changes`. It then publishes once Gemini agrees, without going to the owner. It works only for a charity's `description` and `mission_statement` and a tie's `significance`, only where there is already text, and only if the new text has no number the old text lacks. Never use it to add, drop or correct a fact. It needs evidence like any other claim. Use it for text that breaks a wording rule in `STYLE-GUIDE.md`, never for taste.

**Fuller text:** to lengthen live text with sourced facts, add `"fuller_text": true` to the payload, next to `changes`. It publishes once Gemini agrees, without going to the owner. Follow "How much to say" in `STYLE-GUIDE.md`. Fix any wording rule the old text breaks in the same claim.

- It works only for a charity's `description` and `mission_statement` and a tie's `significance`, including empty ones, and only if the new text is longer.
- Keep every fact in the old text that is still true. If one is wrong or out of date, correct it from a source.
- Every statement needs a quote, and at least one source must be primary. Every number must be in a quote or in the old text, and a new amount of money in a primary quote. Rounding is fine: a quote of 2,683,343 supports "$2.7 million". Leave out totals and percentages you worked out yourself.
- These still go to the owner, so expect them on `/review`: text about a lost exemption, missing filings, a closed charity or a fiscal sponsor, text that replaces wording the owner wrote or asked for, and any entry where they turned down an earlier text. Changes to names, roles, links, status or a person's details go to the owner too. Send those as separate claims.

Financials refresh themselves. Don't look them up. An old `financials_year` doesn't mean a charity stopped filing: follow "Is the charity still filing and active?" in `RULES.md`.

## 2. Icons

Items marked `in_season` come first, because the home page features them now or soon. For each icon, search for what has changed: new charities or roles, partnerships that ended, renamed or closed foundations, new awards. Compare with `known_ties`.

- **Something new**: submit it as a normal `link` or `recognition` claim, following `CRAWL.md`.
- **Conflicts with the site**: submit an `update` with the source and `label` set to the icon and charity. The reviewer decides.
- **Ended**: submit an `update` on `icon_charities` with `{"status": "ended"}`.
- **No change**: nothing to submit.

## 3. Finish

`ff.py finish RUN report.json`. List only the icons you really checked, so the rest come first next month:

```json
{"note": "", "checked_icon_ids": [1, 2, 3]}
```
