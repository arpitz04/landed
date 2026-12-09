"""Free-licence car photos with credits from Wikimedia Commons, filtered for a professional look.

Rules for a "hero" photo (the one on cards): landscape (about 4:3 to 2:1), at least 1200 px wide,
and nothing in the file name that points to a rear view, interior, detail, damage, race or toy car.

1. Listing photos: for each listed car (site/cars.js ids) a pinned file from pipelines/seed_photos.json
   or the best Commons search hit, plus a gallery of up to 8 angles. -> site/data/photos.json
2. Catalogue hero photos: licence, size and angle check for every image named in the Wikidata
   catalogue, cached in site/data/photo_cache.json; credits merged into each brand file.
3. Catalogue galleries: up to 8 photos per model from its Commons category -> site/data/g/<QID>.json
   (a budget of models per run, newest and priced first, refreshed after 60 days).

A photo is {src, w, h, file, page, author, license, angle}. Only free licences are kept.
"""
import datetime as dt
import re
import time

from .common import DATA, ROOT, get_json, read_json, session, strip_html, write_json

API = "https://commons.wikimedia.org/w/api.php"
WIDTH = 1280
FREE = re.compile(r"^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|attribution|gfdl|fal|free art)", re.I)
NOT_FREE = re.compile(r"\b(nc|nd)\b|non-?commercial|no-?deriv", re.I)
# Never use: details, damage, toys, racing, crowds.
NEVER = re.compile(r"engine|motor(raum|bay)|badge|emblem|logo|detail|\bwheels?\b|\brims?\b|\b(tyre|tire)s?\b|headlight|taillight|"
                   r"\blights?\b|\blamps?\b|grille|mirror|\bseats\b|seating|steering|gauge|instrument|\bkeys?\b|"
                   r"crash|damaged|wreck|\brust(y|ed)?\b|abandon|accident|\bburn(t|ed|ing)?\b|"
                   r"\btoys?\b|model car|\bscale\b|diecast|die-cast|\blego\b|matchbox|hot ?wheels|miniature|"
                   r"\brac(e|ing)\b|rally|drift|nascar|police|\btaxi\b|ambulance|fire.?(engine|truck)|"
                   r"parade|crowd|museum|junk|scrap|\bsnow\b|\bmud\b|tuning|\bstance\b|drawing|sketch|patent|advert|brochure", re.I)
REAR = re.compile(r"\brear|\bback\b|\bheck\b|hinten|arri[eè]re|trasera|posterior|behind", re.I)
INSIDE = re.compile(r"interior|cockpit|dashboard|innenraum|\binnen\b|int[eé]rieur|inside|\btrunk\b|\bboot\b|kofferraum", re.I)
SIDE = re.compile(r"\bside|profile|seitenansicht|lateral", re.I)
FRONT = re.compile(r"front|3/4|three.quarter|frontansicht|\bvorne?\b|\bavant\b|delantera|\bfl\b|\bfr\b|\bfq\b|\bvl\b|\bvr\b", re.I)
SHOW = re.compile(r"iaa|auto ?show|motor ?show|salon|genf|geneva|gims|autosalon|automesse|expo\b|studio|press|1x7a", re.I)


def licence_ok(short):
    return bool(short) and bool(FREE.search(short.strip())) and not NOT_FREE.search(short)


def angle(name):
    if INSIDE.search(name):
        return "interior"
    if REAR.search(name):
        return "rear"
    if FRONT.search(name):
        return "front"
    if SIDE.search(name):
        return "side"
    return "unknown"


def to_photo(page):
    """Commons API page (formatversion=2) -> photo dict, or None if the licence is not free."""
    ii = (page.get("imageinfo") or [None])[0]
    if not ii:
        return None
    meta = ii.get("extmetadata") or {}
    v = lambda k: (meta.get(k) or {}).get("value")
    short = v("LicenseShortName") or ""
    if not licence_ok(short):
        return None
    file = page.get("title", "").replace("File:", "", 1)
    return {
        "src": ii.get("thumburl") or ii.get("url"),
        "w": ii.get("thumbwidth") or ii.get("width"),
        "h": ii.get("thumbheight") or ii.get("height"),
        "file": file,
        "page": ii.get("descriptionurl"),
        "author": strip_html(v("Artist")) or "Unknown author",
        "license": short.strip(),
        "license_url": v("LicenseUrl"),
        "orig_w": ii.get("width"),
        "orig_h": ii.get("height"),
        "angle": angle(file),
    }


