#!/usr/bin/env python3
"""FanFunds pipeline helper. Needs only Python 3 and curl.

  ff.py next [--dry]              get today's job (prints JSON; job "none" means stop)
  ff.py check claims.json         Claude: find common mistakes and quotes that aren't on their page (do this before submit)
  ff.py quotes claims.json        Claude: only the quotes
  ff.py submit RUN claims.json    Claude: submit a list of claims
  ff.py notes [SINCE]             Claude: every note the owner left on /review, or those after a date and time
  ff.py review [ITEM]             Claude: what is waiting on /review, in short; with an item number, everything about it
  ff.py answer answers.json       Claude: save answers the owner gave in this conversation, for them to apply on /review (see VOICE.md)
  ff.py withdraw RUN drops.json   Claude: drop claims that were sent back and can't be supported
  ff.py audit RUN verdicts.json   Gemini: record a list of verdicts
  ff.py suggest RUN names.json    either: add names to the research queue
  ff.py finish RUN report.json    close the run
  ff.py season [YYYY-MM-DD]       what the home page features now and next, and what needs work
  ff.py football [HOW MANY]       football players fans are watching who aren't on the site
  ff.py season-set SEASON picks.json      Claude: replace a season's lineup
  ff.py season-check SEASON checks.json   Gemini: confirm or remove people in a lineup
  ff.py season-dates SEASON dates.json    Claude: an event moved or was cancelled
  ff.py org "name" | ff.py org EIN    look up a US nonprofit on ProPublica
  ff.py filing EIN                what a US charity's latest full tax return says: programs, grants and spending
  ff.py exempt EIN                what IRS records say about a US charity's tax-exempt status
  ff.py private                   list the private foundations on the site, to check whether each takes donations
  ff.py figures RUN               Gemini: compare stored financial figures with ProPublica
  ff.py links urls.json           check whether a list of URLs loads

The agent key is normally added to requests by the platform's network secret (header x-agent-key).
FF_AGENT_KEY is only for local testing."""
import collections, concurrent.futures as F, csv, datetime, functools, html, io, json, os, re, subprocess, sys, unicodedata, urllib.parse as U
import check, irs

BASE = os.environ.get("FF_URL", "https://pppgqnaapmqvesoglyvf.supabase.co")
PUBLIC = "sb_publishable_bA6yLlgsdOk9p_Vca9FhNA_tuEMbeqm"  # public by design
PP = "https://projects.propublica.org/nonprofits/api/v2/"
REVIEWED = os.environ.get("FF_REVIEWED", "/mnt/project-files/pipeline/reviewed.json")  # private, only in the Claude project
CALENDAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "seasons.json")
NFL_STATS = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/"
AHEAD = 60  # days before a season starts that research for it begins, unless its type sets `ahead`
BROWSER = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"


def curl(*args, stdin=None):
    r = subprocess.run(["curl", "-sS", *args], input=stdin, capture_output=True, text=True, errors="replace")
    return r.stdout, r.stderr.strip()


def rpc(fn, **args):
    head = ["-H", f"apikey: {PUBLIC}", "-H", "Content-Type: application/json"]
    if os.environ.get("FF_AGENT_KEY"):
        head += ["-H", f"x-agent-key: {os.environ['FF_AGENT_KEY']}"]
    out, err = curl("-m", "40", "-w", "\n%{http_code}", *head, "--data-binary", "@-",
                    f"{BASE}/rest/v1/rpc/{fn}", stdin=json.dumps(args))
    body, _, code = out.rpartition("\n")
    if not code.startswith("2"):
        try: msg = json.loads(body).get("message", body)
        except ValueError: msg = body or err
        raise RuntimeError(f"{code}: {msg}")
    return json.loads(body)


def each(items, label, send):
    """Send items one by one, so one bad item doesn't lose the rest."""
    if not isinstance(items, list): sys.exit("expected a JSON list")
    bad = 0
    for i, it in enumerate(items):
        try: print(f"{i} {label(it)}: {json.dumps(send(it))}")
        except (RuntimeError, KeyError) as e:
            bad += 1; print(f"{i} {label(it)}: ERROR {e}")
    print(f"{len(items) - bad} ok, {bad} failed")
    return 1 if bad else 0


