#!/usr/bin/env python3
"""FanFunds pipeline helper. Needs only Python 3 and curl.

  ff.py next [--dry]              get today's job (prints JSON; job "none" means stop)
  ff.py submit RUN claims.json    Claude: submit a list of claims
  ff.py audit RUN verdicts.json   Gemini: record a list of verdicts
  ff.py suggest RUN names.json    either: add names to the research queue
  ff.py finish RUN report.json    close the run
  ff.py org "name" | ff.py org EIN    look up a US nonprofit on ProPublica
  ff.py links urls.json           check whether a list of URLs loads

The agent key is normally added to requests by the platform's network secret (header x-agent-key).
FF_AGENT_KEY is only for local testing."""
import concurrent.futures as F, json, os, subprocess, sys, urllib.parse as U

BASE = os.environ.get("FF_URL", "https://pppgqnaapmqvesoglyvf.supabase.co")
PUBLIC = "sb_publishable_bA6yLlgsdOk9p_Vca9FhNA_tuEMbeqm"  # public by design
PP = "https://projects.propublica.org/nonprofits/api/v2/"
BROWSER = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"


def curl(*args, stdin=None):
    r = subprocess.run(["curl", "-sS", *args], input=stdin, capture_output=True, text=True)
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
        return {k: o.get(k) for k in ("ein", "name", "address", "city", "state", "exempt_organization_status_code")} | {"latest_filing_year": latest.get("tax_prd_yr")}
    d = json.loads(curl("-m", "20", f"{PP}search.json?q={U.quote(q)}")[0])
    return [{"ein": str(o["ein"]).zfill(9), "name": o["name"], "city": o["city"], "state": o["state"]} for o in (d.get("organizations") or [])[:10]]


def link(u):
    if not isinstance(u, str) or not u.startswith(("http://", "https://")): return {"url": u, "ok": False, "why": "not a web address"}
    out, err = curl("-L", "-m", "15", "-o", os.devnull, "-A", BROWSER, "-w", "%{http_code} %{url_effective}", "--", u)
    code, _, final = out.partition(" ")
    # 401/403/406/429 usually mean "no robots", not "gone"
    state = "ok" if code.startswith("2") else "blocked" if code in ("401", "403", "406", "429") else "failed"
    return {"url": u, "state": state, "code": code, "final": final, "error": err[:120] or None}


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return 0
    cmd, load = a[0], lambda p: json.load(open(p, encoding="utf-8"))
    show = lambda x: print(json.dumps(x, indent=1, ensure_ascii=False))
    if cmd == "next": show(rpc("ff_next_job", p_dry="--dry" in a))
    elif cmd == "submit":
        return each(load(a[2]), lambda c: c.get("payload", {}).get("icon", {}).get("name") or c.get("kind"), lambda c: rpc(
            "ff_submit", p_run=int(a[1]), p_kind=c["kind"], p_payload=c["payload"], p_evidence=c["evidence"],
            p_concerns=c.get("concerns", []), p_replaces=c.get("replaces")))
    elif cmd == "audit":
        return each(load(a[2]), lambda c: c.get("candidate_id"), lambda c: rpc(
            "ff_audit", p_run=int(a[1]), p_candidate=c["candidate_id"], p_verdict=c["verdict"], p_evidence=c["evidence"],
            p_note=c.get("note"), p_suggestion=c.get("suggestion"), p_concerns=c.get("concerns", [])))
    elif cmd == "suggest":
        return each(load(a[2]), lambda c: c.get("name"), lambda c: rpc(
            "ff_suggest", p_run=int(a[1]), p_name=c["name"], p_category=c["category"], p_subcategory=c.get("subcategory"),
            p_reason=c["reason"], p_score=c.get("score", 50), p_source_url=c.get("source_url")))
    elif cmd == "finish":
        r = load(a[2]) if len(a) > 2 else {}
        show(rpc("ff_finish", p_run=int(a[1]), p_note=r.get("note"), p_results=r.get("results", []), p_checked=r.get("checked_icon_ids", [])))
    elif cmd == "org": show(org(a[1]))
    elif cmd == "links":
        with F.ThreadPoolExecutor(12) as p: show([r for r in p.map(link, load(a[1])) if r.get("state") != "ok"])
    else: sys.exit(__doc__)
    return 0


if __name__ == "__main__":
    try: sys.exit(main(sys.argv[1:]))
    except RuntimeError as e: sys.exit(f"ERROR {e}")
