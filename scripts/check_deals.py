#!/usr/bin/env python3
"""
Rebuild data/deals.json, the one list the map uses, from what Blue Light Card says in public.

- data/brands.json and data/all-brands.json: which brands exist, and how to find their shops.
- data/rulings.json: decisions made by reading the pages. These always win.
- Blue Light Card's public pages (no login): used for every brand without a ruling,
  and to warn when a ruling may be out of date.

Usage: python3 scripts/check_deals.py            read the pages, rebuild the list
       python3 scripts/check_deals.py --offline  rebuild from data/ alone, change no offers
"""
from __future__ import annotations

import concurrent.futures
import datetime
import html
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
UA = {"User-Agent": "Mozilla/5.0 (compatible; BlueLightMapCheck/2.0)"}

NO_DEAL = re.compile(
    r"(isn.t|is not|does not|doesn.t|not) (currently )?(a (direct )?Blue Light Card partner|partner(ed)? (directly )?with)"
    r"|there is no [\w&' ]{2,30} discount code available at the moment"
    r"|Blue Light Card (does not|doesn.t) (currently )?(offer|have) an? "
    r"|while discounts are not currently available|doesn.t currently offer a discount code"
    r"|don.t (currently )?(have|offer) an active",
    re.I,
)
ONLINE_ONLY = re.compile(
    r"online (orders?|purchases?|use|redemption|shopping)? ?only|only (be used |valid |available |redeemable |for |on )*online"
    r"|not valid (in|for in)[- ]?(any |store)",
    re.I,
)
ENDED = re.compile(r"\b(?:to|until|ends?(?: on)?) (\d{1,2} [A-Z][a-z]+ 20\d\d)")
PERCENT = re.compile(r"(?:(up to|extra) )?(\d{1,2}(?:\.\d{1,2})?)% ?(off|discount|saving)?", re.I)
MAIN = re.compile(r"^#h[12] ")
BUYS_CARD = re.compile(r"discounted [\w&'’ ]{0,30}(shopping|gift) cards?", re.I)


def get(url: str) -> str:
    for attempt in range(2):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
                return r.read().decode("utf-8", "ignore")
        except OSError:
            time.sleep(2)
    return ""


def read_page(url: str) -> list[str]:
    """A page as plain lines: title, description, then the text, headings marked #h1 to #h4."""
    time.sleep(0.4)
    raw = get(url)
    if not raw:
        return []
    title = re.search(r"<title>(.*?)</title>", raw, re.S)
    if not title or not title[1].strip():
        return []  # The site answers 200 with an untitled page when there is nothing there.
    meta = re.search(r'<meta[^>]+name="description"[^>]+content="([^"]*)"', raw)
    text = re.sub(r"<(script|style|noscript|svg|nav|footer|header)[^>]*>.*?</\1>", " ", raw, flags=re.S)
    text = re.sub(r"<(h[1-4])[^>]*>", r"\n#\1 ", text)
    text = re.sub(r"</?(b|strong|em|i|span|a|u|sup)(\s[^>]*)?>", "", text)
    lines = html.unescape(re.sub(r"<[^>]+>", "\n", text)).split("\n")
    head = [html.unescape(m.group(1)) if m else "" for m in (title, meta)]
    return ["#h1 " + h for h in head] + [s for s in (re.sub(r"\s+", " ", x).strip() for x in lines) if len(s) > 12]


def saving(lines: list[str]) -> str:
    """The amount in the page's title, description or main headings, or nothing if it gives none."""
    for line in (x for x in lines if MAIN.match(x)):
        for m in PERCENT.finditer(line):
            near = line[max(0, m.start() - 30) : m.end() + 40].lower()
            if (m[3] or re.search(r"save|get|discount|enjoy|members", near)) and "sale" not in near:
                lead = (m[1] or "").capitalize()
                return f"{lead} {m[2]}% off".strip()
    return ""


def past(lines: list[str]) -> str:
    for line in lines:
        for day in ENDED.findall(line):
            try:
                if datetime.datetime.strptime(day, "%d %B %Y").date() < datetime.date.today():
                    return day
            except ValueError:
                pass
    return ""


def listed_pages(known: set[str], ignore: dict) -> list[str]:
    """Compare our brand pages with Blue Light Card's own site map: what is new, and what has gone."""
    listed = set(re.findall(r"<loc>([^<]*)</loc>", get("https://www.bluelightcard.co.uk/en/sitemap.xml")))
    if len(listed) < 500:
        return ["The site map could not be read, so new brands were not looked for"]
    slug = lambda u: u.rsplit("/", 1)[1]
    ours = {slug(u) for u in known} | set(ignore)
    new = {u for u in listed if re.search(r"-discount-codes?$", u) and slug(u) not in ours}
    return [f"New brand page: {u}" for u in sorted(new)] + [f"Page has gone: {u}" for u in sorted(known - listed)]