def org(q):
    if q.replace("-", "").isdigit():
        d = json.loads(curl("-m", "20", f"{PP}organizations/{int(q.replace('-', ''))}.json")[0])
        o, fs = d.get("organization") or {}, d.get("filings_with_data") or []
        latest = max(fs, key=lambda f: f["tax_prd"]) if fs else {}
        # The IRS's own latest tax period counts every return, including the 990-N postcard, which carries no figures
        ends = [str(f["tax_prd"]) for f in fs + (d.get("filings_without_data") or [])] + [(o.get("tax_period") or "").replace("-", "")[:6]]
        # IRS foundation codes 2 to 4 are private foundations; the rest are public charities
        return {k: o.get(k) for k in ("ein", "name", "address", "city", "state", "exempt_organization_status_code")} | {
            "last_filed": max(ends) or None, "latest_figures_year": latest.get("tax_prd_yr"), "group_member": o.get("affiliation_code") == 9,
            "private_foundation": o.get("foundation_code") in (2, 3, 4) if o.get("foundation_code") else None}
    d = json.loads(curl("-m", "20", f"{PP}search.json?q={U.quote(q)}")[0])
    return [{"ein": str(o["ein"]).zfill(9), "name": o["name"], "city": o["city"], "state": o["state"]} for o in (d.get("organizations") or [])[:10]]


def key(name):
    """Same rule as private.key in the database, so spellings match."""
    t = re.sub(r"[^a-z0-9 ]", "", unicodedata.normalize("NFD", name.lower()))
    return re.sub(r"( inc| the|^the |\s)", "", t)


def reviewed():
    """Names researched outside the queue that aren't due for another look yet, by key. The list is private: never put it in the repo."""
    if not os.path.exists(REVIEWED): return {}
    today = datetime.date.today().isoformat()
    with open(REVIEWED, encoding="utf-8") as f: return {key(r["name"]): r for r in json.load(f) if r["again_after"] > today}


def days(a, b):
    return (datetime.date.fromisoformat(b) - datetime.date.fromisoformat(a)).days


def calendar(today):
    """Seasons on the home page now, and those to prepare for, soonest first."""
    with open(CALENDAR, encoding="utf-8") as f: cal = json.load(f)
    try: moved = {c["season"]: c for c in public("season_changes?select=season,cancelled,shown,lead")}
    except (RuntimeError, ValueError): moved = {}
    out = []
    for s in cal["seasons"]:
        m = moved.get(s["id"], {})
        if m.get("cancelled"): continue
        s = s | {k: m[k] for k in ("shown", "lead") if m.get(k)}
        t = cal["types"][s["type"]]
        if s["shown"][1] < today or days(today, s["shown"][0]) > t.get("ahead", AHEAD): continue
        now = s["shown"][0] <= today
        out.append(s | {"title": s.get("title") or t["title"], "now": now, "leads_today": any(a <= today <= b for a, b in s["lead"]), "rules": t})
    out.sort(key=lambda s: (not s["now"], s["shown"][0]))
    return out, cal["seasons"][-1]["shown"][1]


def public(query):
    out, err = curl("-m", "30", "-w", "\n%{http_code}", "-H", f"apikey: {PUBLIC}", f"{BASE}/rest/v1/{query}")
    body, _, code = out.rpartition("\n")
    if not code.startswith("2"): raise RuntimeError(f"{code}: {body or err}")
    return json.loads(body)


def timely():
    """Sports in season now or within AHEAD days. Never stops a run: without a calendar, nothing counts as timely."""
    try: seasons = calendar(datetime.date.today().isoformat())[0]
    except (OSError, ValueError, KeyError) as e:
        print(f"season calendar not read: {e}", file=sys.stderr); return {}, []
    sports = {}
    for s in seasons:
        # some events draw on every sport, so they don't push any one of them forward
        if not s["rules"]["sport"] or s["type"] in ("olympics", "paralympics", "winter-olympics", "winter-paralympics", "road-to-la", "giving-tuesday"): continue
        sports.setdefault(s["rules"]["sport"], s["title"])
    return sports, seasons


def sport_of(item, sports_by_name):
    p = item.get("payload") or {}
    return item.get("subcategory") or (p.get("icon") or {}).get("subcategory") or sports_by_name.get(item.get("name") or (p.get("icon") or {}).get("name"))


