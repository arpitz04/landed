"""Cars for sale.

Without an API key this keeps the sample listings that ship with the site (site/cars.js).
With MARKETCHECK_API_KEY set (a GitHub Actions secret), it also pulls live US, Canada and UK
dealer listings for the models in pipelines/watchlist.json. Writes site/data/listings.json.

The MarketCheck adapter follows its public v2 docs but has not been run against a live key yet;
check the first run's log.
"""
import os
import time

from .common import DATA, ROOT, get_json, read_json, session, write_json

MC = {"us": "https://api.marketcheck.com/v2/search/car/active",
      "uk": "https://api.marketcheck.com/v2/search/car/uk/active"}


def mc_listing(x, market):
    b = x.get("build") or {}
    media = x.get("media") or {}
    dealer = x.get("dealer") or {}
    price = x.get("price")
    if not price:
        return None
    return {
        "id": "mc-" + str(x.get("id")),
        "source": "MarketCheck",
        "market": market,
        "title": x.get("heading") or " ".join(str(b.get(k, "")) for k in ("year", "make", "model", "trim")).strip(),
        "make": b.get("make"), "model": b.get("model"), "trim": b.get("trim"), "year": b.get("year"),
        "price": price, "currency": "GBP" if market == "uk" else "USD",
        "miles": x.get("miles"), "fuel": b.get("fuel_type"), "body": b.get("body_type"),
        "url": x.get("vdp_url"),
        "photos": (media.get("photo_links") or [])[:6],
        "dealer": {"name": dealer.get("name"), "city": dealer.get("city"), "country": dealer.get("country")},
    }


def marketcheck(key):
    s = session()
    watch = read_json(ROOT / "pipelines" / "watchlist.json", [])
    out = []
    for w in watch:
        for market in w.get("markets", ["us"]):
            params = {"api_key": key, "make": w["make"], "model": w["model"], "rows": w.get("rows", 10),
                      "sort_by": "price", "sort_order": "asc"}
            if w.get("year_from"):
                params["year_range"] = f"{w['year_from']}-2027"
            d = get_json(s, MC[market], params=params, timeout=60)
            out += [l for l in (mc_listing(x, market) for x in d.get("listings", [])) if l]
            time.sleep(0.5)
    return out


def run():
    live = []
    key = os.environ.get("MARKETCHECK_API_KEY")
    if key:
        live = marketcheck(key)
    write_json(DATA / "listings.json", {"live": live, "sample_note": "Sample listings live in site/cars.js"}, compact=False)
    return {"live_listings": len(live), "marketcheck": "on" if key else "off (no key)"}


if __name__ == "__main__":
    print(run())