def shape_ok(p, min_w=1200):
    if not p or not p.get("orig_w") or not p.get("orig_h"):
        return False
    r = p["orig_w"] / p["orig_h"]
    return p["orig_w"] >= min_w and 1.3 <= r <= 2.1


def hero_ok(p):
    """Good enough for a card: clean exterior, not from behind, landscape, large."""
    return shape_ok(p) and not NEVER.search(p["file"]) and p["angle"] in ("front", "side", "unknown")


def score(p):
    if not shape_ok(p, 1000) or NEVER.search(p["file"]):
        return -1
    s = min(p["orig_w"], 5000) / 1000
    s += {"front": 4, "side": 1.5, "unknown": 1, "rear": .5, "interior": 0}[p["angle"]]
    s += 1.5 if SHOW.search(p["file"]) else 0
    return s


def pick_gallery(cands, n=8):
    """Best shots, one per angle first (front, side, rear, interior), then more of the best."""
    good = sorted((c for c in cands if c and score(c) > 0), key=score, reverse=True)
    seen, out = set(), []
    for want in ("front", "side", "rear", "interior"):
        for c in good:
            if c["angle"] == want and c["file"] not in seen:
                out.append(c)
                seen.add(c["file"])
                break
    for c in good:
        if len(out) >= n:
            break
        if c["file"] not in seen and c["angle"] != "interior":
            out.append(c)
            seen.add(c["file"])
    order = {"front": 0, "unknown": 1, "side": 2, "rear": 3, "interior": 4}
    return sorted(out, key=lambda c: order[c["angle"]])


def slim(p):
    return {k: p[k] for k in ("src", "w", "h", "file", "page", "author", "license", "angle")} if p else None


IIPROP = {"prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": WIDTH,
          "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist", "format": "json", "formatversion": 2}


def info_for_files(s, files):
    """Licence + size + thumbnail for up to 50 files per request."""
    out = {}
    for i in range(0, len(files), 50):
        batch = files[i:i + 50]
        d = get_json(s, API, params={"action": "query", "titles": "|".join("File:" + f for f in batch), **IIPROP})
        for pg in d.get("query", {}).get("pages", []):
            out[pg.get("title", "").replace("File:", "", 1)] = to_photo(pg)
        time.sleep(0.3)
    return out


def search_all(s, term, limit=30):
    d = get_json(s, API, params={"action": "query", "generator": "search", "gsrsearch": f"{term} filetype:bitmap",
                                 "gsrnamespace": 6, "gsrlimit": limit, **IIPROP})
    return [p for p in (to_photo(pg) for pg in d.get("query", {}).get("pages", [])) if p]


def search(s, term, limit=30):
    cands = sorted((p for p in search_all(s, term, limit) if hero_ok(p)), key=score, reverse=True)
    return cands[0] if cands else None


def category_files(s, cat, limit=60):
    d = get_json(s, API, params={"action": "query", "generator": "categorymembers", "gcmtitle": "Category:" + cat,
                                 "gcmtype": "file", "gcmlimit": limit, **IIPROP})
    return [p for p in (to_photo(pg) for pg in d.get("query", {}).get("pages", [])) if p]


def listing_photos(s):
    seeds = read_json(ROOT / "pipelines" / "seed_photos.json", {})
    pinned = [v["file"] for v in seeds.values() if v.get("file")]
    infos = info_for_files(s, pinned) if pinned else {}
    out = {}
    for cid, v in seeds.items():
        cands = search_all(s, v["search"]) if v.get("search") else []
        time.sleep(0.3)
        hero = infos.get(v.get("file")) if v.get("file") else None
        if not hero:
            ok = sorted((p for p in cands if hero_ok(p)), key=score, reverse=True)
            hero = ok[0] if ok else None
        if not hero:
            continue
        gal = pick_gallery([hero] + cands)
        if gal and gal[0]["file"] != hero["file"]:
            gal = [hero] + [g for g in gal if g["file"] != hero["file"]][:7]
        out[cid] = {**slim(hero), "gallery": [slim(g) for g in gal]}
    write_json(DATA / "photos.json", out, compact=False)
    return len(out), len(seeds)


def brand_files():
    return [f for f in (DATA / "catalog").glob("*.json") if f.name != "index.json"]


