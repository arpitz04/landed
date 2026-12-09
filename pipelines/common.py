"""Shared helpers: polite HTTP session with retries, JSON writing, paths."""
import json
import os
import re
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "site" / "data"
REPO = os.environ.get("GITHUB_REPOSITORY", "landed/landed")
# Wikimedia asks every bot to identify itself with a contact URL.
UA = f"LandedDataBot/0.2 (https://github.com/{REPO}; open-source car import price project) python-requests"


def session():
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Accept": "application/json"})
    return s


def get_json(s, url, params=None, tries=4, timeout=90, data=None):
    """GET (or POST when `data` is given) with exponential backoff; honours Retry-After on 429/503."""
    for i in range(tries):
        try:
            r = s.post(url, data=data, timeout=timeout) if data is not None else s.get(url, params=params, timeout=timeout)
            if r.status_code in (429, 503):
                wait = int(r.headers.get("Retry-After", 2 ** (i + 2)))
                time.sleep(min(wait, 60))
                continue
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError):
            if i == tries - 1:
                raise
            time.sleep(2 ** (i + 1))
    raise RuntimeError(f"gave up on {url}")


def write_json(path, obj, compact=True):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        if compact:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(obj, f, ensure_ascii=False, indent=1)
    tmp.replace(path)


def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def slug(s):
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s or "other"


def strip_html(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    s = re.sub(r"\s+", " ", s).strip()
    return s[:120]
