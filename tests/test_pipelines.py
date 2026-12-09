"""Offline tests: feed the pipelines canned Wikidata / Commons / MarketCheck responses."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from pipelines import catalog, common, listings, photos

FX = Path(__file__).parent / "fixtures"


def row(q, label, mk, mklabel, image=None, start=None, end=None, country="Japan", brand=None, brandlabel=None):
    r = {"model": {"value": f"http://www.wikidata.org/entity/{q}"}, "modelLabel": {"value": label},
         "maker": {"value": f"http://www.wikidata.org/entity/{mk}"}, "makerLabel": {"value": mklabel},
         "countryLabel": {"value": country}}
    if brand:
        r["brand"] = {"value": f"http://www.wikidata.org/entity/{brand}"}
        r["brandLabel"] = {"value": brandlabel}
    if image:
        r["image"] = {"value": "http://commons.wikimedia.org/wiki/Special:FilePath/" + image}
    if start:
        r["start"] = {"value": start + "-01-01T00:00:00Z"}
    if end:
        r["end"] = {"value": end + "-01-01T00:00:00Z"}
    return r


SPARQL = {"results": {"bindings": [
    row("Q1", "Toyota Land Cruiser 300", "Q53268", "Toyota", "Toyota_LC300_front.jpg", "2021"),
    row("Q1", "Toyota Land Cruiser 300", "Q53268", "Toyota", None, "2020"),        # duplicate row, earlier year
    row("Q2", "Toyota Supra (A80)", "Q53268", "Toyota Motor Corporation", "Supra%20A80.jpg", "1993", "2002"),
    row("Q3", "Q999999", "Q53268", "Toyota"),                                     # unlabelled -> skipped
    row("Q8", "Daihatsu Mira", "Q53268", "Toyota", "Mira.jpg", brand="Q1", brandlabel="Daihatsu"),  # badge wins
    row("Q9", "Daihatsu Hijet", "Q1", "Daihatsu"),
    row("Q4", "Tata Nexon", "Q201", "Tata Motors", None, "2017", country="India"),
    row("Q5", "Tata Punch", "Q201", "Tata Motors", "Tata Punch.jpg", "2021", country="India"),
    row("Q6", "Lonely car", "Q300", "Tiny Brand"),                                 # brand with one model -> dropped
]}}


def page(title, short, artist="<a href='x'>Jane Doe</a>", w=4000, h=2600):
    return {"title": "File:" + title, "imageinfo": [{
        "url": "https://upload.wikimedia.org/x/" + title, "thumburl": "https://upload.wikimedia.org/thumb/" + title,
        "thumbwidth": 960, "thumbheight": 620, "width": w, "height": h,
        "descriptionurl": "https://commons.wikimedia.org/wiki/File:" + title,
        "extmetadata": {"LicenseShortName": {"value": short}, "Artist": {"value": artist},
                        "LicenseUrl": {"value": "https://creativecommons.org/licenses/by-sa/4.0"}}}]}


class TmpData(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data = Path(self.tmp.name)
        for mod in (common, catalog, photos, listings):
            self.addCleanup(mock.patch.object(mod, "DATA", self.data).stop) if hasattr(mod, "DATA") else None
            if hasattr(mod, "DATA"):
                mock.patch.object(mod, "DATA", self.data).start()

    def tearDown(self):
        mock.patch.stopall()
        self.tmp.cleanup()


class CatalogTest(TmpData):
    def test_parse_and_build(self):
        makes = catalog.parse(SPARQL["results"]["bindings"])
        self.assertEqual(set(makes["toyota"]["models"]), {"Q1", "Q2"})   # merged with "Toyota Motor Corporation", no Mira
        lc = makes["toyota"]["models"]["Q1"]
        self.assertEqual(lc["from"], 2020)
        self.assertEqual(lc["image"], "Toyota LC300 front.jpg")
        self.assertEqual(makes["toyota"]["models"]["Q2"]["image"], "Supra A80.jpg")
        self.assertEqual(set(makes["daihatsu"]["models"]), {"Q8", "Q9"})
        index, per = catalog.build(makes)
        self.assertEqual(sorted(i["make"] for i in index), ["Tata", "Toyota"])      # Daihatsu has no current models
        self.assertEqual([m["model"] for m in per["toyota"]], ["Toyota Land Cruiser 300"])  # Supra A80 ended 2002

    def test_us_list_and_umbrellas(self):
        makes = catalog.parse(SPARQL["results"]["bindings"])
        vp = {"Results": [{"Model_Name": "Supra"}, {"Model_Name": "Land Cruiser"}, {"MakeName": "TOYOTA"}]}
        with mock.patch.object(catalog, "get_json", return_value=vp), mock.patch.object(catalog.time, "sleep"):
            catalog.mark_us_current(None, {"toyota": makes["toyota"]})
        self.assertFalse(makes["toyota"]["models"]["Q2"].get("us_current"))  # old generation "Supra (A80)" never counts
        self.assertEqual(catalog.short_name("Toyota RAV4 (XA50)", "Toyota"), "rav4")
        kept = catalog.drop_umbrellas([{"model": "Toyota RAV4"}, {"model": "Toyota RAV4 (XA50)"}, {"model": "Toyota Yaris"}])
        self.assertEqual([m["model"] for m in kept], ["Toyota RAV4 (XA50)", "Toyota Yaris"])
        catalog.mark_succeeded(makes, [{"model": {"value": "http://www.wikidata.org/entity/Q1"}}])
        self.assertFalse(catalog.is_current(makes["toyota"]["models"]["Q1"]))   # replaced by a newer model

    def test_official_sites(self):
        makes = catalog.parse(SPARQL["results"]["bindings"])
        site = lambda q, u: {"model": {"value": f"http://www.wikidata.org/entity/{q}"}, "site": {"value": u}}
        n = catalog.add_model_sites(makes, [site("Q1", "http://toyota.example/lc"), site("Q1", "https://toyota.example/lc300")])
        self.assertEqual((n, makes["toyota"]["models"]["Q1"]["url"]), (1, "https://toyota.example/lc300"))
        self.assertEqual(catalog.best_url(["ftp://x", "https://a.com/long/path", "https://a.com"]), "https://a.com")
        self.assertEqual(catalog.best_url(["https://www.bmw.vn", "https://www.bmw.com", "https://www.bmw.de"]), "https://www.bmw.com")
        self.assertIsNone(catalog.best_url(["https://web.archive.org/web/2018/https://www.bmw.com/m2.html"]))
        self.assertEqual(catalog.best_url(["https://toyota.jp", "https://global.toyota"]), "https://global.toyota")

    def test_is_current(self):
        c = catalog.is_current
        self.assertTrue(c({"from": 1994, "to": None, "us_current": True}))
        self.assertTrue(c({"from": 2021, "to": None}))
        self.assertTrue(c({"from": 2019, "to": 2026}))
        self.assertFalse(c({"from": 2016, "to": 2022}))
        self.assertFalse(c({"from": 1993, "to": None}))
        self.assertFalse(c({"from": None, "to": None}))
        self.assertTrue(c({"from": None, "to": None, "price": {"year": 2024}}))

    def test_brand_names(self):
        for raw, want in [("Ford Motor Company", "Ford"), ("Audi AG", "Audi"), ("Hyundai Motor Company", "Hyundai"),
                          ("Mitsubishi Motors", "Mitsubishi"), ("Suzuki Motor Corporation", "Suzuki"), ("Volvo Cars", "Volvo"),
                          ("Škoda Auto", "Škoda"), ("Mercedes-Benz Group", "Mercedes-Benz"), ("BMW", "BMW"),
                          ("Tata Motors", "Tata"), ("Alfa Romeo", "Alfa Romeo"), ("General Motors", "General Motors")]:
            self.assertEqual(catalog.brand_name(raw), want, raw)

    def test_run_writes_files(self):
        empty = {"results": {"bindings": []}, "Results": []}
        with mock.patch.object(catalog, "get_json", side_effect=lambda *a, **k: SPARQL if "UNION" in (k.get("data") or {}).get("query", "") else empty) as g, \
                mock.patch.object(catalog.time, "sleep"):
            res = catalog.run()
        self.assertIn("data", g.call_args_list[0].kwargs)  # long queries go by POST
        self.assertEqual((res["brands"], res["models"], res["with_photo"]), (2, 3, 2))
        idx = json.loads((self.data / "catalog" / "index.json").read_text())
        self.assertEqual(idx[0]["slug"], "toyota")
        self.assertTrue((self.data / "catalog" / "tata.json").exists())


class PhotoTest(TmpData):
    def test_licences(self):
        for ok in ["CC BY-SA 4.0", "CC BY 2.0", "CC0", "Public domain", "CC BY-SA 3.0 de"]:
            self.assertTrue(photos.licence_ok(ok), ok)
        for bad in ["CC BY-NC 2.0", "CC BY-ND 4.0", "All rights reserved", ""]:
            self.assertFalse(photos.licence_ok(bad), bad)

    def test_to_photo_strips_html_and_rejects_nc(self):
        p = photos.to_photo(page("A.jpg", "CC BY-SA 4.0"))
        self.assertEqual(p["author"], "Jane Doe")
        self.assertEqual(p["file"], "A.jpg")
        self.assertIsNone(photos.to_photo(page("B.jpg", "CC BY-NC 2.0")))

    def test_search_prefers_exterior_landscape(self):
        resp = {"query": {"pages": [page("LC300 interior.jpg", "CC BY 4.0"), page("LC300 portrait.jpg", "CC BY 4.0", w=2000, h=3000),
                                    page("LC300 rear.jpg", "CC BY 4.0"), page("LC300 small front.jpg", "CC BY 4.0", w=800, h=500),
                                    page("LC300 front 2022.jpg", "CC BY-SA 4.0")]}}
        with mock.patch.object(photos, "get_json", return_value=resp):
            p = photos.search(None, "LC300")
        self.assertEqual(p["file"], "LC300 front 2022.jpg")

    def test_gallery_one_per_angle_front_first(self):
        c = [photos.to_photo(page(n, "CC BY 4.0")) for n in
             ["X rear.jpg", "X interior.jpg", "X side view.jpg", "X front IAA.jpg", "X front 2.jpg", "X engine.jpg", "X toy.jpg"]]
        g = photos.pick_gallery(c)
        self.assertEqual(g[0]["file"], "X front IAA.jpg")
        self.assertEqual([x["angle"] for x in g], ["front", "front", "side", "rear", "interior"])
        self.assertNotIn("X engine.jpg", [x["file"] for x in g])

    def test_catalogue_cache_and_merge(self):
        (self.data / "catalog").mkdir()
        common.write_json(self.data / "catalog" / "toyota.json", [{"id": "Q1", "model": "LC", "image": "A front.jpg"},
                                                                {"id": "Q2", "model": "S", "image": "B.jpg"},
                                                                {"id": "Q3", "model": "R", "image": "C rear.jpg"}])
        resp = {"query": {"pages": [page("A front.jpg", "CC BY-SA 4.0"), page("B.jpg", "CC BY-NC 2.0"), page("C rear.jpg", "CC BY 4.0")]}}
        with mock.patch.object(photos, "get_json", return_value=resp) as g, mock.patch.object(photos.time, "sleep"):
            n, shown = photos.catalogue_photos(None)
            self.assertEqual((n, shown), (3, 1))           # NC licence and rear view are hidden
            photos.catalogue_photos(None)                  # second run: everything cached, no new request
            self.assertEqual(g.call_count, 1)
        models = json.loads((self.data / "catalog" / "toyota.json").read_text())
        self.assertEqual(models[0]["photo"]["license"], "CC BY-SA 4.0")
        self.assertIsNone(models[1]["photo"])
        self.assertIsNone(models[2]["photo"])

    def test_galleries_written_and_flagged(self):
        (self.data / "catalog").mkdir()
        common.write_json(self.data / "catalog" / "kia.json", [{"id": "Q9", "model": "EV9", "cat": "Kia EV9", "recent": True},
                                                             {"id": "Q8", "model": "Old", "cat": None}])
        resp = {"query": {"pages": [page("EV9 front.jpg", "CC BY 4.0"), page("EV9 rear.jpg", "CC BY 4.0")]}}
        with mock.patch.object(photos, "get_json", return_value=resp), mock.patch.object(photos.time, "sleep"):
            made, total = photos.catalogue_galleries(None)
        self.assertEqual((made, total), (1, 1))
        self.assertEqual(len(json.loads((self.data / "g" / "Q9.json").read_text())), 2)
        self.assertTrue(json.loads((self.data / "catalog" / "kia.json").read_text())[0]["g"])


class PriceTest(unittest.TestCase):
    def test_recent_prices_converted(self):
        makes = catalog.parse(SPARQL["results"]["bindings"])
        b = lambda q, amt, unit, date=None, cat=None: {k: {"value": v} for k, v in {
            "model": f"http://www.wikidata.org/entity/{q}", "amt": amt, "unit": f"http://www.wikidata.org/entity/{unit}",
            "date": date and date + "-01-01T00:00:00Z", "cat": cat}.items() if v}
        catalog.apply_extra(makes, [b("Q1", "+8000000", "Q8146", "2024", "Toyota Land Cruiser 300"),
                                    b("Q1", "+50000", "Q4917", "2019"),
                                    b("Q2", "+40000", "Q4917", "1995")])     # old price ignored
        lc = makes["toyota"]["models"]["Q1"]
        self.assertEqual((lc["price"]["currency"], lc["price"]["usd"], lc["cat"]), ("JPY", 52000, "Toyota Land Cruiser 300"))
        self.assertNotIn("price", makes["toyota"]["models"]["Q2"])


class ListingTest(TmpData):
    def test_marketcheck_parse(self):
        x = {"id": 7, "heading": "2025 Kia EV9 GT-Line", "price": 61990, "miles": 12, "vdp_url": "https://d/1",
             "build": {"year": 2025, "make": "Kia", "model": "EV9", "trim": "GT-Line", "fuel_type": "Electric"},
             "media": {"photo_links": ["https://p/1.jpg"]}, "dealer": {"name": "Dealer", "city": "Austin", "country": "US"}}
        l = listings.mc_listing(x, "us")
        self.assertEqual((l["id"], l["currency"], l["photos"]), ("mc-7", "USD", ["https://p/1.jpg"]))
        self.assertIsNone(listings.mc_listing({"id": 1}, "us"))

    def test_run_without_key(self):
        with mock.patch.dict("os.environ", {}, clear=True):
            self.assertEqual(listings.run()["marketcheck"], "off (no key)")


if __name__ == "__main__":
    unittest.main()
