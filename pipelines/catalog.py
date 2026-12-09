"""Global make/model catalogue from Wikidata (CC0 data).

Writes:
  site/data/catalog/index.json   -> [{make, slug, country, models}]  (brands sorted by model count)
  site/data/catalog/<slug>.json  -> [{id, model, from, to, image}]    (models of one brand)
"""
import re
import time
from collections import defaultdict
from urllib.parse import urlparse

from .common import DATA, get_json, session, slug, write_json

ENDPOINT = "https://query.wikidata.org/sparql"

# Items that are an "automobile model" (Q3231690) or "automobile generation" (Q59773381),
# with their manufacturer (P176) or brand (P1716).
# Kept deliberately light: the public endpoint stops queries after 60 seconds.
QUERY = """
SELECT ?model ?modelLabel ?brand ?brandLabel ?maker ?makerLabel ?image ?start ?end WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls .
  { ?model wdt:P1716 ?brand . } UNION { ?model wdt:P176 ?maker . }
  OPTIONAL { ?model wdt:P18 ?image . }
  OPTIONAL { ?model wdt:P2031|wdt:P571|wdt:P580|wdt:P729 ?start . }
  OPTIONAL { ?model wdt:P2032|wdt:P2669|wdt:P582|wdt:P730 ?end . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
}
"""
SUCC = """
SELECT ?model WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls ; wdt:P156 ?next .
}
"""
SITES = """
SELECT ?model ?site WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls ; wdt:P856 ?site .
}
"""
BRAND_SITES = """
SELECT ?b ?site WHERE {
  VALUES ?b { %s }
  ?b wdt:P856 ?site .
}
"""
VPIC = "https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/{make}/modelyear/{year}?format=json"
VPIC_MAKES = "https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car?format=json"
COUNTRY = """
SELECT ?b ?countryLabel WHERE {
  VALUES ?b { %s }
  ?b wdt:P17 ?country .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
}
"""

# Company names -> the badge people know. Applied after stripping common suffixes.
ALIAS = {"general motors": "General Motors", "mercedes-benz group": "Mercedes-Benz", "mercedes-benz ag": "Mercedes-Benz",
         "mercedes-benz cars": "Mercedes-Benz", "daimler-benz ag": "Mercedes-Benz", "daimlerchrysler": "Mercedes-Benz",
         "volkswagen group": "Volkswagen", "bmw group": "BMW", "stellantis north america": "Chrysler",
         "fiat chrysler automobiles": "Fiat", "tata motors": "Tata", "mahindra & mahindra": "Mahindra",
         "toyota motor corporation": "Toyota", "nissan motor": "Nissan", "honda motor": "Honda"}
SUFFIX = re.compile(r"\s+(motor company|motor corporation|motor co\.?|motors corporation|motors|motor|automobiles|automobile|"
                    r"automotive|auto|cars|car company|group|ag|gmbh|s\.p\.a\.|spa|ltd\.?|limited|inc\.?|co\.?|corporation|company)$", re.I)


def brand_name(label):
    """'Ford Motor Company' -> 'Ford', 'Audi AG' -> 'Audi', 'Mercedes-Benz Group' -> 'Mercedes-Benz'."""
    low = label.strip().lower()
    if low in ALIAS:
        return ALIAS[low]
    out = label.strip()
    for _ in range(2):
        new = SUFFIX.sub("", out)
        if new == out or not new:
            break
        out = new
    return ALIAS.get(out.lower(), out)


