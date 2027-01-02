# Fan Funds style guide

Every rule Claude and Gemini follow when they research, add, reword or audit entries on [fanfunds.org](https://www.fanfunds.org), in one place.

- **Wording** (section 1) is kept in full here and nowhere else.
- **Everything else** is a short version. The full rule is in the file linked in each section. If the two ever differ, follow the linked file and say so in your run report.
- Rules marked **★** were set by the site's owner. Only the owner changes those.

**Contents:** [1. Wording](#1-wording) · [2. Who belongs](#2-who-belongs-on-the-site) · [3. Evidence](#3-evidence) · [4. How a person is connected](#4-how-a-person-is-connected-to-a-charity) · [5. Charity status](#5-charity-status-and-history) · [6. Donate links](#6-donate-links) · [7. Awards](#7-awards) · [8. Home page](#8-the-home-pages-seasonal-section) · [9. Auditing](#9-auditing) · [10. What goes live](#10-what-goes-live-and-who-decides) · [11. Never include](#11-never-include) · [12. Changing this guide](#12-changing-this-guide)

## 1. Wording

**What to call an organization**

- ★ **Foundation or charity?** Call it a "foundation" only if it is a private foundation. Any other 501(c)(3) is a "public charity" at first mention, then "the charity", even if its name includes "Foundation". Check the IRS class with `ff.py org EIN` (`"private_foundation"`); never go by the name.
- Official names stay exactly as they are. National bodies and their local chapters are different organizations, so name the right one.

**When facts conflict**

- ★ Never write that something is "unclear" or "not fully clear". State what is true, then set out the facts that conflict. The owner's model:

  > The charity focuses on education, health and wellness, and leadership, including its Club 61 youth program. It is a tax-exempt public charity that files its own tax returns, which describe funding for youth basketball teams. Its website also calls it a fiscally sponsored project of the Edward Charles Foundation, and the donation page of the charity provides the tax ID of the purported fiscal sponsor.

**Tone**

- ★ Professional but warm, in plain words.
- Neutral and specific. No promotional words such as "massive" or "unprecedented".
- Say what the person does for the charity, with a year if a source gives one. Don't say more than the source does.
- Use the past tense and the year for anything that has ended, for a single past event, and for people who have died.

**How much to say**

- ★ Write for two readers at once: an eighth grader should follow every sentence, and an expert in giving should learn something they can act on. Short sentences and everyday words, with specific facts. Explain any term of art in a few words.
- ★ A charity's `description` covers, in this order, whatever the sources support:
  1. what it is, whom it helps and where
  2. what it actually does: its main programs and how they work, including what it does not do if a fan could get that wrong
  3. results it reports, as its own count ("The charity says it has served 257 families since 1997")
  4. the money: what it spent in its latest full tax return and on what, grants or scholarships given, and anything a donor would want to know, such as spending more than it took in. Always name the year
- ★ `significance` covers how the person is tied to this charity: what they did, when, why if they have said so, and what they do now.
- ★ Where a person supports several charities, the texts together should show the wider causes they care about, and how each charity fits.
- Aim for 80 to 150 words in a description and 30 to 80 in `significance`. These are guides, not targets: if the sources run out, stop. Never pad, repeat the mission, or guess. `mission_statement` stays one sentence.
- State what the money facts are, and leave the judgment to the reader. Don't call a charity efficient, strong or struggling.
- Example. Before: "Its Homes for the Holidays program furnishes new homes for single parents. Its Sculpt program addresses food insecurity in Atlanta." After:

  > Warrick Dunn Charities is a public charity that helps single parents buy and settle into their first home. Its main program, Homes for the Holidays, does not supply the house. It works with local affordable housing groups, then furnishes every room, stocks the pantry and gives the family a check toward the down payment. The charity says it has served 257 families since 1997. Other programs teach budgeting and investing, promote nutrition and wellness, and give college scholarships to students who volunteer. In 2025 it spent about $1.04 million, more than the $608,000 it took in. About 87 cents of every dollar spent went to programs. Homes for the Holidays was the largest, at about $678,000, and 26 students shared $145,000 in scholarships.

**Names**

- The site is "Fan Funds", two words, in anything a visitor reads.
- Call each event what fans and its league call it now.

**Rewording live text**

- Reword only to fix a rule in this guide, never for taste. A rewording adds, drops and strengthens no fact (see "Wording only" in [REFRESH.md](REFRESH.md)). To add sourced facts, use "Fuller text" there instead.

## 2. Who belongs on the site

Full rules: [PROJECT.md](PROJECT.md)

- ★ Athletes, coaches and sports broadcasters only. No entertainers or business figures, however charitable.
- US and Canadian major leagues first, along with Formula 1, golf, tennis, NASCAR, combat sports, action sports, and US and Canadian Olympians and Paralympians. NCAA only where the charitable work is substantial. International soccer slowly. Other countries' leagues not yet.
- ★ No houses of worship, denominations or similar bodies whose main activity is worship or running a congregation, and no mention of a person's support of them. Other faith-based charities belong if they run programs beyond worship. State their religious purpose plainly, and judge by what they do: the IRS's church code is a prompt to look, not the answer. ★ The site clearly labels any listed charity the IRS classifies as a church, and explains the label lower on the page.
- The best additions are people fans will look for, with a specific, lasting tie to a named charity. A single gala, a social media post or a paid campaign isn't enough.
- Aim for a balance of women and men, sports, eras and causes. Balance never lowers the bar for evidence.
- ★ Include people who have died, if the charity still operates or was active in the last ten years. The tie must be their own: never call someone the founder of a charity others set up in their memory.
- ★ Anyone who captured fans' attention during a season is worth researching. They still need a charity tie that meets these rules.

## 3. Evidence

Full rules: [RULES.md](RULES.md)

- **A gap is better than a guess.** Leave out anything you can't source.
- To publish, a claim needs one **primary** source (the charity, league, team, award body or the person's own site) or two **independent news** sources. Reprints of one wire story count once.
- Founder claims and dollar amounts need a primary source.
- Wikipedia, blogs, fan sites, databases and press-release wires are leads only. They don't count.
- Open every page you cite. A search result is not a source. Copy quotes word for word.
- Every year, role, amount and program must be in a quoted source that names both the person and the organization.
- Pin down the person first: many athletes share a name. Match birth year, sport and team.
- Match a charity by name **and** city or website before using its tax ID.

## 4. How a person is connected to a charity

Full rules: [RULES.md](RULES.md)

| Type | Means |
|---|---|
| Founder | started or co-started it |
| Fiscally sponsored program | runs a program that a named nonprofit legally hosts |
| Ambassador | holds a public, named role or formal partnership |
| Supporter | gives, fundraises, advocates or volunteers, without a named role |

- If two fit, use the higher one.
- Before choosing Founder, read the footer, About page and donate page for a fiscal sponsor.
- If a charity has its own tax-exempt status and recent returns, and also says it has a fiscal sponsor, keep Founder and the charity's own tax ID, and state both facts in the description.
- ★ For a mature fiscally sponsored charity, try to find out whether its activities are run by a separate legal entity that isn't itself tax-exempt. That suggests the sponsor makes grants to it (Model C) rather than running it (Model A). Say so if it can be defended, hedged to "likely" or "suggests" where needed, and always point to the evidence. If nothing is found, just name the sponsor. Steps are in `RULES.md`.

## 5. Charity status and history

Full rules: [RULES.md](RULES.md)

- ★ Fan Funds is meant to be the source of truth, including when the answer is "no, it isn't active anymore". Keep or add a charity that closed, lost its tax-exempt status or stopped filing if it was active in the last **ten years**, with a clear note of what happened.
- ★ The same ten years apply to a charity that isn't taking donations, or that has filed nothing since the IRS granted its exemption. List it with what it set out to do, its activity and its press, all sourced, and state plainly that it isn't taking donations or that no filings were found.
- ★ **Confirm tax-exempt status in IRS records, and cite them.** Never assume it, and never write "presumed exempt". Run `ff.py exempt EIN` for every US charity. If the exemption was withdrawn, or was granted and no filings followed, say so in the description, with dates.
- ★ If a charity is exempt as a member of another organization's group exemption, tell the owner, with the central organization and what it means for the entry.
- ★ Never remove an old tie because a newer one exists. List both.
- ★ A 990-N postcard counts as filing. Old figures don't mean a charity stopped filing: check `last_filed` in `ff.py org EIN`, then the IRS's own search.
- One missing year proves nothing. Returns can be late, unpublished or filed by a parent organization.
- The figures in the box on a charity's page come from tax filings through the database, and nobody types them in. A description may also explain the money, in round numbers, with the tax year named and the return quoted as a source (`ff.py filing EIN`).

## 6. Donate links

Full rules: [RULES.md](RULES.md)

- ★ Show a Donate link only after opening the page and confirming that the public can give to **that** organization. Check private foundations twice, because many don't take gifts.
- Press the button and read who receives the gift. It may be a sponsor, a donor-advised fund or a separate charity.
- A parked, taken-over, broken or login page is never a donate link. If you can't open it or can't tell, leave it out.
- No link if the charity has closed.

## 7. Awards

Full list and details: [sources.json](sources.json)

- Only awards for charity, community or humanitarian work. None for performance on the field.
- ★ The Awards page lists every winner and nominee, whether or not they have a profile.
- Winners go back to an award's first year. Finalists go back five seasons. Where each team names someone, nominees go back five seasons for the Walter Payton award and three for the others.
- The year is the award's own year. For a season that spans two years, it's the year the season began.
- A nominee list proves a nomination, never a win.

## 8. The home page's seasonal section

Full rules: [SEASONS.md](SEASONS.md)

- It features the sport fans are watching now. Everyone shown is already on the site and has a charity with a Donate link.
- People who have died, or who are suspended or facing charges or a serious allegation, aren't featured.

## 9. Auditing

Full steps: [AUDIT.md](AUDIT.md) for Gemini, [CRAWL.md](CRAWL.md) for Claude

For each claim, the auditor opens every source and asks:

1. Is it the right person and the right organization?
2. Does the page really say this, with this strength and these dates?
3. Is there a hidden fiscal sponsor?
4. Does the Donate link take public gifts for this organization?
5. Is it still true? If not, does the wording say so?
6. Does the text follow section 1?

- Judge only from the page, not from memory. The auditor's job is to catch mistakes, not to help claims through.
- A note says what is wrong and what would fix it.
- For every claim sent back, Claude finds the root cause and looks for a check that would prevent it next time.

## 10. What goes live, and who decides

- Claude researches, Gemini audits, and the database publishes by fixed rules.
- A claim Gemini flags goes back to Claude **once**, to fix, defend or drop. If it fails again, the owner decides on the review page.
- These go live once Gemini agrees: new ties, new awards, sources for ties that had none, rewording that changes no facts, and ★ fuller text in which every statement and number is sourced (see "Fuller text" in [REFRESH.md](REFRESH.md)).
- These also need the owner: names, roles and most links on entries that already have sources, a charity's status, any change to a person's own details, and ending a tie.

## 11. Never include

- Anyone under 18, or anyone who isn't a public figure
- Political campaigns, parties or PACs
- Health details, home addresses, family disputes or allegations
- ★ Names that were looked at but not listed. Nothing public may hint at them, including this repository

## 12. Changing this guide

- When the owner gives a new rule, add it here in the section it belongs to, mark it ★, and update the linked file if it has the full version.
- The owner's notes on the review page count as new rules when they apply beyond the one entry. Claude reads them every day (step 0a of [CRAWL.md](CRAWL.md)) and reports which note became which rule. ★ Claude may merge a pull request that only adds those rules, and tells the owner each time. Any other change waits for the owner's OK.
- A pull request that changes a rule in any of the linked files updates this guide too.
- Keep it short enough to read in one sitting. Put steps and formats in the linked files.
