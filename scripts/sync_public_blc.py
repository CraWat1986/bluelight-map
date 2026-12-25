#!/usr/bin/env python3
"""
Sync public Blue Light Card UK brand listings and rebuild single-file GitHub Pages bundle.
Reads only the public https://www.bluelightcard.co.uk/en/our-brands page (no login).
"""
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUR_BRANDS_URL = "https://www.bluelightcard.co.uk/en/our-brands"


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def fetch_public_brand_names() -> list[str]:
    req = urllib.request.Request(
        OUR_BRANDS_URL,
        headers={"User-Agent": "Mozilla/5.0 (compatible; BlueLightMapSync/1.0)"},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        raw = resp.read().decode("utf-8", errors="replace")

    # Extract embedded JSON brand names if present in Next.js / Sanity payload
    names = set()
    for match in re.findall(r'"companyName"\s*:\s*"([^"]{2,60})"', raw):
        names.add(html.unescape(match.strip()))
    for match in re.findall(r'"brandName"\s*:\s*"([^"]{2,60})"', raw):
        names.add(html.unescape(match.strip()))
    return sorted(names)


def rebuild_bundle() -> None:
    html_src = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "web" / "styles.css").read_text(encoding="utf-8")
    brands = (ROOT / "data" / "brands.json").read_text(encoding="utf-8")
    all_brands = (ROOT / "data" / "all-brands.json").read_text(encoding="utf-8")
    kml_js = (ROOT / "web" / "kml-exporter.js").read_text(encoding="utf-8")
    app_js = (ROOT / "web" / "app.js").read_text(encoding="utf-8")

    bundled = html_src.replace('<link rel="stylesheet" href="./styles.css" />', f"<style>\n{css}\n</style>")
    inline_scripts = (
        f"<script>window.__EMBEDDED_BRANDS__ = {brands};\n"
        f"window.__EMBEDDED_ALL_BRANDS__ = {all_brands};</script>\n"
        f"<script>\n{kml_js}\n</script>\n"
        f"<script>\n{app_js}\n</script>"
    )
    bundled = bundled.replace(
        '  <script src="./kml-exporter.js"></script>\n  <script src="./app.js"></script>',
        inline_scripts,
    )
    (ROOT / "bluelight-map-live.html").write_text(bundled, encoding="utf-8")
    (ROOT / "index.html").write_text(bundled, encoding="utf-8")
    print(f"Rebuilt index.html ({len(bundled):,} bytes)")


def main() -> int:
    all_path = ROOT / "data" / "all-brands.json"
    all_data = json.loads(all_path.read_text(encoding="utf-8"))
    existing = {norm(b["name"]) for b in all_data["brands"]}

    added = 0
    try:
        fetched = fetch_public_brand_names()
        for name in fetched:
            if norm(name) not in existing:
                all_data["brands"].append(
                    {
                        "name": name,
                        "id": "dig-" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"),
                        "mode": "digital",
                        "physCategory": None,
                        "digitalCategory": "fashion-online",
                        "offer": "Blue Light Card member discount (check BLC app for live terms)",
                        "appUrl": f"https://www.bluelightcard.co.uk/search?q={urllib.parse.quote(name)}",
                        "blcUrl": f"https://www.bluelightcard.co.uk/search?q={urllib.parse.quote(name)}",
                    }
                )
                existing.add(norm(name))
                added += 1
        if added:
            all_data["brands"].sort(key=lambda x: x["name"].lower())
            all_data["metadata"]["total"] = len(all_data["brands"])
            all_data["metadata"]["digitalOnly"] = sum(
                1 for x in all_data["brands"] if x["mode"] == "digital"
            )
            all_path.write_text(
                json.dumps(all_data, separators=(",", ":"), ensure_ascii=False),
                encoding="utf-8",
            )
            print(f"Synced {added} newly listed public BLC brands.")
        else:
            print("Public BLC directory unchanged.")
    except Exception as exc:  # noqa: BLE001
        print(f"Skipped public BLC fetch ({exc}); keeping existing catalog.")

    if added or "--enrich" in sys.argv:
        try:
            from enrich_blc_deals import enrich_catalogs

            enrich_catalogs()
        except Exception as exc:  # noqa: BLE001
            print(f"Skipped deep-link enrichment ({exc}).")

    rebuild_bundle()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
