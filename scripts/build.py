#!/usr/bin/env python3
"""Join web/ and data/deals.json into the single index.html that GitHub Pages serves."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def build() -> int:
    read = lambda p: (ROOT / p).read_text(encoding="utf-8")
    page = read("web/index.html")
    parts = {
        '<link rel="stylesheet" href="./styles.css" />': f"<style>\n{read('web/styles.css')}</style>",
        '<script src="./kml-exporter.js"></script>': f"<script>window.DEALS = {read('data/deals.json').strip().replace('</', '<' + chr(92) + '/')};\nwindow.VENUES = {read('data/venues.json').strip().replace('</', '<' + chr(92) + '/')};</script>\n<script>\n{read('web/kml-exporter.js')}</script>",
        '<script src="./find.js"></script>': f"<script>\n{read('web/find.js')}</script>",
        '<script src="./app.js"></script>': f"<script>\n{read('web/app.js')}</script>",
    }
    for old, new in parts.items():
        if page.count(old) != 1:
            raise SystemExit(f"web/index.html should contain this once: {old}")
        page = page.replace(old, new)
    # Installed copies compare this with version.json to know when there's something newer.
    version = hashlib.sha256(page.encode()).hexdigest()[:12]
    page = page.replace("<script>window.DEALS", f'<script>window.VERSION = "{version}";\nwindow.DEALS', 1)
    (ROOT / "version.json").write_text(json.dumps({"version": version}) + "\n", encoding="utf-8")
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    print(f"index.html: {len(page.encode()) // 1024} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(build())
