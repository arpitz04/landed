"""Run every pipeline; one failing step never stops the others. Writes site/data/status.json."""
import datetime as dt
import sys
import traceback

from . import catalog, listings, photos
from .common import DATA, read_json, write_json

STEPS = [("catalog", catalog.run), ("photos", photos.run), ("listings", listings.run)]


def main(only=None):
    status = read_json(DATA / "status.json", {}) or {}
    failed = 0
    for name, fn in STEPS:
        if only and name not in only:
            continue
        t0 = dt.datetime.now(dt.timezone.utc)
        try:
            res = fn()
            status[name] = {"ok": True, "at": t0.isoformat(timespec="seconds"), "result": res}
            print(f"[ok] {name}: {res}")
        except Exception as e:  # keep going, record the error
            failed += 1
            prev = status.get(name, {})
            status[name] = {**prev, "ok": False, "error_at": t0.isoformat(timespec="seconds"), "error": str(e)[:300]}
            print(f"[fail] {name}: {e}")
            traceback.print_exc()
    status["updated"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    write_json(DATA / "status.json", status, compact=False)
    return failed


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1:]) == len(STEPS) else 0)
