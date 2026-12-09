# LANDED: any car, any country, one honest price

A new-car explorer. Browse every brand and model, see what your budget buys, and look at each car from every angle in real photos. It also shows the **landed price** of importing a car: car, shipping, import duty and tax.

**Free to run:** GitHub Actions fetches the data every day, and GitHub Pages hosts the site plus the data as a read-only JSON API. No servers to pay for.

## How it works

```
GitHub Actions (daily, 02:10 IST)
  ├─ tests            python -m unittest tests.test_pipelines
  ├─ catalog          Wikidata SPARQL   → site/data/catalog/index.json + <brand>.json
  ├─ photos           Wikimedia Commons → site/data/photos.json (listed cars, with galleries)
  │                                        best-angle hero photo per model (rear, interior, detail,
  │                                        damaged, toy and race shots are rejected)
  │                                        site/data/g/<QID>.json: up to 8 angles per model
  │                                        site/data/priced.json: every priced model, for the budget view
  ├─ listings         MarketCheck (only if MARKETCHECK_API_KEY is set) → site/data/listings.json
  ├─ commit site/data back to the repo (history of every refresh)
  └─ deploy site/ to GitHub Pages
```

Each step runs on its own: if one source is down, the others still update. `site/data/status.json` records what ran, when, and any error. The site shows the refresh time in the footer.

Once deployed, the data is also an API anyone can call:

- `https://<user>.github.io/<repo>/data/catalog/index.json`: every brand with model counts
- `https://<user>.github.io/<repo>/data/catalog/toyota.json`: every Toyota model, years, photo and credit
- `https://<user>.github.io/<repo>/data/photos.json`: photos for the listed cars
- `https://<user>.github.io/<repo>/data/status.json`: pipeline health

## Set up (about 5 minutes)

1. Create a public repo (e.g. `landed`) and push this folder to `main`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Actions → "Fetch car data and publish site" → Run workflow.** The first run takes a few minutes. Your site is then live at `https://<user>.github.io/<repo>/`.
4. Optional, for real dealer listings in the US, Canada and UK: add the repo secret `MARKETCHECK_API_KEY` (**Settings → Secrets and variables → Actions**). Edit `pipelines/watchlist.json` to choose which models to pull.

Run locally: `pip install -r pipelines/requirements.txt && python -m pipelines.run`, then `python -m http.server -d site`.

## Data sources and licences

| Data | Source | Licence |
|---|---|---|
| Brands, models, years | [Wikidata](https://www.wikidata.org) | CC0 (no credit needed) |
| Car photos | [Wikimedia Commons](https://commons.wikimedia.org) | Each photo's own free licence (CC BY, CC BY-SA, CC0, public domain). The author and licence are shown on every photo, linked to its Commons page. Non-commercial and no-derivatives licences are filtered out. |
| Live listings (optional) | [MarketCheck](https://www.marketcheck.com/apis/) | Paid API; check its terms before showing listings publicly |
| Duty and tax rules | Public sources, checked December 2026 | Simplified estimates, not customs advice |

The photo search picks the largest landscape exterior shot it can find. To pin a better photo for a listed car, put its Commons file name in `pipelines/seed_photos.json`, e.g. `"lc": {"search": "Toyota Land Cruiser 300", "file": "Toyota Land Cruiser 300 ZX 2022.jpg"}`.

## Layout

```
site/            the website (static HTML/JS, three.js from cdnjs)
  data/          written by the pipelines; committed by the bot
pipelines/       Python data pipelines (requests only)
tests/           offline tests with canned API responses
.github/workflows/pipeline.yml
```

## Status and limits

- Listings in `site/cars.js` are **samples**. Live listings need a data partner (MarketCheck for North America and the UK; exporter or auction feeds for Japan, the UAE and Thailand).
- The MarketCheck adapter follows its public v2 docs but hasn't been run with a live key; check the first run's log.
- Wikidata's coverage is broad but uneven: some models lack years or photos. The site shows "No free photo yet" for those.
- Be polite to Wikimedia: the bot identifies itself, batches 50 files per request, sleeps between calls, and caches photo credits so each file is fetched once.