def catalogue_photos(s, budget=15000):
    """Check every catalogue image once (cached); keep it only if it passes the hero rules."""
    cache = read_json(DATA / "photo_cache.json", {})
    wanted = []
    for f in brand_files():
        for m in read_json(f, []):
            img = m.get("image")
            if img and (img not in cache or (cache[img] and "ok" not in cache[img])):
                wanted.append(img)
    wanted = list(dict.fromkeys(wanted))[:budget]
    got = info_for_files(s, wanted) if wanted else {}
    for k in wanted:
        p = got.get(k)
        cache[k] = {**slim(p), "ok": hero_ok(p)} if p else None
    write_json(DATA / "photo_cache.json", cache)
    shown = 0
    for f in brand_files():
        models = read_json(f, [])
        for m in models:
            c = cache.get(m.get("image")) if m.get("image") else None
            m["photo"] = {k: c[k] for k in ("src", "page", "author", "license")} if c and c.get("ok") else None
            shown += bool(m["photo"])
        write_json(f, models)
    return len(wanted), shown


def catalogue_galleries(s, budget=300, max_age_days=60):
    """Multi-angle galleries for the models people are most likely to open."""
    done = read_json(DATA / "gallery_index.json", {}) or {}
    today = dt.date.today()
    todo = []
    for f in brand_files():
        for m in read_json(f, []):
            if not m.get("cat"):
                continue
            last = done.get(m["id"])
            if last and (today - dt.date.fromisoformat(last["at"])).days < max_age_days:
                continue
            prio = (bool(m.get("price")), bool(m.get("recent")), bool(m.get("photo")), m.get("from") or 0)
            todo.append((prio, m["id"], m["cat"]))
    todo.sort(reverse=True)
    made = 0
    for _, qid, cat in todo[:budget]:
        try:
            gal = pick_gallery(category_files(s, cat))
        except Exception:
            continue
        if gal:
            write_json(DATA / "g" / f"{qid}.json", [slim(g) for g in gal])
            made += 1
        done[qid] = {"at": today.isoformat(), "n": len(gal)}
        time.sleep(0.3)
    write_json(DATA / "gallery_index.json", done)
    # Tell the site which models have a gallery.
    have = {q for q, v in done.items() if v.get("n")}
    for f in brand_files():
        models = read_json(f, [])
        for m in models:
            m["g"] = m["id"] in have
        write_json(f, models)
    return made, len(have)


def write_priced():
    """All priced models across brands in one small file, for the budget view."""
    index = {b["slug"]: b for b in read_json(DATA / "catalog" / "index.json", []) or []}
    out = []
    for f in brand_files():
        b = index.get(f.stem, {})
        for m in read_json(f, []):
            if m.get("price"):
                out.append({k: m.get(k) for k in ("id", "model", "from", "to", "price", "photo", "g", "recent")}
                           | {"make": b.get("make"), "slug": f.stem, "country": b.get("country")})
    write_json(DATA / "priced.json", out)
    return len(out)


def lucky(q, domain=None):
    """DuckDuckGo's !ducky jumps straight to the first result: the car's page on the maker's site."""
    from urllib.parse import quote
    return "https://duckduckgo.com/?q=" + quote("!ducky " + q + (f" site:{domain}" if domain else " official site"))


def seed_links():
    """Official page for each listed car: its model page, else its brand page, from the catalogue."""
    from .catalog import norm
    seeds = read_json(ROOT / "pipelines" / "seed_photos.json", {})
    index = read_json(DATA / "catalog" / "index.json", []) or []
    out = {}
    for cid, v in seeds.items():
        mk, nm = v.get("make"), v.get("name")
        if not mk:
            continue
        brand = next((b for b in index if norm(b["make"]) == norm(mk)), None)
        if not brand:
            continue
        url = None
        for m in read_json(DATA / "catalog" / f"{brand['slug']}.json", []) or []:
            if norm(nm) in norm(m["model"]) and m.get("url"):
                url = m["url"]
                break
        out[cid] = url or lucky(f"{mk} {nm}", brand.get("domain"))
    out = {k: v for k, v in out.items() if v}
    write_json(DATA / "links.json", out, compact=False)
    return len(out)


def run():
    s = session()
    a, b = listing_photos(s)
    n, shown = catalogue_photos(s)
    g, total_g = catalogue_galleries(s)
    priced = write_priced()
    links = seed_links()
    return {"priced_models": priced, "listing_links": links, "listing_photos": f"{a}/{b}", "catalogue_files_checked": n, "catalogue_hero_photos": shown,
            "galleries_new": g, "galleries_total": total_g}


if __name__ == "__main__":
    print(run())
