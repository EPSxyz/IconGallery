#!/usr/bin/env python3
"""Checks pipeline/check.py on made-up claims. No network needed."""
import json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import check, ff

check.time.sleep = lambda seconds: None

PAGES = {
    "https://good.org": ("200", "https://good.org/", "<p>The Sample Hoops Foundation helps children.</p>"),
    "https://good.org/donate": ("200", "https://good.org/donate/", "<p>Give today</p>"),
    "https://hosted.org": ("200", "https://hosted.org/", "<p>The fund is fiscally sponsored by Big Host.</p>"),
    "https://hidden.org": ("200", "https://hidden.org/", "<!-- fiscally sponsored by nobody --><p>Hello</p>"),
    "https://moved.org/donate": ("200", "https://moved.org/wp-signup.php", "<p>Register</p>"),
    "https://test.org/donate": ("200", "https://test.org/donate", "<p>Test Donation</p>"),
    "https://shut.org/donate": ("403", "https://shut.org/donate", ""),
    "https://other.org": ("200", "https://other.org/", "<p>" + " ".join(f"word{i}" for i in range(40)) + "</p>"),
}
PAGES["https://gone.org"] = ("", "https://gone.org", "")
PAGES["https://robots.org"] = ("403", "https://robots.org", "")
PAGES["https://parked.org"] = ("200", "https://parked.org/", '<script>window.location.href="/lander"</script>')
PAGES["https://taxid.org"] = ("200", "https://taxid.org/", "<p>Sample Hoops Foundation. Tax ID: 12-3456789</p>")
PAGES["https://pay.org/sample"] = ("200", "https://pay.org/sample", "<p>Operating through a fiscal sponsorship with Big Host.</p>")
PAGES["https://button.org"] = ("200", "https://button.org/", '<p>Sample Hoops Foundation</p><a href="https://pay.org/sample"><b>Donate now</b></a>')
PAGES["https://button.org/shut"] = ("200", "https://button.org/shut", '<a href="https://shut.org/donate">Donate</a>')
PAGES["https://button.org/other"] = ("200", "https://button.org/other", '<p>Sample Hoops Foundation</p><a href="https://other.org">Donate</a>')
PAGES["https://button.org/gone"] = ("200", "https://button.org/gone", '<a href="/missing">Donate</a>')
PAGES["https://button.org/missing"] = ("404", "https://button.org/missing", "Not found")
PEOPLE = {"Q4": ("Pat Sample", False), "Q1": ("Pat Sample", False), "Q2": ("Someone Else", False), "Q3": ("Pat Sample", True)}


def get(url):
    if "dbpedia.org" in url:
        return "200", url, json.dumps({"results": {"bindings": [{"w": {"value": "http://www.wikidata.org/entity/Q9"}, "l": {"value": "Pat Sample (golfer)"}}] if "Q9" in url else []}})
    if "wikidata.org" not in url: return PAGES[url]
    if "Q9" in url or "Q8" in url: return "429", url, "Too many requests"
    ids = url.split("&ids=")[1].split("&")[0].split("|")
    return "200", url, json.dumps({"entities": {q: {"labels": {"en": {"value": PEOPLE[q][0]}}, "descriptions": {"en": {"value": "Wikimedia disambiguation page" if q == "Q4" else "athlete"}}, "claims": {"P570": []} if PEOPLE[q][1] else {}} for q in ids}})


def found(q="Q1", site="https://good.org", give=None, kind="Supporter", text="Helped in 2024.", quote="Pat Sample helped in 2024", url="https://news.com/a", source="news", also=(), ein=None, concerns=(), **more):
    claim = {"payload": {"icon": {"name": "Pat Sample", "wikidata_id": q}, "relationship_type": kind, "significance": text,
                         "charity": {"name": "Sample Hoops Foundation", "website": site, "donation_url": give, "ein": ein}, **more},
             "evidence": [{"url": url, "quote": quote, "source_class": source}, *also], "concerns": list(concerns)}
    return " ".join(m for _, m in check.check([claim], get, lambda ein: {}, ff.key)[0])


