"""Free-licence car photos with credits from Wikimedia Commons.

1. Listing photos: for each listed car (site/cars.js ids), search Commons, or use a pinned file
   from pipelines/seed_photos.json. Writes site/data/photos.json -> {id: photo}.
2. Catalogue photos: licence + thumbnail for every image named in the Wikidata catalogue.
   Results are cached in site/data/photo_cache.json so each file is fetched once.

A photo is {src, w, h, file, page, author, license, license_url}. Only free licences are kept.
"""
import re
import time

from .common import DATA, ROOT, get_json, read_json, session, strip_html, write_json

API = "https://commons.wikimedia.org/w/api.php"
WIDTH = 960
FREE = re.compile(r"^(cc0|public domain|pd\b|pd-|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$|attribution|gfdl|fal|free art)", re.I)
NOT_FREE = re.compile(r"\b(nc|nd)\b|non-?commercial|no-?deriv", re.I)
BAD_NAME = re.compile(r"interior|engine|dashboard|cockpit|logo|badge|emblem|wheel|seat|detail|steering|interieur|motor", re.I)


def licence_ok(short):
    return bool(short) and bool(FREE.search(short.strip())) and not NOT_FREE.search(short)


def to_photo(page):
    """Commons API page (formatversion=2) -> photo dict, or None if unusable."""
    ii = (page.get("imageinfo") or [None])[0]
    if not ii:
        return None
    meta = ii.get("extmetadata") or {}
    v = lambda k: (meta.get(k) or {}).get("value")
    short = v("LicenseShortName") or ""
    if not licence_ok(short):
        return None
    return {
        "src": ii.get("thumburl") or ii.get("url"),
        "w": ii.get("thumbwidth") or ii.get("width"),
        "h": ii.get("thumbheight") or ii.get("height"),
        "file": page.get("title", "").replace("File:", "", 1),
        "page": ii.get("descriptionurl"),
        "author": strip_html(v("Artist")) or "Unknown author",
        "license": short.strip(),
        "license_url": v("LicenseUrl"),
        "orig_w": ii.get("width"),
        "orig_h": ii.get("height"),
    }


def score(p):
    """Prefer large, landscape, exterior shots."""
    if not p or not p.get("orig_w"):
        return -1
    w, h = p["orig_w"], p["orig_h"] or 1
    s = min(w, 4000) / 1000
    s += 2 if 1.25 <= w / h <= 2.1 else 0
    s -= 5 if BAD_NAME.search(p["file"]) else 0
    s += 1 if re.search(r"front|3/4|three.quarter|\bfl\b", p["file"], re.I) else 0
    return s


IIPROP = {"prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": WIDTH,
          "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist", "format": "json", "formatversion": 2}


def info_for_files(s, files):
    """Licence + thumbnail for up to 50 files per request."""
    out = {}
    for i in range(0, len(files), 50):
        batch = files[i:i + 50]
        d = get_json(s, API, params={"action": "query", "titles": "|".join("File:" + f for f in batch), **IIPROP})
        for pg in d.get("query", {}).get("pages", []):
            name = pg.get("title", "").replace("File:", "", 1)
            out[name] = to_photo(pg)
        time.sleep(0.3)
    return out


def search(s, term, limit=12):
    d = get_json(s, API, params={"action": "query", "generator": "search", "gsrsearch": f"{term} filetype:bitmap",
                                 "gsrnamespace": 6, "gsrlimit": limit, **IIPROP})
    pages = d.get("query", {}).get("pages", [])
    cands = [p for p in (to_photo(pg) for pg in pages) if p]
    cands.sort(key=score, reverse=True)
    return cands[0] if cands and score(cands[0]) > 0 else None


def listing_photos(s):
    seeds = read_json(ROOT / "pipelines" / "seed_photos.json", {})
    pinned = [v["file"] for v in seeds.values() if v.get("file")]
    infos = info_for_files(s, pinned) if pinned else {}
    out = {}
    for cid, v in seeds.items():
        p = infos.get(v.get("file")) if v.get("file") else None
        if not p and v.get("search"):
            p = search(s, v["search"])
            time.sleep(0.3)
        if p:
            out[cid] = p
    write_json(DATA / "photos.json", out, compact=False)
    return len(out), len(seeds)


def catalogue_photos(s, budget=15000):
    """Fill the cache for catalogue images; at most `budget` new files per run."""
    cache = read_json(DATA / "photo_cache.json", {})
    wanted = []
    for f in (DATA / "catalog").glob("*.json"):
        if f.name == "index.json":
            continue
        for m in read_json(f, []):
            if m.get("image") and m["image"] not in cache:
                wanted.append(m["image"])
    wanted = list(dict.fromkeys(wanted))[:budget]
    got = info_for_files(s, wanted) if wanted else {}
    for k in wanted:
        p = got.get(k)
        cache[k] = {x: p[x] for x in ("src", "page", "author", "license")} if p else None
    write_json(DATA / "photo_cache.json", cache)
    # Copy credits into each brand file so the site loads one small file per brand.
    for f in (DATA / "catalog").glob("*.json"):
        if f.name == "index.json":
            continue
        models = read_json(f, [])
        for m in models:
            m["photo"] = cache.get(m.get("image")) if m.get("image") else None
        write_json(f, models)
    return len(wanted), sum(1 for v in cache.values() if v)


def run():
    s = session()
    a, b = listing_photos(s)
    n, total = catalogue_photos(s)
    return {"listing_photos": f"{a}/{b}", "catalogue_new_files": n, "catalogue_photos_cached": total}


if __name__ == "__main__":
    print(run())
