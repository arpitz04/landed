"""Global make/model catalogue from Wikidata (CC0 data).

Writes:
  site/data/catalog/index.json   -> [{make, slug, country, models}]  (brands sorted by model count)
  site/data/catalog/<slug>.json  -> [{id, model, from, to, image}]    (models of one brand)
"""
import re
from collections import defaultdict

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
  OPTIONAL { ?model wdt:P2031|wdt:P571 ?start . }
  OPTIONAL { ?model wdt:P2032|wdt:P2669 ?end . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
}
"""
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


def is_current(x):
    ended = x.get("to") is not None and x["to"] < 2025
    if ended:
        return False
    if (x.get("from") or 0) >= 2015:
        return True
    return x.get("from") is None and ((x.get("price") or {}).get("year") or 0) >= 2023


def build(makes, min_models=1):
    index, per_make, used = [], {}, set()
    # Brands that share a name (rare) get a numbered slug.
    for _, m in sorted(makes.items(), key=lambda kv: -len(kv[1]["models"])):
        # New cars only: drop anything discontinued before 2025 or launched before 2015, and models whose
        # dates are unknown unless a recent list price shows they are on sale.
        models = sorted((x for x in m["models"].values() if is_current(x)), key=lambda x: (-(x["from"] or 0), x["model"]))
        if len(models) < min_models:
            continue
        for x in models:
            x["recent"] = True
        s = slug(m["make"])
        while s in used:
            s += "-2"
        used.add(s)
        per_make[s] = models
        index.append({"make": m["make"], "slug": s, "country": m["country"],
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


def run():
    s = session()
    makes = parse(sparql(s, QUERY))
    notes = {}
    for name, fn in (("countries", lambda: add_countries(s, makes)),
                     ("prices", lambda: apply_extra(makes, sparql(s, PRICES))),
                     ("categories", lambda: apply_extra(makes, sparql(s, CATS)))):
        try:  # extras are a bonus; never fail the catalogue for them
            fn()
            notes[name] = "ok"
        except Exception as e:
            notes[name] = str(e)[:120]
    index, per_make = build(makes, min_models=1)
    out = DATA / "catalog"
    for f in out.glob("*.json"):
        f.unlink()
    for s_, models in per_make.items():
        write_json(out / f"{s_}.json", models)
    write_json(out / "index.json", index)
    return {"brands": len(index), "models": sum(i["models"] for i in index),
            "with_photo": sum(i["photos"] for i in index), "priced": sum(i["priced"] for i in index), **notes}


if __name__ == "__main__":
    print(run())
