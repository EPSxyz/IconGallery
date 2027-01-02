"""Reads a charity's own tax return and its tax-exempt status from the IRS's public files. Used by `ff.py filing EIN` and `ff.py exempt EIN`.

The IRS publishes e-filed returns in very large zip files, so this fetches only the one return. Needs only Python 3 and curl."""
import concurrent.futures as F, csv, datetime, io, os, struct, subprocess, tempfile, time, zipfile, xml.etree.ElementTree as ET

IRS = "https://apps.irs.gov/pub/epostcard/990/xml"
BULK = "https://apps.irs.gov/pub/epostcard/data-download-"
FIGURES = {  # our name: where each form keeps it
    "revenue": ("CYTotalRevenueAmt", "TotalRevenueAmt", "TotalRevAndExpnssAmt"),
    "gifts_received": ("CYContributionsGrantsAmt", "ContributionsGiftsGrantsEtcAmt", "ContriRcvdRevAndExpnssAmt"),
    "expenses": ("CYTotalExpensesAmt", "TotalExpensesAmt", "TotalExpensesRevAndExpnssAmt"),
    "program_expenses": ("TotalProgramServiceExpensesAmt",),
    "grants_paid": ("CYGrantsAndSimilarPaidAmt", "GrantsAndSimilarAmountsPaidAmt", "ContriPaidRevAndExpnssAmt"),
    "fundraising_expenses": ("CYTotalFundraisingExpenseAmt",),
    "net_assets_at_year_end": ("NetAssetsOrFundBalancesEOYAmt", "TotNetAstOrFundBalancesEOYAmt"),
}


class Remote(io.RawIOBase):
    """Reads parts of a file on the web."""
    def __init__(self, url):
        self.url, self.at = url, 0
        head = self.curl("-I").decode("latin-1").lower()
        self.size = int(head.rsplit("content-length:", 1)[1].split()[0])
    def curl(self, *args):
        for wait in (0, 2, 5, 10):  # the IRS drops a connection now and then
            time.sleep(wait)
            r = subprocess.run(["curl", "-sSf", "-m", "60", *args, self.url], capture_output=True)
            if r.returncode == 0: return r.stdout
        raise OSError(r.stderr.decode(errors="replace").strip())
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at
    def seek(self, n, how=0):
        self.at = n + (0, self.at, self.size)[how]; return self.at
    def read(self, n=-1):
        n = min(n if n >= 0 else self.size, self.size - self.at)
        if n <= 0: return b""
        data = self.curl("-r", f"{self.at}-{self.at + n - 1}")
        self.at += len(data); return data


def index(year):
    """The IRS's list of returns it published in a year, kept for the day."""
    path = os.path.join(tempfile.gettempdir(), f"irs_index_{year}_{datetime.date.today()}.csv")
    if not os.path.exists(path):
        r = subprocess.run(["curl", "-sSf", "-m", "300", "-o", path + ".part", f"{IRS}/{year}/index_{year}.csv"], capture_output=True, text=True)
        if r.returncode: return None
        os.replace(path + ".part", path)
    return path


def returns(ein, this_year):
    """This charity's e-filed returns, newest tax year first, and the latest version of each year first."""
    found, missing = [], []
    for year in range(this_year, this_year - 4, -1):
        path = index(year)
        if not path: missing.append(year); continue
        with open(path, encoding="utf-8", errors="replace", newline="") as f:
            head = [h.strip() for h in f.readline().split(",")]
            found += [dict(zip(head, next(csv.reader([line])))) for line in f if ein in line]
    found = [r for r in found if r.get("EIN", "").zfill(9) == ein and not r.get("RETURN_TYPE", "").startswith("990T")]  # a 990-T only reports business income
    return sorted(found, key=lambda r: (r["TAX_PERIOD"], r["OBJECT_ID"]), reverse=True), missing