# Prices and Commons categories come from two more small queries, so a timeout there never blocks the catalogue.
PRICES = """
SELECT ?model ?amt ?unit ?date WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls ; p:P2284 ?ps .
  ?ps psv:P2284 ?pv . ?pv wikibase:quantityAmount ?amt ; wikibase:quantityUnit ?unit .
  OPTIONAL { ?ps pq:P585 ?date . }
}
"""
CATS = """
SELECT ?model ?cat WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls ; wdt:P373 ?cat .
}
"""
# Currency item -> (code, approx USD per unit). Rough rates, for budget filtering only.
CUR = {"Q4917": ("USD", 1), "Q4916": ("EUR", 1.16), "Q25224": ("GBP", 1.33), "Q8146": ("JPY", .0065), "Q80524": ("INR", .0111),
       "Q1104069": ("CAD", .725), "Q259502": ("AUD", .66), "Q1472704": ("NZD", .59), "Q200294": ("AED", .272),
       "Q39099": ("CNY", .14), "Q202040": ("KRW", .00072), "Q25344": ("CHF", 1.25), "Q122922": ("SEK", .105),
       "Q173117": ("BRL", .18), "Q181907": ("ZAR", .055), "Q177882": ("THB", .029), "Q4730": ("MXN", .055),
       "Q41044": ("RUB", .012), "Q172872": ("TRY", .025), "Q132643": ("NOK", .1), "Q25417": ("DKK", .155)}
RECENT = 2018


def apply_extra(makes, bindings):
    """Attach the newest recent price (as USD) and the Commons category to each model."""
    by = {}
    for m in makes.values():
        for q, x in m["models"].items():
            by[q] = x
    for b in bindings:
        g = lambda k: b.get(k, {}).get("value")
        x = by.get(g("model").rsplit("/", 1)[-1])
        if not x:
            continue
        if g("cat") and not x.get("cat"):
            x["cat"] = g("cat")
        amt, unit = g("amt"), (g("unit") or "").rsplit("/", 1)[-1]
        if not amt or unit not in CUR:
            continue
        try:
            v = float(amt)
        except ValueError:
            continue
        py = year(g("date"))
        recent = (py or 0) >= RECENT or (py is None and (x.get("from") or 0) >= RECENT)
        if v <= 0 or not recent:
            continue
        code, rate = CUR[unit]
        cand = {"amount": v, "currency": code, "year": py, "usd": round(v * rate)}
        old = x.get("price")
        if not old or (cand["year"] or 0) > (old["year"] or 0):
            x["price"] = cand


def year(v):
    m = re.match(r"^-?(\d{4})", v or "")
    return int(m.group(1)) if m else None


def file_name(url):
    """Commons Special:FilePath URL -> plain file name."""
    if not url:
        return None
    name = url.rsplit("/", 1)[-1]
    from urllib.parse import unquote
    return unquote(name).replace("_", " ")


def parse(bindings):
    """SPARQL rows -> {brand name: {...}}. A model goes under its badge (P1716) when it has one,
    else under its maker (P176); brands are merged by cleaned-up name, models by QID."""
    makes = defaultdict(lambda: {"make": None, "country": None, "models": {}})
    lab = lambda x: x if x and not re.fullmatch(r"Q\d+", x) else None
    rows = defaultdict(list)
    for b in bindings:
        rows[b["model"]["value"].rsplit("/", 1)[-1]].append(b)
    for qid, rs in rows.items():
        g = lambda b, k: b.get(k, {}).get("value")
        label = next((lab(g(b, "modelLabel")) for b in rs if lab(g(b, "modelLabel"))), None)
        badge = next((lab(g(b, "brandLabel")) for b in rs if lab(g(b, "brandLabel"))), None)
        maker = next((lab(g(b, "makerLabel")) for b in rs if lab(g(b, "makerLabel"))), None)
        if not label or not (badge or maker):
            continue
        name = brand_name(badge or maker)
        m = makes[name.lower()]
        m["make"] = m["make"] or name
        src = next((g(b, "brand") for b in rs if g(b, "brand") and lab(g(b, "brandLabel"))), None) or \
            next((g(b, "maker") for b in rs if g(b, "maker")), None)
        if src:
            m.setdefault("qids", set()).add(src.rsplit("/", 1)[-1])
        cur = m["models"].get(qid) or {"id": qid, "model": label, "from": None, "to": None, "image": None}
        for b in rs:
            ys, ye = year(g(b, "start")), year(g(b, "end"))
            if ys and (cur["from"] is None or ys < cur["from"]):
                cur["from"] = ys
            if ye and (cur["to"] is None or ye > cur["to"]):
                cur["to"] = ye
            cur["image"] = cur["image"] or file_name(g(b, "image"))
        m["models"][qid] = cur
    return makes


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def short_name(label, make):
    """'Toyota RAV4 (XA50)' -> 'rav4' (brand and generation code removed)."""
    t = re.sub(r"\s*\(.*?\)\s*", " ", label)
    if t.lower().startswith(make.lower()):
        t = t[len(make):]
    return norm(t)


