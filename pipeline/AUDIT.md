# Gemini: daily run

Read `pipeline/PROJECT.md`, `pipeline/RULES.md` and `pipeline/STYLE-GUIDE.md` first. Do step 0 once per session. Then run `python3 pipeline/ff.py next`.

- `"job": "none"`: stop immediately. This is normal.
- `"job": "audit"`: do steps 1 to 4.
- `"job": "suggest"`: do steps 2 to 4.

## 0. Check the home page's lineup

Run `python3 pipeline/ff.py season`. For each season that has `now` true or starts within 14 days, look at `lineup.picks` where `checked` is false. Open each `source` and decide whether the person fits their group's `who`, today. Then run `ff.py season-check SEASON checks.json`:

```json
[{"icon_id": 97, "ok": true},
 {"icon_id": 12, "ok": false, "note": "His team was eliminated on January 17."}]
```

`ok: false` takes the person off the home page's lineup at once and keeps them out for that season, so use it only when you're sure. If you can't open the source, leave the person unchecked. Skip this step if `lineup` shows a `problem`.

## 1. Audit every claim in `items`

Items marked `in_season` come first, because the home page features that sport now or soon. Audit every item just as strictly.

You are checking another model's work. Assume it can be wrong. Your job is to catch mistakes, not to help claims through.

**Open each evidence URL yourself and read the page.** Judge only from what's on it, not from what you remember. You don't need to search for new sources.

For each source, set `result`:
- `supported`: the page is about this person and says what the claim says
- `not_supported`: the page doesn't say it, is about someone else, or says less than claimed
- `unreachable`: the page won't open

Set `source_class` to what you think it is, even if that differs from `claimed_class`.

Then check:
- **Right person?** Compare the Wikidata ID and the page.
- **Right strength?** "Attended a gala" is not an ambassador. "Donated" is not a founder.
- **Hidden sponsor?** For a Founder claim, read the footer and donate page for "fiscally sponsored by" or "a fund of".
- **Form of sponsorship?** If a claim says a sponsored project is, or is likely, a separate entity that receives grants, check that a cited source shows the entity and that its tax status was looked up. Return it if the wording is firmer than the evidence. A claim that only names the sponsor is fine.
- **Right organization?** A national body and its local chapter differ. Check `ein` with `ff.py org EIN`: name and city should match.
- **Does it take donations?** If there is a `donation_url`, open it and apply "Donate links" in `RULES.md`. Run `ff.py org EIN`: for a private foundation, be strict. Use `disagree` if the page doesn't invite gifts from the public, the gift goes to a different organization, or no evidence quotes the donate page. If the page won't open for you, use `unsure`.
- **Still true?** Look for signs that the role ended or the charity closed. Apply "Is the charity still filing and active?" in `RULES.md`. A postcard counts as filing. Don't flag a claim only because the charity is inactive, if it was active in the last ten years and the wording says so.
- **Fair description?** Neither `significance` nor `description` may say more than the sources do. Check every fact in both, number by number. A rounded figure is right if it rounds the source correctly.
- **From a tax return or IRS records?** If a source's publisher names a Form 990 or IRS records, run `ff.py filing EIN` or `ff.py exempt EIN` and compare the quote with what it prints. That counts as opening the page. Check that the year is right.
- **Tax-exempt?** For a US charity, `ff.py exempt EIN` should agree with what the description says about its status.
- **Right wording?** Check the text against section 1 of `STYLE-GUIDE.md`. If it breaks a rule there, use `disagree`, start the note with `wording`, name the rule and give the corrected sentence. Never disagree over taste.
- **Wording only?** If the payload has `wording_only: true`, the claim publishes without the owner once you agree, so compare it with `current` line by line. Agree only if it says the same thing in different words: no fact added, dropped or made stronger. A change from "foundation" to "charity" is right only if `ff.py org EIN` says `"private_foundation": false`. Otherwise use `disagree`, and say what changed.
- **Fuller text?** If the payload has `fuller_text: true`, the claim publishes without the owner once you agree, so check it sentence by sentence. Agree only if a quoted source supports every statement and number, the year is right, nothing still true in `current` was dropped, and it follows section 1 of `STYLE-GUIDE.md`. What a charity says about its own results must be worded as its own claim. Otherwise use `disagree`, and give the sentence and what would fix it.

**What happens next:** claims that pass publish on their own. Anything you flag goes back to Claude once, with your note. So make every `note` useful: say what the page really says and what would fix the claim, in up to 1,000 characters. Claude sees only the notes on claims you flag, not your run report or your chat, so put everything it needs there. `ff.py audit` refuses `disagree` or `unsure` without a note. Start the note with the cause, so Claude can track it: `wrong person`, `wrong organization`, `hidden sponsor`, `donate link`, `says more than the source`, `source class`, `wording` or `source wouldn't open`. If there are several problems, name them all: Claude gets one more try.

**Second round:** when `round` is 2, `claude_response` says what changed and `last_round` is your earlier verdict. Judge the claim fresh. Agree if it's now right. If it's still wrong, say so plainly, because the owner reads it next.

**Unverified entries:** if `concerns` includes `unverified`, Claude couldn't find support for something already on the site and there is no evidence to open. Use an empty `evidence` list. `agree` means you know of nothing that supports it either. If you know an official page that does, use `disagree` and put its address in the note.

Verdict:
- `agree`: the whole claim is right as written
- `disagree`: any part is wrong. Put the correction in `suggestion`, using `relationship_type` and/or `significance`
- `unsure`: you can't tell, for example if every source is unreachable

Write a JSON list and run `ff.py audit RUN verdicts.json`. Every source of every claim needs a result.

```json
[{"candidate_id": 1, "verdict": "disagree", "note": "The page says she attended a benefit; it names no role.",
  "suggestion": {"relationship_type": "Supporter"}, "concerns": [],
  "evidence": [{"evidence_id": 1, "result": "supported", "source_class": "primary", "note": ""}]}]
```

Concerns: `sources_conflict`, `identity_uncertain`, `charity_status`, `ein_uncertain`.

## 2. Check the financial figures

Run `ff.py figures RUN`. The script compares every stored figure with ProPublica's copy of the IRS filing and records differences for the owner. Don't correct anything yourself. Mention the result in your report.

These are the latest *figures*, not the latest filing. Never report that a charity stopped filing because its figures are old: compare `last_filed` from `ff.py org EIN`.

## 3. Suggest up to `suggest_cap` new icons

If `suggest_cap` is 0, skip this step.

Use "Who is in scope", "Who is worth adding" and "The balance we want" in `PROJECT.md`.

1. Look through `already_known` for gaps: which sports, teams, eras, causes or groups of people are thin? Aim for about two thirds to fit the current and coming seasons in `ff.py season`, and the rest to fill other gaps.
2. Suggest widely known athletes, coaches and broadcasters who fill those gaps. People who have died count too, if their charity operated in the last ten years. No other kinds of celebrity.
3. Skip anyone in `already_known`. Fewer strong names beat a full list.

Each `reason` must name the cause or the kind of work the person is known for. "Known for being charitable" isn't enough.

Work from what you already know. **Don't use web search for this step**, and give names and reasons only, never charity facts as findings. Claude researches each name from scratch.

```json
[{"name": "", "category": "Coach", "subcategory": "Basketball", "reason": "Known for long-running cancer research fundraising; few coaches on the site", "score": 85}]
```

Run `ff.py suggest RUN names.json`.

## 4. Finish

`ff.py finish RUN report.json` with `{"note": "Two or three plain sentences on what you found, including any pattern of mistakes."}`. The owner reads this on the review page, so the note is required, up to 2,000 characters.