def summary(xml):
    """The parts of a return that help describe a charity."""
    root = ET.fromstring(xml)
    for e in root.iter(): e.tag = e.tag.rsplit("}", 1)[-1]
    form = next((e for e in root.iter() if e.tag in ("IRS990", "IRS990EZ", "IRS990PF")), root)
    text = lambda e, *tags: next((" ".join(x.text.split()) for t in tags for x in e.iter(t) if x.text and x.text.strip()), None)
    number = lambda e, *tags: int(float(v)) if (v := text(e, *tags)) else None
    programs = []
    for e in [form] + [x for x in form if x.tag.startswith("ProgSrvcAccom") or x.tag in ("ProgramSrvcAccomplishmentGrp", "SummaryOfDirectChrtblActyGrp")]:
        own = e if e is not form else [x for x in form if x.tag in ("Desc", "ExpenseAmt", "GrantAmt")]
        box = ET.Element("x"); box.extend(list(own))
        said = text(box, "Desc", "DescriptionProgramSrvcAccomTxt", "Description1Txt")
        if said: programs.append({"text": said, "spent": number(box, "ExpenseAmt", "ProgramServiceExpensesAmt", "Expenses1Amt"), "of_which_grants": number(box, "GrantAmt", "GrantsAndAllocationsAmt")})
    people = [{"for": text(g, "GrantTypeTxt"), "people": number(g, "RecipientCnt"), "amount": number(g, "CashGrantAmt")} for g in root.iter("GrantsOtherAsstToIndivInUSGrp")]
    grants = [{"to": text(g, "BusinessNameLine1Txt", "RecipientPersonNm"), "amount": number(g, "CashGrantAmt", "Amt"), "for": text(g, "PurposeOfGrantTxt", "GrantOrContributionPurposeTxt")}
              for tag in ("RecipientTable", "GrantOrContributionPdDurYrGrp") for g in root.iter(tag)]
    return {"form": {"IRS990": "990", "IRS990EZ": "990-EZ", "IRS990PF": "990-PF"}.get(form.tag), "year_ended": text(root, "TaxPeriodEndDt"),
            "amended": any(e.tag == "AmendedReturnInd" for e in root.iter()), "final_return": any(e.tag == "FinalReturnInd" for e in root.iter()),
            "mission": text(form, "MissionDesc", "ActivityOrMissionDesc", "PrimaryExemptPurposeTxt"),
            "figures": {k: v for k, tags in FIGURES.items() if (v := number(form, *tags)) is not None},
            "programs": programs, "grants_to_people": people, "largest_grants": sorted(grants, key=lambda g: -(g["amount"] or 0))[:10], "grants_listed": len(grants)}


def member(z, name):
    """One file from a remote zip. Some IRS zips use Deflate64, which Python can't read but the `unzip` command can."""
    i = z.getinfo(name)
    if i.compress_type != 9: return z.read(name)
    z.fp.seek(i.header_offset)
    skip = struct.unpack("<HH", z.fp.read(30)[26:30])
    z.fp.seek(i.header_offset + 30 + sum(skip))
    data, n = z.fp.read(i.compress_size), b"r.xml"
    about = struct.pack("<HHHHHIIIHH", 45, 0, 9, 0, 33, i.CRC, i.compress_size, i.file_size, len(n), 0)
    local = b"PK\3\4" + about + n + data
    listing = b"PK\1\2" + struct.pack("<H", 45) + about + struct.pack("<HHHII", 0, 0, 0, 0, 0) + n
    end = b"PK\5\6" + struct.pack("<HHHHIIH", 0, 0, 1, 1, len(listing), len(local), 0)
    with tempfile.NamedTemporaryFile(suffix=".zip") as f:
        f.write(local + listing + end); f.flush()
        r = subprocess.run(["unzip", "-p", f.name], capture_output=True)
    if r.returncode: raise OSError("unzip couldn't read this return")
    return r.stdout


