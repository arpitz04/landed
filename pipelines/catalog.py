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
SELECT ?model ?modelLabel ?make ?makeLabel ?countryLabel ?image ?start ?end WHERE {
  VALUES ?cls { wd:Q3231690 wd:Q59773381 }
  ?model wdt:P31 ?cls .
  ?model wdt:P176|wdt:P1716 ?make .
  OPTIONAL { ?model wdt:P18 ?image . }
  OPTIONAL { ?model wdt:P2031|wdt:P571 ?start . }
  OPTIONAL { ?model wdt:P2032|wdt:P2669 ?end . }
  OPTIONAL { ?make wdt:P17 ?country . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
}
"""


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
    """Turn SPARQL rows into {make: {...}} with one entry per model QID."""
    makes = defaultdict(lambda: {"make": None, "country": None, "models": {}})
    for b in bindings:
        g = lambda k: b.get(k, {}).get("value")
        qid = g("model").rsplit("/", 1)[-1]
        mk_id = g("make").rsplit("/", 1)[-1]
        label, mk = g("modelLabel"), g("makeLabel")
        # Unlabelled items come back as their QID: skip them.
        if not label or re.fullmatch(r"Q\d+", label) or not mk or re.fullmatch(r"Q\d+", mk):
            continue
        m = makes[mk_id]
        m["make"] = mk
        m["country"] = m["country"] or g("countryLabel")
        cur = m["models"].get(qid) or {"id": qid, "model": label, "from": None, "to": None, "image": None}
        ys, ye = year(g("start")), year(g("end"))
        if ys and (cur["from"] is None or ys < cur["from"]):
            cur["from"] = ys
        if ye and (cur["to"] is None or ye > cur["to"]):
            cur["to"] = ye
        cur["image"] = cur["image"] or file_name(g("image"))
        m["models"][qid] = cur
    return makes


def build(makes, min_models=1):
    index, per_make, used = [], {}, set()
    # Brands that share a name (rare) get a numbered slug.
    for mk_id, m in sorted(makes.items(), key=lambda kv: -len(kv[1]["models"])):
        if len(m["models"]) < min_models:
            continue
        s = slug(m["make"])
        while s in used:
            s += "-2"
        used.add(s)
        models = sorted(m["models"].values(), key=lambda x: (-(x["from"] or 0), x["model"]))
        per_make[s] = models
        index.append({"make": m["make"], "slug": s, "id": mk_id, "country": m["country"],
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