def focus(job):
    """Put the work on in-season people first. The items themselves don't change, only their order."""
    items = job.get("items") or []
    sports, seasons = timely()
    if not items or not sports: return
    try: known = {i["name"]: i["subcategory"] for i in public("icons?select=name,subcategory")}
    except (RuntimeError, ValueError): known = {}
    for it in items:
        if sport_of(it, known) in sports: it["in_season"] = sports[sport_of(it, known)]
    order = list(sports.values())  # soonest season first
    items.sort(key=lambda it: order.index(it["in_season"]) if "in_season" in it else len(order))
    job["seasons"] = [{"title": s["title"], "sport": s["rules"]["sport"], "on_home_page": s["shown"], "now": s["now"]} for s in seasons]


def known_season(id):
    with open(CALENDAR, encoding="utf-8") as f: ids = [s["id"] for s in json.load(f)["seasons"]]
    if id not in ids: sys.exit(f"no season called {id}")
    return id


def season(today):
    """The home page's seasons: rules, lineups and gaps. Reads only, and doesn't open a run."""
    seasons, ends = calendar(today)
    icons = public("icons?select=id,name,category,subcategory,last_checked,icon_charities(sources,charities(name,donation_url))&order=name")
    out, sports = [], {}
    for s in seasons:
        t = s["rules"]
        try: state = rpc("ff_season_state", p_season=s["id"])
        except RuntimeError as e: state = {"problem": str(e)[:200]}
        set_at = (state.get("set_at") or "")[:10]
        near = s["now"] or days(today, s["shown"][0]) <= 7
        people = [i for i in icons if i["subcategory"] == t["sport"]]
        sports[t["sport"]] = {
            "on_site": [{"icon_id": i["id"], "name": i["name"], "category": i["category"]} for i in people],
            "cannot_be_featured": [i["name"] for i in people if not any(c["charities"] and c["charities"]["donation_url"] for c in i["icon_charities"])],
            "unsourced": [i["name"] for i in people if any(not c["sources"] for c in i["icon_charities"])],
        }
        out.append({
            "season": s["id"], "title": s["title"], "now": s["now"], "leads_today": s["leads_today"],
            "event": s["event"], "dates_confirmed": s["confirmed"], "note": s.get("note"), "on_home_page": s["shown"], "leads": s["lead"],
            "lineup_due": "problem" not in state and near and any("award" not in g for g in t["groups"]) and (not set_at or days(set_at, today) >= t["refresh_days"]),
            "groups": [{"key": g["key"], "who": g["who"], "fills_itself": "award" in g} for g in t["groups"]],
            "sport": t["sport"], "sources": t["sources"], "lineup": state,
        })
    return {"today": today, "calendar_ends": ends, "calendar_running_out": days(today, ends) < 120, "seasons": out, "sports": sports}


