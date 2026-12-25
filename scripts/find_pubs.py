#!/usr/bin/env python3
"""
Write data/venues.json: every pub in chains whose pubs have their own names (Wingfield Farm, The Darleys).
The map can't tell from the name who runs them, so this uses each chain's own public pub list.

Usage: python3 scripts/find_pubs.py     about 6 minutes. A chain that can't be read keeps its last list.
"""
import html
import json
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "venues.json"
GREENE_KING = {
    "farmhouse-inns": "www.farmhouseinns.co.uk",
    "chef-brewer": "www.chefandbrewer.com",
    "hungry-horse": "www.hungryhorse.co.uk",
    "flaming-grill": "www.flaminggrillpubs.co.uk",
    "greene-king": "www.greeneking.co.uk",
}
# Left out by Greene King's own Blue Light terms.
NOT_THESE = re.compile(r"boat.*catherine|four oaks.*sutton|foundry bell|watermill.*dorking|cart (&|and) horses.*worthy|prince of wales.*esher|seared", re.I)


def get(url: str) -> str:
    for _ in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; BlueLightMapCheck/2.0)"}), timeout=30) as r:
                return r.read().decode("utf-8", "ignore")
        except OSError:
            time.sleep(2)
    return ""


def field(page: str, name: str) -> str:
    m = re.search(rf'"{name}":\s*"?([^",}}]*)', page)
    return html.unescape(m[1]).strip() if m else ""


def venue(brand, name, lat, lon, addr="", tel="") -> dict | None:
    try:
        lat, lon = round(float(lat), 5), round(float(lon), 5)
    except ValueError:
        return None
    return {"b": brand, "n": name, "at": [lat, lon], "a": addr, "t": tel} if name and 49 < lat < 61 and -9 < lon < 2.5 else None


def greene_king(brand: str) -> list:
    site = "https://" + GREENE_KING[brand]
    paths = sorted(set(re.findall(r'href="[^"]*(/pubs/[^"/]+/[^"/]+)/?"', get(site + "/pubs-sitemap"))))

    def one(path):
        time.sleep(0.3)
        page = get(site + path)
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
        name = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h1[1]))).strip() if h1 else ""
        if NOT_THESE.search(name + " " + field(page, "addressLocality")):
            return None
        return venue(brand, name, field(page, "latitude"), field(page, "longitude"), ", ".join(x for x in (field(page, "streetAddress"), field(page, "postalCode")) if x), field(page, "telephone"))

    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(one, paths))


def marstons() -> list:
    site, out = "https://www.marstonspubs.co.uk/ajax/finder/", []
    ids = [m["i"] for m in json.loads(get(site + "markers/") or '{"markers":[]}')["markers"]]
    for i in range(0, len(ids), 25):
        time.sleep(0.3)
        for p in json.loads(get(site + "outlet/?" + "&".join(f"p={x}" for x in ids[i : i + 25])) or '{"outlets":[]}')["outlets"]:
            out.append(venue("marstons", p["name"], p["lat"], p["lng"], p.get("address") or "", p.get("tel") or ""))
    return out


def heritage() -> list:
    out = []
    for m in re.findall(r"<loc>([^<]*venue-sg[^<]*)</loc>", get("https://www.heritagepubs.co.uk/sitemap.xml")):
        links = re.findall(r"<loc>([^<]*)</loc>", get(m))
        page = get(links[0]) if links else ""
        title = re.search(r"<title>(.*?)</title>", page, re.S)
        if title:
            out.append(venue("heritage-pubs", html.unescape(title[1]).split("|")[0].strip(), field(page, "latitude"), field(page, "longitude"), field(page, "postalCode"), field(page, "telephone")))
    return out


def main() -> int:
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else []
    known = {d["id"] for d in json.loads((OUT.parent / "deals.json").read_text(encoding="utf-8"))["deals"]}
    out = []
    for brand, read in [*((b, lambda b=b: greene_king(b)) for b in GREENE_KING), ("marstons", marstons), ("heritage-pubs", heritage)]:
        if brand not in known:
            raise SystemExit(f"{brand} is not in deals.json")
        before = [v for v in old if v["b"] == brand]
        try:
            now = [v for v in read() if v]
        except (OSError, ValueError, KeyError) as e:
            print(brand, "could not be read:", e)
            now = []
        ok = now and len(now) >= len(before) * 0.8
        print(brand, len(now), "" if ok else f"- too few, keeping the last {len(before)}", flush=True)
        out += now if ok else before
    out.sort(key=lambda v: (v["b"], v["n"], v["at"]))
    OUT.write_text("[" + ",\n".join(json.dumps(v, ensure_ascii=False, separators=(",", ":")) for v in out) + "]\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
