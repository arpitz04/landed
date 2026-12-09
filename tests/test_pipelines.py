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
        index, per = catalog.build(makes, min_models=2)
        self.assertEqual(sorted(i["make"] for i in index), ["Daihatsu", "Tata", "Toyota"])

    def test_brand_names(self):
        for raw, want in [("Ford Motor Company", "Ford"), ("Audi AG", "Audi"), ("Hyundai Motor Company", "Hyundai"),
                          ("Mitsubishi Motors", "Mitsubishi"), ("Suzuki Motor Corporation", "Suzuki"), ("Volvo Cars", "Volvo"),
                          ("Škoda Auto", "Škoda"), ("Mercedes-Benz Group", "Mercedes-Benz"), ("BMW", "BMW"),
                          ("Tata Motors", "Tata"), ("Alfa Romeo", "Alfa Romeo"), ("General Motors", "General Motors")]:
            self.assertEqual(catalog.brand_name(raw), want, raw)

    def test_run_writes_files(self):
        with mock.patch.object(catalog, "get_json", return_value=SPARQL):
            res = catalog.run()
        self.assertEqual(res, {"brands": 3, "models": 6, "with_photo": 4})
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
                                    page("LC300 front 2022.jpg", "CC BY-SA 4.0")]}}
        with mock.patch.object(photos, "get_json", return_value=resp):
            p = photos.search(None, "LC300")
        self.assertEqual(p["file"], "LC300 front 2022.jpg")

    def test_catalogue_cache_and_merge(self):
        (self.data / "catalog").mkdir()
        common.write_json(self.data / "catalog" / "toyota.json", [{"id": "Q1", "model": "LC", "image": "A.jpg"}, {"id": "Q2", "model": "S", "image": "B.jpg"}])
        resp = {"query": {"pages": [page("A.jpg", "CC BY-SA 4.0"), page("B.jpg", "CC BY-NC 2.0")]}}
        with mock.patch.object(photos, "get_json", return_value=resp) as g, mock.patch.object(photos.time, "sleep"):
            n, total = photos.catalogue_photos(None)
            self.assertEqual((n, total), (2, 1))
            photos.catalogue_photos(None)          # second run: everything cached, no new request
            self.assertEqual(g.call_count, 1)
        models = json.loads((self.data / "catalog" / "toyota.json").read_text())
        self.assertEqual(models[0]["photo"]["license"], "CC BY-SA 4.0")
        self.assertIsNone(models[1]["photo"])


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
