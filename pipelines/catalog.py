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
QUERY = """
SELECT ?model ?modelLabel ?brand ?brandLabel ?maker ?makerLabel ?countryLabel ?image ?start ?end WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls .
  OPTIONAL { ?model wdt:P1716 ?brand . }
  OPTIONAL { ?model wdt:P176 ?maker . }
  FILTER(BOUND(?brand) || BOUND(?maker))
  OPTIONAL { ?model wdt:P18 ?image . }
  OPTIONAL { ?model wdt:P2031|wdt:P571 ?start . }
  OPTIONAL { ?model wdt:P2032|wdt:P2669 ?end . }
  OPTIONAL { ?brand wdt:P17 ?bc . } OPTIONAL { ?maker wdt:P17 ?mc . }
  BIND(COALESCE(?bc, ?mc) AS ?country)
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
        cur = m["models"].get(qid) or {"id": qid, "model": label, "from": None, "to": None, "image": None}
        for b in rs:
            m["country"] = m["country"] or g(b, "countryLabel")
            ys, ye = year(g(b, "start")), year(g(b, "end"))
            if ys and (cur["from"] is None or ys < cur["from"]):
                cur["from"] = ys
            if ye and (cur["to"] is None or ye > cur["to"]):
                cur["to"] = ye
            cur["image"] = cur["image"] or file_name(g(b, "image"))
        m["models"][qid] = cur
    return makes


def build(makes, min_models=1):
    index, per_make, used = [], {}, set()
    # Brands that share a name (rare) get a numbered slug.
    for _, m in sorted(makes.items(), key=lambda kv: -len(kv[1]["models"])):
        if len(m["models"]) < min_models:
            continue
        s = slug(m["make"])
        while s in used:
            s += "-2"
        used.add(s)
        models = sorted(m["models"].values(), key=lambda x: (-(x["from"] or 0), x["model"]))
        per_make[s] = models
        index.append({"make": m["make"], "slug": s, "country": m["country"],
                      "models": len(models), "photos": sum(1 for x in models if x["image"])})
    return index, per_make


def run():
    s = session()
    data = get_json(s, ENDPOINT, params={"query": QUERY, "format": "json"}, timeout=120)
    makes = parse(data["results"]["bindings"])
    index, per_make = build(makes, min_models=2)
    out = DATA / "catalog"
    for f in out.glob("*.json"):
        f.unlink()
    for s_, models in per_make.items():
        write_json(out / f"{s_}.json", models)
    write_json(out / "index.json", index)
    return {"brands": len(index), "models": sum(i["models"] for i in index),
            "with_photo": sum(i["photos"] for i in index)}


if __name__ == "__main__":
    print(run())