def is_current(x):
    """On sale today: not ended, not replaced, and either launched since 2015, on the US 2025/26 model list,
    or carrying a recent list price."""
    if x.get("to") is not None and x["to"] < 2025:
        return False
    if x.get("succeeded"):
        return False
    if (x.get("from") or 0) >= 2015 or x.get("us_current"):
        return True
    return x.get("from") is None and ((x.get("price") or {}).get("year") or 0) >= 2023


def drop_umbrellas(models):
    """If 'Toyota RAV4' and its current generation 'Toyota RAV4 (XA50)' are both listed, keep the generation."""
    labels = {m["model"] for m in models}
    return [m for m in models if not any(l != m["model"] and l.startswith(m["model"] + " (") for l in labels)]


def build(makes, min_models=1):
    index, per_make, used = [], {}, set()
    # Brands that share a name (rare) get a numbered slug.
    for _, m in sorted(makes.items(), key=lambda kv: -len(kv[1]["models"])):
        # New cars only: drop anything discontinued before 2025 or launched before 2015, and models whose
        # dates are unknown unless a recent list price shows they are on sale.
        models = drop_umbrellas([x for x in m["models"].values() if is_current(x)])
        models.sort(key=lambda x: (-(x["from"] or 0), x["model"]))
        if len(models) < min_models:
            continue
        for x in models:
            x["recent"] = True
            if m.get("domain"):
                x["dom"] = m["domain"]
        s = slug(m["make"])
        while s in used:
            s += "-2"
        used.add(s)
        per_make[s] = models
        index.append({"make": m["make"], "slug": s, "country": m["country"], "url": m.get("url"), "domain": m.get("domain"),
                      "models": len(models), "photos": sum(1 for x in models if x["image"]),
                      "priced": sum(1 for x in models if x.get("price")), "recent": sum(1 for x in models if x["recent"])})
    return index, per_make


def sparql(s, q):
    return get_json(s, ENDPOINT, data={"query": q, "format": "json"}, timeout=120)["results"]["bindings"]


def add_countries(s, makes):
    qids = sorted({q for m in makes.values() for q in m.get("qids", ())})
    country = {}
    for i in range(0, len(qids), 300):
        vals = " ".join("wd:" + q for q in qids[i:i + 300])
        for b in sparql(s, COUNTRY % vals):
            country.setdefault(b["b"]["value"].rsplit("/", 1)[-1], b.get("countryLabel", {}).get("value"))
    for m in makes.values():
        m["country"] = next((country[q] for q in sorted(m.get("qids", ())) if country.get(q)), None)



BAD_HOST = re.compile(r"archive\.org|archive\.today|archive\.ph|webcitation|wikipedia|facebook|instagram|twitter|x\.com|youtube", re.I)


def host(u):
    return (urlparse(u).hostname or "").lower().removeprefix("www.")


def usable(u):
    return bool(u) and u.startswith("http") and not BAD_HOST.search(host(u))


def best_url(urls):
    """Pick the global site: a .com address beats a country site (bmw.com over bmw.vn), https beats http,
    shorter beats longer; archived and social-media links are never used."""
    def rank(u):
        h = host(u)
        tld = h.rsplit(".", 1)[-1]
        country = len(tld) == 2 and not h.startswith(("global.", "worldwide."))
        return (country, not h.endswith(".com"), not u.startswith("https"), h.count("."), len(u))
    urls = [u for u in urls if usable(u)]
    return sorted(urls, key=rank)[0] if urls else None