def football(depth):
    """Players with a big season or a strong finish who aren't on the site and weren't checked recently. Reads only."""
    today = datetime.date.today()
    year = today.year - (today.month < 9)  # a season is named for the year it starts
    text, err = curl("-L", "-f", "-m", "90", f"{NFL_STATS}stats_player_week_{year}.csv")
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows: sys.exit(f"no {year} football statistics: {err}")
    num = lambda r, k: float(r[k] or 0)
    last = max(int(r["week"]) for r in rows)
    finish = [r for r in rows if int(r["week"]) > last - 3]
    skip = {key(i["name"]) for i in public("icons?select=name")} | set(reviewed())
    found = {}
    def leaders(rows, stat, unit, when, many, positions=None):
        for pos in positions or [None]:
            total = collections.Counter()
            for r in rows:
                if pos in (None, r["position"]): total[r["player_id"]] += num(r, stat)
            for rank, (id, n) in enumerate(total.most_common(many), 1):
                if n > 0: found.setdefault(id, []).append((rank, f"{f'{pos} ' if pos else ''}no. {rank} in {unit} {when} ({n:g})"))
    regular = [r for r in rows if r["season_type"] == "REG"]
    recent = f"in weeks {max(1, last - 2)} to {last}"
    fantasy = ("QB", "RB", "WR", "TE")
    leaders(regular, "fantasy_points_ppr", "fantasy points", "this season", depth, fantasy)
    leaders(finish, "fantasy_points_ppr", "fantasy points", recent, max(1, depth // 2), fantasy)
    for stat, unit in (("def_sacks", "sacks"), ("def_interceptions", "interceptions")):
        leaders(regular, stat, unit, "this season", max(1, depth // 2))
        leaders(finish, stat, unit, recent, max(1, depth // 6))
    who = {r["player_id"]: r for r in rows}  # the latest week, so the current team
    out = [{"name": who[id]["player_display_name"], "position": who[id]["position"], "team": who[id].get("recent_team") or who[id].get("team"),
            "why": [w for _, w in sorted(why)]} for id, why in sorted(found.items(), key=lambda x: min(x[1])[0])]
    return {"season": year, "through_week": last, "source": f"{NFL_STATS}stats_player_week_{year}.csv",
            "not_on_site": [p for p in out if key(p["name"]) not in skip]}


def next_job(dry):
    job = rpc("ff_next_job", p_dry=dry)
    done = reviewed()
    if "already_known" in job:
        known = {key(n) for n in job["already_known"]}
        job["already_known"] = sorted(job["already_known"] + [r["name"] for k, r in done.items() if k not in known])
    for it in job.get("items") or []:
        r = done.get(key(it.get("name") or ""))
        if r and it.get("source") != "backfill": it["already_reviewed"] = r
    focus(job)
    return job


def suggest(run, names):
    done, sports = reviewed(), timely()[0]
    def send(c):
        r = done.get(key(c["name"]))
        if r: return {"result": "already_reviewed", "outcome": r["result"], "again_after": r["again_after"]}
        # the queue is worked through by score, so in-season names move up it
        score = min(100, c.get("score", 50) + (15 if c.get("subcategory") in sports else 0))
        return rpc("ff_suggest", p_run=run, p_name=c["name"], p_category=c["category"], p_subcategory=c.get("subcategory"),
                   p_reason=c["reason"], p_score=score, p_source_url=c.get("source_url"))
    return each(names, lambda c: c.get("name"), send)


def link(u):
    if not isinstance(u, str) or not u.startswith(("http://", "https://")): return {"url": u, "ok": False, "why": "not a web address"}
    out, err = curl("-L", "-m", "15", "-o", os.devnull, "-A", BROWSER, "-w", "%{http_code} %{url_effective}", "--", u)
    code, _, final = out.partition(" ")
    # 401/403/406/429 usually mean "no robots", not "gone"
    state = "ok" if code.startswith("2") else "blocked" if code in ("401", "403", "406", "429") else "failed"
    return {"url": u, "state": state, "code": code, "final": final, "error": err[:120] or None}


def plain(t):
    return re.sub(r"[\W_]+", " ", html.unescape(t).replace("\u2019", "'")).lower().strip()


def quotes(claims):
    """Match every quote against its page. 'blocked' pages need checking by eye with a page reader."""
    def page(u):
        out, _ = curl("-L", "-m", "20", "-A", BROWSER, "-w", "\n%{http_code}", "--", u)
        body, _, code = out.rpartition("\n")
        body = re.sub(r"(?s)<(script|style|noscript).*?</\1>", " ", body)
        return u, code, plain(re.sub(r"<[^>]+>", " ", body))
    ev = [(c["payload"].get("icon", {}).get("name") or c["payload"].get("label"), e) for c in claims for e in c.get("evidence", [])]
    with F.ThreadPoolExecutor(10) as p: pages = {u: (code, t) for u, code, t in p.map(page, {e["url"] for _, e in ev})}
    bad = 0
    for who, e in ev:
        code, text = pages[e["url"]]
        if plain(e["quote"]) in text: continue
        bad += 1; print(f"{'NOT ON PAGE' if code.startswith('2') else 'blocked ' + code}: {who} | {e['url']} | {e['quote'][:80]}")
    print(f"{len(ev) - bad} of {len(ev)} quotes found on their pages")
    return 1 if bad else 0


def precheck(claims):
    """Everything Claude should settle before submitting: common mistakes first, then the quotes."""
    @functools.cache
    def get(u):
        # Wikidata asks scripts to say they are scripts, and slows down ones that look like a browser
        agent = "nonprofit-directory-check/1.0" if "wikidata.org" in u else BROWSER
        out, _ = curl("-L", "-m", "20", "-A", agent, "-w", "\n%{http_code} %{url_effective}", "--", u)
        body, _, tail = out.rpartition("\n"); code, _, final = tail.partition(" ")
        return code if code != "000" else "", final, body
    found, people = check.check(claims, get, org, key)
    print("Is this the right person? Compare sport, team and age:")
    for name, q, about, born in people: print(f"  {name}: {q}, {about}, born {born}")
    for who, message in found: print(f"CHECK {who}: {message}")
    print(f"{len(found)} things to check\n")
    return quotes(claims) or int(bool(found))


def noted(text, limit, needed):
    """The database cuts long notes without saying so, and takes empty ones."""
    text = (text or "").strip()
    if needed and not text: raise RuntimeError("needs a note")
    if len(text) > limit: raise RuntimeError(f"note is {len(text)} characters; the limit is {limit}")
    return text or None


def figures(run):
    """Compare every stored figure with ProPublica's latest filing and record the differences."""
    out, _ = curl("-m", "30", "-H", f"apikey: {PUBLIC}", f"{BASE}/rest/v1/charities?select=id,name,ein,entity_type,annual_revenue,net_assets,financials_year&ein=not.is.null&order=id")
    kinds = {0: "990", 1: "990-EZ", 2: "990-PF"}
    def check(c):
        try: d = json.loads(curl("-m", "20", f"{PP}organizations/{int(c['ein'])}.json")[0])
        except ValueError: return c, "couldn't read ProPublica"
        fs = d.get("filings_with_data") or []
        if not fs: return c, None if c["annual_revenue"] is None or (d.get("organization") or {}).get("revenue_amount") == c["annual_revenue"] else "figure stored but no filing found"
        f = max(fs, key=lambda x: x["tax_prd"]); net = f["totassetsend"] - (f["totliabend"] or 0); diff = []
        if c["entity_type"] is None: return c, "no figures loaded yet"
        if c["entity_type"] != kinds[f["formtype"]]: diff.append(f"type {c['entity_type']}, filed {kinds[f['formtype']]}")
        if c["financials_year"] != f["tax_prd_yr"]: diff.append(f"year {c['financials_year']}, latest {f['tax_prd_yr']}")
        elif (c["annual_revenue"], c["net_assets"]) != (f["totrevenue"], net): diff.append(f"revenue {c['annual_revenue']} / net assets {c['net_assets']}, filed {f['totrevenue']} / {net}")
        return c, "; ".join(diff) or None
    cs = json.loads(out)
    with F.ThreadPoolExecutor(6) as p: res = list(p.map(check, cs))
    bad = [{"charity_id": c["id"], "note": n} for c, n in res if n and n != "couldn't read ProPublica"]
    skipped = sum(n == "couldn't read ProPublica" for _, n in res)
    for c, n in res:
        if n: print(f"{c['name']}: {n}")
    rpc("ff_report_figures", p_run=run, p_mismatches=bad)
    print(f"{len(cs)} checked, {len(bad)} differ, {skipped} couldn't be read. Recorded for the owner.")
    return 0


def brief(x):
    """One open review item, short enough to read many at once."""
    p, now = x["payload"], x.get("current") or {}
    c = p.get("charity") or {}
    if x["kind"] == "update": new = p.get("changes") or {}
    elif x["kind"] == "recognition": new = {"award": (p.get("recognition") or {}).get("name"), "year": p.get("year"), "level": p.get("level"), "charity": c.get("name")}
    else: new = {"charity": c.get("name"), "relationship_type": p.get("relationship_type"), "significance": p.get("significance"),
                 "donation_url": c.get("donation_url"), "ein": c.get("ein"), "fiscal_sponsor": (c.get("fiscal_sponsor") or {}).get("name")}
    return {"item": x["id"], "kind": x["kind"], "question": x["question"], "why_it_is_here": x["reasons"], "recommended": x["recommendation"],
            "proposed": new, "live_now": {k: now[k] for k in new if k in now} or None,
            "gemini": {"verdict": x["verdict"], "note": x["audit_note"], "suggests": x["suggestion"]}, "claude_answered": x.get("response"),
            "sources": [{"publisher": e["publisher"], "class": e["class"], "gemini_found": e["result"]} for e in x["evidence"]],
            "saved_answer": x.get("answer")}


def review(item=None):
    """What is waiting for the owner. Reads only, and opens no run."""
    items = rpc("ff_review_open")
    if item is None: return {"open": len(items), "answered": sum(bool(x.get("answer")) for x in items), "items": [brief(x) for x in items]}
    return next((x for x in items if x["id"] == int(item)), None) or sys.exit(f"item {item} is not open")


def main(a):
    if not a or "help" in a[:1] or "-h" in a or "--help" in a: print(__doc__); return 0
    if a[0] == "next" and a[1:] not in ([], ["--dry"]): sys.exit("next opens a real run, and takes nothing but --dry")
    cmd, load = a[0], lambda p: json.load(open(p, encoding="utf-8"))
    show = lambda x: print(json.dumps(x, indent=1, ensure_ascii=False))
    if cmd == "next": show(next_job("--dry" in a))
    elif cmd == "submit":
        return each(load(a[2]), lambda c: c.get("payload", {}).get("icon", {}).get("name") or c.get("kind"), lambda c: rpc(
            "ff_submit", p_run=int(a[1]), p_kind=c["kind"], p_payload=c["payload"], p_evidence=c["evidence"],
            p_concerns=c.get("concerns", []), p_replaces=c.get("replaces"), p_response=c.get("response")))
    elif cmd == "notes":
        try: show(rpc("ff_owner_notes", p_since=a[1] if len(a) > 1 else None))
        except RuntimeError as e:
            if "ff_owner_notes" not in str(e): raise
            sys.exit("NOT SET UP: db/migrations/012_owner_notes.sql hasn't run yet. Use each reviewer_note in follow_ups instead.")
    elif cmd in ("review", "answer"):
        try:
            if cmd == "review": show(review(*a[1:2]))
            else:
                return each(load(a[1]), lambda c: c.get("item"), lambda c: rpc("ff_review_propose", p_item=c["item"], p_decision=c["decision"],
                    p_said=c.get("said"), p_note=c.get("note"), p_changes=c.get("changes")))
        except RuntimeError as e:
            if "ff_review_open" not in str(e): raise
            sys.exit("NOT SET UP: db/migrations/014_spoken_answers.sql hasn't run yet.")
    elif cmd == "check": return precheck(load(a[1]))
    elif cmd == "quotes": return quotes(load(a[1]))
    elif cmd == "withdraw":
        return each(load(a[2]), lambda c: c.get("candidate_id"), lambda c: rpc(
            "ff_withdraw", p_run=int(a[1]), p_candidate=c["candidate_id"], p_reason=c["reason"]))
    elif cmd == "figures": return figures(int(a[1]))
    elif cmd == "audit":
        return each(load(a[2]), lambda c: c.get("candidate_id"), lambda c: rpc(
            "ff_audit", p_run=int(a[1]), p_candidate=c["candidate_id"], p_verdict=c["verdict"], p_evidence=c["evidence"],
            p_note=noted(c.get("note"), 1000, c["verdict"] != "agree"), p_suggestion=c.get("suggestion"), p_concerns=c.get("concerns", [])))
    elif cmd == "suggest":
        return suggest(int(a[1]), load(a[2]))
    elif cmd == "season": show(season(a[1] if len(a) > 1 else datetime.date.today().isoformat()))
    elif cmd == "football": show(football(int(a[1]) if len(a) > 1 else 30))
    elif cmd == "season-set": show(rpc("ff_season_set", p_season=known_season(a[1]), p_picks=load(a[2])))
    elif cmd == "season-check":
        return each(load(a[2]), lambda c: c.get("icon_id"), lambda c: rpc(
            "ff_season_check", p_season=known_season(a[1]), p_icon_id=c["icon_id"], p_ok=c["ok"], p_note=c.get("note")))
    elif cmd == "season-dates":
        d = load(a[2])
        show(rpc("ff_season_dates", p_season=known_season(a[1]), p_cancelled=d.get("cancelled", False), p_shown=d.get("shown"), p_lead=d.get("lead"), p_source=d.get("source")))
    elif cmd == "finish":
        r = load(a[2]) if len(a) > 2 else {}
        show(rpc("ff_finish", p_run=int(a[1]), p_note=noted(r.get("note"), 2000, True), p_results=r.get("results", []), p_checked=r.get("checked_icon_ids", [])))
    elif cmd == "org": show(org(a[1]))
    elif cmd == "filing": show(irs.read(a[1], datetime.date.today().year))
    elif cmd == "exempt":
        d = json.loads(curl("-m", "20", f"{PP}organizations/{int(a[1].replace('-', ''))}.json")[0])
        show(irs.exempt(a[1], d.get("organization") or {}))
    elif cmd == "private": show(public("charities?select=id,name,ein,website,donation_url&entity_type=eq.990-PF&order=name"))
    elif cmd == "links":
        with F.ThreadPoolExecutor(12) as p: show([r for r in p.map(link, load(a[1])) if r.get("state") != "ok"])
    else: sys.exit(__doc__)
    return 0


if __name__ == "__main__":
    try: sys.exit(main(sys.argv[1:]))
    except RuntimeError as e: sys.exit(f"ERROR {e}")
