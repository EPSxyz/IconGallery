"""Catches, before submitting, the mistakes the auditor has sent back most often. Used by `ff.py check`.

Each warning is a question to settle, not a verdict: fix the claim, or be sure it's right as written.
"""
import concurrent.futures as F, html, json, re, time, urllib.parse

WIRES = ("prnewswire.com", "businesswire.com", "globenewswire.com", "accesswire.com", "einpresswire.com", "newswire.com", "thegolfwire.com", "firstcallgolf.com")
SPONSOR = re.compile(r"fiscal(?:ly)?[ -]sponsor\w*|(?:program|project|fund|initiative) (?:of|at) (?:the )?[A-Z][\w.&' ]{3,60}(?:Foundation|Fund|Philanthropy|Impact)\b|donor[ -]advised fund")
BROKEN = re.compile(r"test donation|offline donation|lorem ipsum|account (?:has been )?suspended|domain (?:is )?for sale", re.I)
EIN = re.compile(r"(?:\bEIN\b|tax[ -]?(?:exempt )?id\w*)[^0-9]{0,40}(\d\d-?\d{7})\b", re.I)
ROLE = re.compile(r"\btrustees?\b|\bboard (?:member|chair)|\bboard of directors\b", re.I)
FOUNDED = re.compile(r"\b(?:co-?)?found(?:er|ed)\b|\bchair(?:man|woman|person)?\b|\b(?:his|her|their) own (?:foundation|charity)\b|\b(?:established|started|launched|created|formed) (?:the|his|her|their) (?:[\w.'&-]+ ){0,5}(?:foundation|fund|charity)\b|\bestablishment of the\b", re.I)
GIVE = re.compile(r"\b(?:donate|donation|give (?:now|today)|make a gift)\b", re.I)
PARKED = re.compile(r"""href\s*=\s*["']/lander["']|sedoparking|parkingcrew|hugedomains\.com|bodis\.com""", re.I)
WON = re.compile(r"\b(?:won|wins|winner|named|earn(?:s|ed)|receiv(?:es|ed)|recipient|honored)\b", re.I)
VAGUE = re.compile(r"\b(?:not|isn't|aren't) (?:fully |entirely |completely |quite )?clear\b|\bunclear\b", re.I)
CALLED = re.compile(r"\b(?:the|a|an|this|its|his|her|their) (?:[a-z-]+ )?foundation\b(?! of\b)")
STOP = {"the", "foundation", "inc", "fund", "of", "for", "and", "family", "charity", "charitable"}


def text_of(body):
    body = re.sub(r"(?s)<!--.*?-->|<(script|style|noscript).*?</\1>", " ", body)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", body))).replace("\u2019", "'")


def host(url):
    return re.sub(r"^www\.", "", urllib.parse.urlsplit(url or "").netloc.lower())


def bare(url):
    return re.sub(r"^https?://(www\.)?", "", url).split("#")[0].rstrip("/").lower()


def words(text):
    return re.findall(r"[a-z0-9]+", text.lower().replace("'", "").replace("\u2019", ""))


def years(text):
    """Every year a sentence claims, including those inside "2021 to 2024"."""
    found = {int(y) for y in re.findall(r"\b(?:19|20)\d\d\b", text)}
    for a, b in re.findall(r"\b((?:19|20)\d\d)\s*(?:to|through|until|-|\u2013)\s*((?:19|20)\d\d)\b", text):
        found |= set(range(int(a), int(b) + 1))
    return found