def add_model_sites(makes, bindings):
    found = {}
    for b in bindings:
        found.setdefault(b["model"]["value"].rsplit("/", 1)[-1], []).append(b["site"]["value"])
    n = 0
    for m in makes.values():
        for q, x in m["models"].items():
            u = best_url(found.get(q, []))
            if u:
                x["url"] = u
                n += 1
    return n


def add_brand_sites(s, makes):
    qids = sorted({q for m in makes.values() for q in m.get("qids", ())})
    found = {}
    for i in range(0, len(qids), 300):
        for b in sparql(s, BRAND_SITES % " ".join("wd:" + q for q in qids[i:i + 300])):
            found.setdefault(b["b"]["value"].rsplit("/", 1)[-1], []).append(b["site"]["value"])
    n = 0
    for m in makes.values():
        m["url"] = best_url([u for q in sorted(m.get("qids", ())) for u in found.get(q, [])])
        m["domain"] = host(m["url"]) if m["url"] else None
        n += bool(m["url"])
    return n


def mark_succeeded(makes, bindings):
    gone = {b["model"]["value"].rsplit("/", 1)[-1] for b in bindings}
    for m in makes.values():
        for q, x in m["models"].items():
            x["succeeded"] = q in gone


def mark_us_current(s, makes, years=(2025, 2026)):
    """Free NHTSA list of models sold in the US for recent model years; matched by name, brand prefix removed."""
    hit = 0
    known = {norm(r.get("MakeName")) for r in get_json(s, VPIC_MAKES, timeout=60).get("Results", [])}
    for m in makes.values():
        if norm(m["make"]) not in known:
            continue
        names = set()
        for y in years:
            try:
                d = get_json(s, VPIC.format(make=requests_quote(m["make"]), year=y), timeout=30, tries=2)
            except Exception:
                continue
            names |= {norm(r.get("Model_Name")) for r in d.get("Results", [])}
            time.sleep(0.2)
        if not names:
            continue
        for x in m["models"].values():
            sn = short_name(x["model"], m["make"])
            # Only the plain nameplate counts ("Toyota Camry"), never an old generation ("Toyota Camry (XV40)").
            if sn and sn in names and "(" not in x["model"]:
                x["us_current"] = True
                hit += 1
    return hit


def requests_quote(t):
    from urllib.parse import quote
    return quote(t, safe="")


def run():
    s = session()
    makes = parse(sparql(s, QUERY))
    notes = {}
    for name, fn in (("countries", lambda: add_countries(s, makes)),
                     ("prices", lambda: apply_extra(makes, sparql(s, PRICES))),
                     ("categories", lambda: apply_extra(makes, sparql(s, CATS))),
                     ("successors", lambda: mark_succeeded(makes, sparql(s, SUCC))),
                     ("model_sites", lambda: add_model_sites(makes, sparql(s, SITES))),
                     ("brand_sites", lambda: add_brand_sites(s, makes)),
                     ("us_model_list", lambda: mark_us_current(s, makes))):
        try:  # extras are a bonus; never fail the catalogue for them
            r = fn()
            notes[name] = "ok" if r is None else r
        except Exception as e:
            notes[name] = str(e)[:120]
    index, per_make = build(makes, min_models=1)
    out = DATA / "catalog"
    for f in out.glob("*.json"):
        f.unlink()
    for s_, models in per_make.items():
        write_json(out / f"{s_}.json", [{k: v for k, v in x.items() if k not in ("succeeded", "us_current")} for x in models])
    write_json(out / "index.json", index)
    return {"brands": len(index), "models": sum(i["models"] for i in index),
            "with_photo": sum(i["photos"] for i in index), "priced": sum(i["priced"] for i in index), **notes}


if __name__ == "__main__":
    print(run())
