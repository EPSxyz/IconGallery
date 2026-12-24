#!/usr/bin/env python3
"""FanFunds pipeline helper. Needs only Python 3 and curl.

  ff.py next [--dry]              get today's job (prints JSON; job "none" means stop)
  ff.py quotes claims.json        Claude: check every quote really is on its page (do this before submit)
  ff.py submit RUN claims.json    Claude: submit a list of claims
  ff.py withdraw RUN drops.json   Claude: drop claims that were sent back and can't be supported
  ff.py audit RUN verdicts.json   Gemini: record a list of verdicts
  ff.py suggest RUN names.json    either: add names to the research queue
  ff.py finish RUN report.json    close the run
  ff.py page URL                  Gemini: read a source page of a waiting claim, fetched by the database
  ff.py org "name" | ff.py org EIN    look up a US nonprofit on ProPublica
  ff.py figures RUN               Gemini: compare stored financial figures with ProPublica
  ff.py links urls.json           check whether a list of URLs loads

The agent key is normally added to requests by the platform's network secret (header x-agent-key).
FF_AGENT_KEY is only for local testing."""
import concurrent.futures as F, datetime, html, json, os, re, subprocess, sys, unicodedata, urllib.parse as U

BASE = os.environ.get("FF_URL", "https://pppgqnaapmqvesoglyvf.supabase.co")
PUBLIC = "sb_publishable_bA6yLlgsdOk9p_Vca9FhNA_tuEMbeqm"  # public by design
PP = "https://projects.propublica.org/nonprofits/api/v2/"
REVIEWED = os.environ.get("FF_REVIEWED", "/mnt/project-files/pipeline/reviewed.json")  # private, only in the Claude project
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


def text_of(body):
    body = re.sub(r"(?is)<(script|style|noscript|svg)\b.*?</\1>", " ", body)
    body = re.sub(r"(?i)<(br|/p|/div|/li|/h[1-6]|/tr)\b[^>]*>", "\n", body)
    body = html.unescape(re.sub(r"(?s)<[^>]+>", " ", body)).replace("\xa0", " ")
    return re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t\r]+", " ", body)).strip()


def page(u):
    """The database fetches the pages waiting claims cite, because some platforms block every other site."""
    r = rpc("ff_page", p_url=u)
    if r["state"] == "waiting": print("NOT FETCHED YET: the database fetches pages every five minutes. Try again in ten."); return 2
    if r["state"] != "ok": print(f"DID NOT LOAD: {r['error'] or 'the site answered ' + str(r['status'])}. Try your own browser before calling it unreachable."); return 1
    print(f"[{u} fetched {r['fetched_at']}]")
    print(text_of(r["content"]) if "json" not in (r["content_type"] or "") else r["content"])
    return 0


def org(q):
    if q.replace("-", "").isdigit():
        u = f"{PP}organizations/{int(q.replace('-', ''))}.json"
        try: d = json.loads(curl("-m", "20", u)[0])
        except ValueError:  # ProPublica is out of reach here: use the database's copy
            r = rpc("ff_page", p_url=u)
            if r["state"] != "ok": raise RuntimeError(f"ProPublica record not available ({r['state']}). Try again in a few minutes.")
            d = json.loads(r["content"])
        o, fs = d.get("organization") or {}, d.get("filings_with_data") or []
        latest = max(fs, key=lambda f: f["tax_prd"]) if fs else {}
        return {k: o.get(k) for k in ("ein", "name", "address", "city", "state", "exempt_organization_status_code")} | {"latest_filing_year": latest.get("tax_prd_yr")}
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


def next_job(dry):
    job = rpc("ff_next_job", p_dry=dry)
    done = reviewed()
    if "already_known" in job:
        known = {key(n) for n in job["already_known"]}
        job["already_known"] = sorted(job["already_known"] + [r["name"] for k, r in done.items() if k not in known])
    for it in job.get("items") or []:
        r = done.get(key(it.get("name") or ""))
        if r and it.get("source") != "backfill": it["already_reviewed"] = r
    return job


def suggest(run, names):
    done = reviewed()
    def send(c):
        r = done.get(key(c["name"]))
        if r: return {"result": "already_reviewed", "outcome": r["result"], "again_after": r["again_after"]}
        return rpc("ff_suggest", p_run=run, p_name=c["name"], p_category=c["category"], p_subcategory=c.get("subcategory"),
                   p_reason=c["reason"], p_score=c.get("score", 50), p_source_url=c.get("source_url"))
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
    if cs and skipped == len(cs):
        print("ProPublica can't be reached from here, so nothing was compared and the last result stands. The database refreshes the figures itself.")
        return 0
    for c, n in res:
        if n: print(f"{c['name']}: {n}")
    rpc("ff_report_figures", p_run=run, p_mismatches=bad)
    print(f"{len(cs)} checked, {len(bad)} differ, {skipped} couldn't be read. Recorded for the owner.")
    return 0


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return 0
    cmd, load = a[0], lambda p: json.load(open(p, encoding="utf-8"))
    show = lambda x: print(json.dumps(x, indent=1, ensure_ascii=False))
    if cmd == "next": show(next_job("--dry" in a))
    elif cmd == "submit":
        return each(load(a[2]), lambda c: c.get("payload", {}).get("icon", {}).get("name") or c.get("kind"), lambda c: rpc(
            "ff_submit", p_run=int(a[1]), p_kind=c["kind"], p_payload=c["payload"], p_evidence=c["evidence"],
            p_concerns=c.get("concerns", []), p_replaces=c.get("replaces"), p_response=c.get("response")))
    elif cmd == "quotes": return quotes(load(a[1]))
    elif cmd == "withdraw":
        return each(load(a[2]), lambda c: c.get("candidate_id"), lambda c: rpc(
            "ff_withdraw", p_run=int(a[1]), p_candidate=c["candidate_id"], p_reason=c["reason"]))
    elif cmd == "figures": return figures(int(a[1]))
    elif cmd == "audit":
        return each(load(a[2]), lambda c: c.get("candidate_id"), lambda c: rpc(
            "ff_audit", p_run=int(a[1]), p_candidate=c["candidate_id"], p_verdict=c["verdict"], p_evidence=c["evidence"],
            p_note=c.get("note"), p_suggestion=c.get("suggestion"), p_concerns=c.get("concerns", [])))
    elif cmd == "suggest":
        return suggest(int(a[1]), load(a[2]))
    elif cmd == "finish":
        r = load(a[2]) if len(a) > 2 else {}
        show(rpc("ff_finish", p_run=int(a[1]), p_note=r.get("note"), p_results=r.get("results", []), p_checked=r.get("checked_icon_ids", [])))
    elif cmd == "page": return page(a[1])
    elif cmd == "org": show(org(a[1]))
    elif cmd == "links":
        with F.ThreadPoolExecutor(12) as p: show([r for r in p.map(link, load(a[1])) if r.get("state") != "ok"])
    else: sys.exit(__doc__)
    return 0


if __name__ == "__main__":
    try: sys.exit(main(sys.argv[1:]))
    except RuntimeError as e: sys.exit(f"ERROR {e}")