def dbpedia(ids, get):
    """The same facts from DBpedia, a copy of Wikipedia that knows each Wikidata ID. It can't say who has died."""
    query = ("SELECT ?w ?l ?b WHERE { VALUES ?w {" + " ".join(f"<http://www.wikidata.org/entity/{q}>" for q in ids) + "} "
             "?s <http://www.w3.org/2002/07/owl#sameAs> ?w ; <http://www.w3.org/2000/01/rdf-schema#label> ?l . FILTER(lang(?l) = 'en') "
             "OPTIONAL { ?s <http://dbpedia.org/ontology/birthDate> ?b } }")
    rows = []
    for attempt in range(3):  # it drops a connection now and then
        try: rows = json.loads(get(f"https://dbpedia.org/sparql?format=json&attempt={attempt}&query=" + urllib.parse.quote(query, safe=""))[2])["results"]["bindings"]; break
        except (ValueError, KeyError): pass
    out = {}
    for r in rows:
        title = r["l"]["value"]
        out[r["w"]["value"].rsplit("/", 1)[-1]] = ([title, re.sub(r" \(.*\)$", "", title)], f"\"{title}\" on Wikipedia, so check the sport, team and whether they are living",
                                                  r["b"]["value"][:4] if "b" in r else "?", False)
    return out


def button(url, body):
    """Where a page's donate button leads, if that's another page. The text or address of the link has to say so."""
    for address, label in re.findall(r"""(?is)<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>(.*?)</a>""", body):
        there = urllib.parse.urljoin(url, html.unescape(address).strip())
        if GIVE.search(text_of(label)) and there.startswith("http") and bare(there).split("?")[0] != bare(url).split("?")[0]: return there


def same_story(a, b, run=8):
    """Two news sources that are one story: both credit the same wire, or they share a run of words."""
    if all(re.search(r"\bassociated press\b|\bAP\b", e.get("publisher") or "", re.I) for e in (a, b)): return True
    x, y = words(a["quote"]), words(b["quote"])
    return bool({tuple(x[i:i + run]) for i in range(len(x) - run + 1)} & {tuple(y[i:i + run]) for i in range(len(y) - run + 1)})


def wikidata(ids, get):
    """Wikidata ID -> (names, description, birth year, has died)."""
    out, ids = {}, sorted(ids)
    for i in range(0, len(ids), 40):
        url = ("https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|aliases|descriptions|claims&languages=en|mul&ids="
               + "|".join(ids[i:i + 40]))
        for wait in (0, 10):  # Wikidata limits how fast it answers
            time.sleep(wait)
            try: found = json.loads(get(url + f"&maxage={wait}")[2]).get("entities", {}); break
            except ValueError: found = {}
        for q, e in found.items():
            names = [v["value"] for v in e.get("labels", {}).values()] + [a["value"] for v in e.get("aliases", {}).values() for a in v]
            born = [c["mainsnak"].get("datavalue", {}).get("value", {}).get("time", "")[1:5] for c in e.get("claims", {}).get("P569", [])]
            out[q] = names, e.get("descriptions", {}).get("en", {}).get("value", "no description"), born[0] if born else "?", "P570" in e.get("claims", {})
    missing = [q for q in ids if q not in out]
    if missing: out |= dbpedia(missing, get)
    return out


TIMES = {"thousand": 1e3, "k": 1e3, "million": 1e6, "m": 1e6, "billion": 1e9, "bn": 1e9}


def amounts(text):
    """[(as written, number, how finely it's rounded)], the same way as private.amounts in db/migrations/013_fuller_text.sql."""
    out = []
    for m in re.finditer(r"([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)(?:\s*(thousand|million|billion|bn|k|m)\b)?", text, re.I):
        n, times = float(m[1].replace(",", "")), TIMES.get((m[2] or "").lower(), 1)
        whole, _, decimals = m[1].replace(",", "").partition(".")
        step = times / 10 ** len(decimals) if times > 1 else 10 ** (len(whole) - len(whole.rstrip("0"))) if not decimals and n >= 10000 else 0
        out.append((m[0].strip(), n * times, step))
    return out