def read(ein, this_year):
    ein = ein.replace("-", "").zfill(9)
    found, missing = returns(ein, this_year)
    out = {"ein": ein, "page_to_cite": f"https://projects.propublica.org/nonprofits/organizations/{int(ein)}"}
    if missing: out["lists_not_read"] = missing
    for n, r in enumerate(found[:4]):
        bundle = r["XML_BATCH_ID"].strip()
        # the IRS's list sometimes names the wrong part of a month's files (05A for 05B), so try the other parts too
        month, part = bundle[:-1], bundle[-1:].upper()
        for bundle in [month + x for x in [part] + [x for x in "ABCD" if x != part]]:
            try:
                z = zipfile.ZipFile(Remote(f"{IRS}/{bundle[:4]}/{bundle}.zip"))
                name = next((x for x in z.namelist() if r["OBJECT_ID"] in x), None)
                if not name: why = "it isn't in the file the IRS lists"; continue
                out |= summary(member(z, name))
                return out | {"file": f"{bundle}.zip, {r['OBJECT_ID']}_public.xml"}
            except (OSError, NotImplementedError, zipfile.BadZipFile) as e: why = str(e)
        out.setdefault("could_not_read", []).append(f"return for {r['TAX_PERIOD']}: {why}")
    return out | {"problem": "no e-filed return could be read. Small charities may send only a postcard, and recent returns can take months to appear"}


def rows(name, ein):
    """One charity's lines in an IRS bulk file, kept for the day. None if the file can't be read."""
    path = os.path.join(tempfile.gettempdir(), f"irs_{name}_{datetime.date.today()}.zip")
    if not os.path.exists(path):
        r = subprocess.run(["curl", "-sSf", "-m", "500", "--retry", "3", "-o", path + ".part", f"{BULK}{name}.zip"], capture_output=True)
        if r.returncode: return None
        os.replace(path + ".part", path)
    try:
        with zipfile.ZipFile(path) as z, z.open(z.namelist()[0]) as f:
            return [line.decode("utf-8", "replace").strip().split("|") for line in f if line.startswith(ein.encode())]
    except (OSError, zipfile.BadZipFile): return None


def exempt(ein, record):
    """What IRS records say about a charity's tax-exempt status. `record` is the IRS master file entry, from ProPublica's API."""
    ein = ein.replace("-", "").zfill(9)
    with F.ThreadPoolExecutor(3) as pool: listed, revoked, cards = pool.map(lambda n: rows(n, ein), ("pub78", "revocation", "epostcard"))
    unread = [n for n, v in (("list of exempt charities", listed), ("revocations", revoked), ("postcards", cards)) if v is None]
    lost = [{"revoked_on": r[9], "reinstated_on": r[11] if len(r) > 11 and r[11] else None} for r in revoked or []]
    return {"ein": ein, "name": record.get("name"),
            "on_irs_list_of_exempt_charities": None if listed is None else bool(listed), "irs_list_entry": "|".join(listed[0]) if listed else None,
            "exempt_since": (record.get("ruling_date") or "")[:7] or None, "section": f"501(c)({record['subsection_code']})" if record.get("subsection_code") else None,
            "coded_as_church": record.get("foundation_code") == 10 or record.get("filing_requirement_code") in (6, 13),
            "group_exemption": record.get("exemption_number") and {"number": str(record["exemption_number"]).zfill(4), "role": {6: "central organization", 8: "central organization", 7: "member", 9: "member"}.get(record.get("affiliation_code"), "unknown")} or None, "automatic_revocations": None if revoked is None else lost,
            "latest_postcard_year": None if cards is None else max((r[1] for r in cards), default=None),
            "page_to_cite": f"https://projects.propublica.org/nonprofits/organizations/{int(ein)}",
            "letter": "Letters from 2014 on are at https://apps.irs.gov/app/eos/ (search by tax ID; it opens only in a browser)"} | ({"could_not_read": unread} if unread else {})