def main() -> int:
    offline = "--offline" in sys.argv
    load = lambda n: json.loads((DATA / n).read_text(encoding="utf-8"))
    shops, everyone, rulings = load("brands.json"), load("all-brands.json"), load("rulings.json")
    old = {}
    if (DATA / "deals.json").exists():
        old = {d["id"]: d for d in load("deals.json")["deals"]}

    # One entry per brand: the entry that can be found on a map wins over its online twin.
    brands, seen = [], set()
    for b in shops["brands"] + everyone["brands"]:
        if b["name"].lower() not in seen:
            seen.add(b["name"].lower())
            brands.append(b)
    kinds = {b["name"].lower(): b.get("digitalCategory") for b in everyone["brands"]}

    pages: dict[str, list[str]] = {}
    if not offline:
        urls = sorted({b["publicUrl"] for b in brands if b.get("publicUrl")})
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            pages = dict(zip(urls, pool.map(read_page, urls)))
        if sum(1 for p in pages.values() if p) < len(urls) * 0.8:
            print("Too few pages could be read. Nothing changed.")
            return 1

    out, look = [], []
    if not offline:
        look += listed_pages(set(urls), rulings.get("ignore", {}))
    for b in brands:
        name, rule = b["name"], rulings["brands"].get(b["name"])
        page = pages.get(b.get("publicUrl") or "", [])
        card = any(BUYS_CARD.search(x) for x in page)
        gone = any(NO_DEAL.search(x) for x in page) and not card
        if rule:
            d = {"where": rule["where"], "offer": rule["offer"], "note": rule.get("note", "")}
            changed = []
            if gone and rule["where"] not in ("none", "card"):
                changed.append("the page now says there is no discount")
            if past(page) and rule["where"] not in ("none", "ask"):
                changed.append(f"a date on the page has passed ({past(page)})")
            if rule["where"] == "till" and any(ONLINE_ONLY.search(x) for x in page):
                changed.append("the page mentions online only")
            if changed:
                # Until someone reads it again, the map must not promise it.
                d = {"where": "ask", "offer": "May have changed", "note": f"This was “{rule['offer']}”, but Blue Light Card’s page has changed since. Check the app before you go."}
            if page and rule["where"] == "none" and not gone:
                changed.append("may be a partner again")
            look += [f"{name}: {c}" for c in changed]
        elif page:
            d = {"where": "none" if gone else "online", "offer": saving(page) or ("Discounted Shopping Card" if card else "Discount code"), "note": ""}
            if gone:
                d.update(offer="No discount at the moment", note="Blue Light Card’s own page says there is no discount here at the moment.")
        elif b["id"] in old:
            d = {k: old[b["id"]].get(k, "") for k in ("where", "offer", "note")}
        else:
            d = {"where": "online", "offer": "Discount code", "note": ""}
        out.append(
            {
                "id": b["id"], "name": name, "cat": b.get("category") or b.get("physCategory") or "",
                "sub": b.get("subcategory", ""), "kind": kinds.get(name.lower()) or "",
                **{k: v for k, v in d.items() if v},
                "app": b.get("appUrl") or b.get("blcUrl") or "",
                **({"page": b["publicUrl"]} if b.get("publicUrl") else {}),
                # Only brands with something to use in person are looked for on the map.
                **({"osm": b["osmRegex"]} if b.get("osmRegex") and d["where"] not in ("online", "none") else {}),
                **({"web": b["websiteRegex"]} if b.get("websiteRegex") and d["where"] not in ("online", "none") else {}),
            }
        )
    out.sort(key=lambda d: d["name"].lower())
    checked = datetime.date.today().isoformat()
    if offline and (DATA / "deals.json").exists():
        checked = load("deals.json")["checked"]
    (DATA / "deals.json").write_text(
        json.dumps({"checked": checked, "deals": out}, ensure_ascii=False, separators=(",", ":")).replace("},{", "},\n{") + "\n",
        encoding="utf-8",
    )
    (DATA / "needs-a-look.md").write_text(
        "# Deals to read again by hand\n\nWritten by scripts/check_deals.py. Put the answer in data/rulings.json.\n\n"
        + ("\n".join("- " + x for x in look) or "Nothing at the moment.") + "\n",
        encoding="utf-8",
    )
    count = {w: sum(d["where"] == w for d in out) for w in ("till", "card", "book", "fuel", "ask", "online", "none")}
    print(len(out), "brands:", count, "| to look at:", len(look))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