def check(claims, get, org, key):
    """`get(url)` returns (code, final address, body). `org(ein)` returns its ProPublica record. Returns [(who, warning)]."""
    urls, people = set(), {}
    for c in claims:
        p = c["payload"]; h = p.get("changes") or p.get("charity") or {}
        urls |= {u for u in (h.get("website"), h.get("donation_url")) if u}
        if (p.get("icon") or {}).get("wikidata_id"): people[p["icon"]["wikidata_id"]] = p["icon"]["name"]
    with F.ThreadPoolExecutor(10) as pool: pages = dict(zip(sorted(urls), pool.map(get, sorted(urls))))
    # a donate button often leads to a payment page that names who really receives the gift
    buttons = {u: b for u in pages if pages[u][0].startswith("2") and (b := button(pages[u][1] or u, pages[u][2]))}
    with F.ThreadPoolExecutor(10) as pool: pages |= dict(zip(more := sorted(set(buttons.values()) - set(pages)), pool.map(get, more)))
    known, out = wikidata(people, get), []

    for q, name in people.items():
        if q not in known: out.append((name, f"Wikidata didn't answer for {q}. Open its page and compare it by hand, or run this again in a few minutes")); continue
        names, about, born, died = known[q]
        if "disambiguation" in about: out.append((name, f"Wikidata {q} is a list of people with that name, not a person. Find the right one")); continue
        if key(name) not in {key(n) for n in names}: out.append((name, f"Wikidata {q} is for {names[:1]}"))
        if died: out.append((name, f"Wikidata {q} says this person has died"))

    for c in claims:
        p, ev = c["payload"], c.get("evidence", [])
        h = p.get("changes") or p.get("charity") or {}
        who = (p.get("icon") or {}).get("name") or p.get("label") or "?"
        warn = lambda message: out.append((who, message))
        site, give = h.get("website"), h.get("donation_url")
        quoted = " ".join(e["quote"] for e in ev)

        for x in c.get("concerns", []):
            if x != "unverified": warn(f"concern {x}: this claim will be sent back even if Gemini agrees with it. Settle the doubt and remove it if you can")

        # the owner's wording rules
        text = " ".join(h.get(k) or p.get(k) or "" for k in ("description", "mission_statement", "significance"))
        if VAGUE.search(text): warn("don't write that something is unclear. State what is true, then the facts that conflict")
        if (hit := CALLED.search(text[:1].lower() + text[1:])) and not (h.get("ein") and (org(h["ein"]) or {}).get("private_foundation")):
            warn(f"\"{hit.group(0)}\" is only for a private foundation. Any other 501(c)(3) is a \"public charity\", then \"the charity\"")

        about = h.get("description") or (p.get("changes") or {}).get("description")
        if about and len(about.split()) < 40: warn(f"the description has only {len(about.split())} words. Say more about its programs and money if the sources allow, or leave it if they don't")

        # the source has to say it
        dated = " ".join([quoted] + [e["url"] + " " + (e.get("published_on") or "") for e in ev])
        missing = sorted(years(p.get("significance") or "") - years(dated) - {int(y) for y in re.findall(r"(?:19|20)\d\d", dated)})
        if missing: warn(f"no source given for {', '.join(map(str, missing))} in the significance")
        if p.get("fuller_text"):
            have = amounts(quoted)
            loose = [raw for raw, n, step in amounts(text) if not any(abs(n - m) <= min(step / 2, m * .05) for _, m, _ in have)]
            if loose: warn(f"no quote has {', '.join(loose)}. Unless the live text has it too, this goes to the owner. Quote it, or leave out figures you worked out yourself")
            if not any(e["source_class"] == "primary" for e in ev): warn("fuller text needs a primary source, or it goes to the owner")
        if p.get("level") == "winner" and not WON.search(quoted): warn("no quote says they won")
        for e in ev:
            d = host(e["url"])
            if e["source_class"] == "primary" and d.endswith(WIRES): warn(f"{d} is a press-release wire, not a primary source")
            elif e["source_class"] == "primary" and d.endswith((".edu", ".gov")) and d != host(site):
                warn(f"{d} is primary only if it runs the charity or gave the award")
            elif e["source_class"] == "news" and d.endswith((".edu", ".gov")):
                warn(f"{d} is news only if it's a newsroom, such as a student paper. An event or press page is `other`")

        news = [e for e in ev if e["source_class"] == "news"]
        if not any(e["source_class"] == "primary" for e in ev) and any(host(a["url"]) != host(b["url"]) and same_story(a, b) for i, a in enumerate(news) for b in news[i + 1:]):
            warn("two of the news sources look like one wire story, which counts once. Find a primary source or a second newsroom's own report")
        if p.get("relationship_type") == "Supporter" and ROLE.search(quoted + " " + " ".join(re.sub(r"[-_/]", " ", e["url"]) for e in ev)):
            warn("a source mentions a board or trustee role. If it's this person's, Ambassador may fit better than Supporter")

        if p.get("relationship_type") in ("Supporter", "Ambassador") and (hit := FOUNDED.search(quoted)):
            warn(f"a source says \"{hit.group(0)}\". If that's this person and this charity, use Founder, or Ambassador for a chair, and source it")

        # the right organization, its sponsor, and a donate page that works
        if site and not pages[site][0].startswith(("2", "401", "403", "406", "429")):
            warn(f"website answered {pages[site][0] or 'nothing'}, so it may be parked or out of date: {site}")
        elif site and PARKED.search(pages[site][2]): warn(f"website looks parked, with nobody using it: {site}")
        if site and pages[site][0].startswith("2") and p.get("charity"):
            name = [w for w in words(h.get("name", "")) if w not in STOP]
            page = set(words(text_of(pages[site][2])))
            if name and page and len(page) > 30 and sum(w in page for w in name) < len(name) / 2:
                warn(f"{site} doesn't seem to name {h.get('name')}")
        if h.get("ein"):
            shown = {n.replace("-", "") for u in {site, give} - {None} for n in EIN.findall(text_of(pages[u][2]))}
            if shown and h["ein"].replace("-", "") not in shown: warn(f"tax ID {h['ein']} isn't the one on its own pages ({', '.join(sorted(shown))}). Find out which is right, and who receives the gift")
        own = p.get("icon") and set(words(p["icon"]["name"])) & set(words(h.get("name", "")))
        if p.get("relationship_type") != "Fiscally sponsored program" and (own or p.get("relationship_type") == "Founder"):
            for u in sorted({site, give, buttons.get(site), buttons.get(give)} - {None}):
                hit = SPONSOR.search(text_of(pages[u][2]))
                if hit: warn(f"possible fiscal sponsor on {u}: \"{hit.group(0)}\"")
                elif u == buttons.get(site) and not h.get("ein") and pages[u][0] in ("401", "403", "406", "429"):
                    warn(f"no tax ID, and its donate button leads to a page this can't read. Open it to see who receives the gift: {u}")
        if give:
            code, final, body = pages[give]
            if not code.startswith("2"): warn(f"donate link answered {code or 'nothing'}, so Gemini may not be able to open it: {give}")
            else:
                if bare(final) != bare(give): warn(f"donate link lands elsewhere: {give} -> {final}")
                hit = BROKEN.search(text_of(body))
                there = buttons.get(give)
                if there and not pages[there][0].startswith(("2", "401", "403", "406", "429")): warn(f"the donate page's button leads to a page that answered {pages[there][0] or 'nothing'}: {there}")
                elif there and pages[there][0].startswith("2"):
                    name, page = [w for w in words(h.get("name", "")) if w not in STOP], set(words(text_of(pages[there][2])))
                    if name and len(page) > 30 and sum(w in page for w in name) < len(name) / 2:
                        warn(f"the donate page's button leads to a page that doesn't name {h.get('name')}, so another group may get the gift: {there}")
                if hit: warn(f"donate page looks unfinished or broken (\"{hit.group(0)}\"): {give}")
            if not any(bare(e["url"]) == bare(give) for e in ev):
                record = org(h["ein"]) if h.get("ein") else {}
                if record.get("private_foundation") or (p.get("changes") and host(give) != host(site)): warn(f"no evidence quotes the donate page: {give}")

    return out, [(name, q, *known[q][1:3]) for q, name in people.items() if q in known]