CASES = [
    ("a good claim", dict(give="https://good.org/donate"), ""),
    ("another person", dict(q="Q2"), "is for"),
    ("someone who died", dict(q="Q3"), "has died"),
    ("a person Wikidata wouldn't confirm but DBpedia does", dict(q="Q9"), ""),
    ("a person neither would confirm", dict(q="Q8"), "didn't answer"),
    ("a year with no source", dict(text="Helped from 2022 to 2024."), "2022, 2023"),
    ("a winner on a nominee list", dict(level="winner"), "no quote says they won"),
    ("a wire as primary", dict(source="primary", url="https://www.prnewswire.com/a"), "press-release wire"),
    ("a university as primary", dict(source="primary", url="https://sample.edu/a"), "primary only if"),
    ("a hidden sponsor", dict(site="https://hosted.org", kind="Founder"), "possible fiscal sponsor"),
    ("a sponsor only in a comment", dict(site="https://hidden.org", kind="Founder"), ""),
    ("a donate link that moved", dict(give="https://moved.org/donate"), "lands elsewhere"),
    ("a test donate form", dict(give="https://test.org/donate"), "unfinished or broken"),
    ("a blocked donate page", dict(give="https://shut.org/donate"), "answered 403"),
    ("another group's website", dict(site="https://other.org"), "doesn't seem to name"),
    ("a website that doesn't answer", dict(site="https://gone.org"), "answered nothing"),
    ("a parked website", dict(site="https://parked.org"), "looks parked"),
    ("a website that blocks robots", dict(site="https://robots.org"), ""),
    ("one wire story on two sites", dict(also=[{"url": "https://other-news.com/b", "source_class": "news",
        "quote": "Pat Sample helped in 2024 and gave ten thousand dollars to the group"}], quote="Pat Sample helped in 2024 and gave ten thousand dollars today"), "one wire story"),
    ("two newsrooms' own reports", dict(also=[{"url": "https://other-news.com/b", "source_class": "news", "quote": "Sample gave to the charity"}]), ""),
    ("a trustee called a supporter", dict(quote="Pat Sample, a trustee since 2024"), "board or trustee role"),
    ("a tax ID the charity's site contradicts", dict(site="https://taxid.org", ein="987654321"), "isn't the one on its own pages"),
    ("a tax ID the charity's site confirms", dict(site="https://taxid.org", ein="123456789"), ""),
    ("a list of people with one name", dict(q="Q4"), "a list of people"),
    ("a founder called a supporter", dict(quote="Pat Sample established the Sample Hoops Foundation in 2024"), "use Founder"),
    ("an event page as news", dict(url="https://sample.edu/news/a"), "news only if"),
    ("a sponsor named only behind the donate button", dict(site="https://button.org", kind="Founder"), "possible fiscal sponsor"),
    ("a donate button that can't be read, and no tax ID", dict(site="https://button.org/shut", kind="Founder"), "who receives the gift"),
    ("a donate button for another group", dict(site="https://button.org", give="https://button.org/other"), "another group may get the gift"),
    ("a donate button that is broken", dict(site="https://button.org", give="https://button.org/gone"), "answered 404"),
    ("a public charity called a foundation", dict(text="Helped the foundation in 2024."), "only for a private foundation"),
    ("an official name with Foundation in it", dict(text="Helped the Sample Hoops Foundation in 2024."), ""),
    ("vague wording", dict(text="Helped in 2024. Its setup is not fully clear."), "don't write that"),
    ("fuller text with a number no quote has", dict(text="Gave $3 million in 2024.", quote="Pat Sample gave 2683343 in 2024", fuller_text=True, source="primary", url="https://good.org/a"), "no quote has 3 million"),
    ("fuller text with a rounded number", dict(text="Gave $2.7 million in 2024.", quote="Pat Sample gave 2683343 in 2024", fuller_text=True, source="primary", url="https://good.org/a"), ""),
    ("an open concern", dict(concerns=["ein_uncertain"]), "will be sent back"),
]
bad = 0
for name, args, want in CASES:
    said = found(**args)
    if (want not in said) if want else said: bad += 1; print(f"FAILED {name}: {said or 'no warning'}")
# Asking for help, or a mistyped option, must never open a run.
calls = []
ff.rpc = lambda name, **k: calls.append(name) or {}
out, sys.stdout = sys.stdout, open(os.devnull, "w")
for args in (["--help"], ["help"], ["next", "--help"], ["next", "-h"], ["next", "help"], ["next", "--dyr"], ["finish", "1", "--help"]):
    try: ff.main(args)
    except SystemExit: pass
sys.stdout = out
if calls: bad += 1; print(f"FAILED asking for help called the database: {calls}")
CASES.append("help")
print(f"{len(CASES) - bad} of {len(CASES)} passed")
sys.exit(bool(bad))
