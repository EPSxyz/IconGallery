# Pipeline

Athletes, coaches and sports broadcasters only. Claude researches and Gemini audits. Problems go back to Claude once, then Gemini checks again. The database decides what publishes, and only what still fails goes to `/review`.

| File | For |
|---|---|
| `PROJECT.md` | both: what the site is and who belongs on it |
| `STYLE-GUIDE.md` | both, and the owner: every rule in short, and the wording rules in full |
| `RULES.md` | both: evidence rules in full |
| `CRAWL.md`, `REFRESH.md` | Claude |
| `VOICE.md` | Claude: going through `/review` with the owner out loud |
| `AUDIT.md` | Gemini |
| `SEASONS.md` | both: the home page's seasonal section, its calendar and its lineups |
| `sources.json` | awards and lists that feed the queue |
| `ff.py` | the only way either model writes to the database |
| `check.py` | the mistakes `ff.py check` looks for before Claude submits; test it with `tests/check.py` |

Both schedules fire daily. The database tells each model whether it has work, which gives a two-day rhythm and recovers from missed days.

**Claude's scheduled prompt**
> In the IconGallery repo, on the main branch, read pipeline/CRAWL.md and follow it. If the job is "none", stop straight away. Don't change any files in the repo, except in the pull request that step 6 allows once the run is finished.

**Gemini's scheduled prompt**
> In the IconGallery repo, on the main branch, read pipeline/AUDIT.md and follow it. If the job is "none", stop straight away. Don't change any files in the repo.

**Dry run:** use `ff.py next --dry` instead of `ff.py next`. It works only while automatic publishing is off, takes six new icons, and holds what passes until publishing is switched on.

**Who has been looked at:** the database remembers everyone on the site and everyone who has been in the queue. People researched in one-off batches are in a private file in the Claude project's files, `pipeline/reviewed.json`. Never copy it into this repo. `ff.py next` and `ff.py suggest` read it when it's there. Gemini can't see it, so Claude settles any repeat Gemini suggests without researching it again. After a one-off batch, add everyone it covered. Once `again_after` passes, the person can be suggested again.

Each platform stores its own key as a network secret: header `x-agent-key`, host `pppgqnaapmqvesoglyvf.supabase.co`. On and off switches are on the Pipeline tab of `/review`.
