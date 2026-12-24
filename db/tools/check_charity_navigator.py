#!/usr/bin/env python3
"""Lists live charities that have no page on Charity Navigator.

Run it after new charities go live, and copy the result into NO_PAGE in src/lib/charityNavigator.ts.
It reads the sitemap Charity Navigator publishes for crawlers. Don't request the charity pages themselves:
their terms bar automated data gathering. Needs only Python 3 and curl."""
import concurrent.futures as F, json, re, subprocess

DB = "https://pppgqnaapmqvesoglyvf.supabase.co/rest/v1/charities?select=name,ein,icon_charities!inner(id)&ein=not.is.null"
KEY = "sb_publishable_bA6yLlgsdOk9p_Vca9FhNA_tuEMbeqm"  # public by design
SITEMAP = "https://www.charitynavigator.org/sitemaps-eins/Sitemap.xml"


def get(url, *args):
    return subprocess.run(["curl", "-sSf", "-m", "100", "--retry", "2", "--compressed", *args, url],
                          capture_output=True, text=True, check=True).stdout


def eins(url):
    return set(re.findall(r"/ein/(\d{9})<", get(url)))


shards = re.findall(r"<loc>([^<]+)</loc>", get(SITEMAP))
with F.ThreadPoolExecutor(3) as pool:
    listed = set().union(*pool.map(eins, shards))
if len(listed) < 1_000_000:
    raise SystemExit(f"Only {len(listed)} pages in the sitemap, so it looks incomplete. Nothing checked.")
charities = json.loads(get(DB, "-g", "-H", f"apikey: {KEY}"))
missing = sorted((c["ein"], c["name"]) for c in charities if c["ein"] not in listed)
print(f"{len(charities) - len(missing)} of {len(charities)} have a page. Without one:")
for ein, name in missing:
    print(f'  "{ein}", // {name}')
