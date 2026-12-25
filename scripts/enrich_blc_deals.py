#!/usr/bin/env python3
"""
Enrich data/brands.json and data/all-brands.json with:
- Exact Blue Light Card app Universal Links (https://www.bluelightcard.co.uk/company?cid=...)
  extracted from each brand's public bluelightcard.co.uk page (falling back to the official
  Universal Link search route https://www.bluelightcard.co.uk/search?q=<Brand> when no public
  company page exists).
- Dedicated public brand page URL (publicUrl).
- Richer deal summary (details), redemption instructions (howToUse), and availability channels
  (channels) parsed from public Blue Light Card UK pages (no login required).
"""
from __future__ import annotations

import concurrent.futures
import html
import json
import re
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITEMAP_URL = "https://www.bluelightcard.co.uk/en/sitemap.xml"
UA = "Mozilla/5.0 (compatible; BlueLightMapEnricher/1.0)"

# Explicit aliases where BLC's public URL slug differs from the display brand name
SLUG_ALIASES = {
    "ask-italian": ["ask"],
    "marks-and-spencer": ["m-and-s", "marks-and-spencer"],
    "toby-carvery": ["toby-carvey", "toby-carvery"],
    "moss": ["moss-bros"],
    "dominos-pizza": ["dominos"],
    "pizza-hut-restaurants": ["pizza-hut"],
    "vue-cinema": ["vue"],
    "the-north-face": ["north-face"],
    "costa": ["costa-coffee"],
    "costa-coffee": ["costa-coffee"],
    "co-op-food": ["co-op", "coop"],
    "asda": ["asda"],
    "m-s": ["m-and-s"],
    "b-q": ["b-and-q"],
    "b-m": ["b-and-m"],
    "h-m": ["h-and-m"],
    "atg-tickets": ["atg-tickets", "atg"],
    "cineworld": ["cineworld"],
    "odeon": ["odeon"],
    "everyman-cinema": ["everyman"],
    "picturehouse": ["picturehouse"],
    "showcase-cinemas": ["showcase"],
    "the-body-shop": ["body-shop"],
    "the-perfume-shop": ["perfume-shop"],
    "the-entertainer": ["entertainer"],
    "the-range": ["the-range", "range"],
    "the-works": ["the-works", "works"],
    "the-white-company": ["white-company"],
    "the-gym-group": ["gym-group"],
    "the-alchemist": ["alchemist"],
    "the-ivy": ["ivy"],
    "the-real-greek": ["real-greek"],
    "the-botanist": ["botanist"],
    "the-breakfast-club": ["breakfast-club"],
    "the-official-test-centre": [],
    "ee": ["ee"],
    "o2": ["o2"],
    "vodafone": ["vodafone"],
    "three": ["three", "three-mobile"],
    "sky": ["sky"],
    "bt": ["bt"],
    "virgin-media": ["virgin-media"],
    "national-tyres-and-autocare": ["national-tyres"],
    "halfords-autocentres": ["halfords-autocentres", "halfords"],
    "ats-euromaster": ["ats-euromaster"],
    "kwik-fit": ["kwik-fit"],
    "formula-one-autocentres": ["formula-one-autocentres", "f1-autocentres"],
    "protyre": ["protyre"],
    "esso-fuel-card": ["esso"],
    "shell": ["shell"],
    "bp": ["bp"],
    "greene-king-pubs": ["greene-king"],
    "hungry-horse": ["hungry-horse"],
    "flaming-grill": ["flaming-grill", "greene-king"],
    "chef-and-brewer": ["chef-and-brewer", "greene-king"],
    "marstons-pubs": ["marstons"],
    "harvester": ["harvester"],
    "beefeater": ["beefeater"],
    "brewers-fayre": ["brewers-fayre"],
    "table-table": ["table-table"],
    "miller-and-carter": ["miller-and-carter"],
    "vintage-inns": ["vintage-inns"],
    "all-bar-one": ["all-bar-one"],
    "nicholsons-pubs": ["nicholsons"],
    "oneill-s": ["oneills"],
    "oneills": ["oneills"],
    "sizzling-pubs": ["sizzling-pubs"],
    "ember-inns": ["ember-inns"],
    "stonehouse-pizza-and-carvery": ["stonehouse"],
    "yo-sushi": ["yo-sushi", "yo"],
    "cote": ["cote-brasserie", "cote"],
    "bills": ["bills"],
    "nandos": ["nandos"],
    "mcdonalds": ["mcdonalds"],
    "kfc": ["kfc"],
    "burger-king": ["burger-king"],
    "five-guys": ["five-guys"],
    "leon": ["leon"],
    "itsu": ["itsu"],
    "tortilla": ["tortilla"],
    "wasabi": ["wasabi"],
    "greggs": ["greggs"],
    "pret-a-manger": ["pret"],
    "caffe-nero": ["caffe-nero"],
    "starbucks": ["starbucks"],
    "tim-hortons": ["tim-hortons"],
    "krispy-kreme": ["krispy-kreme"],
    "hotel-chocolat": ["hotel-chocolat"],
    "john-lewis": ["john-lewis", "john-lewis-and-partners"],
    "jd-sports": ["jd-sports", "jd"],
    "sports-direct": ["sports-direct"],
    "go-outdoors": ["go-outdoors"],
    "mountain-warehouse": ["mountain-warehouse"],
    "pets-at-home": ["pets-at-home"],
    "hobbycraft": ["hobbycraft"],
    "dunelm": ["dunelm"],
    "wickes": ["wickes"],
    "screwfix": ["screwfix"],
    "toolstation": ["toolstation"],
    "currys": ["currys"],
    "argos": ["argos"],
    "ao": ["ao"],
    "apple": ["apple"],
    "samsung": ["samsung"],
    "dyson": ["dyson"],
    "ninja": ["ninja", "ninja-kitchen"],
    "shark": ["shark", "shark-clean"],
    "lakeland": ["lakeland"],
    "procook": ["procook"],
    "boots": ["boots"],
    "superdrug": ["superdrug"],
    "holland-and-barrett": ["holland-and-barrett"],
    "specsavers": ["specsavers"],
    "vision-express": ["vision-express"],
    "boots-opticians": ["boots-opticians", "boots"],
    "puregym": ["puregym"],
    "jd-gyms": ["jd-gyms"],
    "david-lloyd": ["david-lloyd"],
    "nuffield-health": ["nuffield-health"],
    "bannatyne-health-club": ["bannatyne"],
    "premier-inn": ["premier-inn"],
    "travelodge": ["travelodge"],
    "haven": ["haven"],
    "butlins": ["butlins"],
    "center-parcs": ["center-parcs"],
    "tui": ["tui"],
    "jet2holidays": ["jet2holidays", "jet2"],
    "easyjet-holidays": ["easyjet-holidays", "easyjet"],
    "booking-com": ["booking-com", "booking"],
    "hotels-com": ["hotels-com", "hotels"],
    "expedia": ["expedia"],
    "virgin-experience-days": ["virgin-experience-days"],
    "red-letter-days": ["red-letter-days"],
    "buyagift": ["buyagift"],
}


def slugify(s: str) -> str:
    s = s.lower()
    s = s.replace("&", " and ").replace("+", " plus ")
    s = s.replace("'", "").replace("\u2019", "").replace("\u2018", "")
    # Transliterate common accents
    for src, dst in [("é", "e"), ("è", "e"), ("ê", "e"), ("ô", "o"), ("à", "a"), ("ü", "u"), ("ñ", "n")]:
        s = s.replace(src, dst)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def build_sitemap_index() -> dict[str, tuple[int, str]]:
    req = urllib.request.Request(SITEMAP_URL, headers={"User-Agent": UA})
    xml = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", errors="ignore")
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", xml) if "/en/" in u and "/blog/" not in u]

    slug_map: dict[str, tuple[int, str]] = {}
    suffixes = [
        "-discount-code",
        "-discounts",
        "-discount",
        "-fuel-card",
        "-vouchers",
        "-voucher-code",
        "-offers",
        "-offer",
        "-gift-card",
        "-nhs-discount",
    ]

    def put(key: str, prio: int, url: str) -> None:
        if not key or len(key) < 2:
            return
        if key not in slug_map or prio < slug_map[key][0]:
            slug_map[key] = (prio, url)

    for u in urls:
        path = u.rstrip("/").split("/en/")[-1]
        is_gift_card = path.startswith("gift-cards/")
        leaf = path.split("/")[-1] if is_gift_card else path
        if "/" in leaf:
            continue
        base = leaf
        prio = 99
        for i, suf in enumerate(suffixes):
            if leaf.endswith(suf):
                base = leaf[: -len(suf)]
                prio = i + (8 if is_gift_card else 0)
                break
        if prio < 99:
            put(base, prio, u)
            put(re.sub(r"-+", "", base), prio + 1, u)
            if base.startswith("the-"):
                put(base[4:], prio + 1, u)
    return slug_map


def match_public_url(name: str, slug_map: dict[str, tuple[int, str]]) -> str | None:
    s = slugify(name)
    candidates = [s]
    if s in SLUG_ALIASES:
        candidates = SLUG_ALIASES[s] + candidates
    if s.startswith("the-"):
        candidates.append(s[4:])
    candidates.append(s.replace("-and-", "-"))
    candidates.append(re.sub(r"-+", "", s))
    candidates.append(re.sub(r"(?:^|-)and(?:-|$)", "-", s).replace("-", ""))
    # Strip trailing generic store words for fallback
    for tail in ["-restaurants", "-pubs", "-cinema", "-cinemas", "-food", "-uk", "-stores", "-hotels"]:
        if s.endswith(tail):
            candidates.append(s[: -len(tail)])

    for key in candidates:
        if key in slug_map:
            return slug_map[key][1]
    return None


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.skip = 0
        self.tag: str | None = None
        self.buf: list[str] = []
        self.blocks: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "nav", "footer", "noscript", "header"):
            self.skip += 1
        elif not self.skip and tag in ("h1", "h2", "h3", "p", "li"):
            self.tag = tag
            self.buf = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "nav", "footer", "noscript", "header") and self.skip:
            self.skip -= 1
        elif tag == self.tag:
            txt = " ".join("".join(self.buf).split())
            if txt and len(txt) > 10:
                self.blocks.append((tag, txt))
            self.tag = None

    def handle_data(self, data: str) -> None:
        if self.tag and not self.skip:
            self.buf.append(data)


BOILERPLATE_H2 = re.compile(
    r"^(community|resources|legal|are you eligible|who is eligible|why save|why shop|faqs|related|popular|sign up|join blue light)",
    re.I,
)
HOW_HEADING = re.compile(r"(how to use|how .* work|how to claim|how to redeem|how to get)", re.I)


def clean_sentence(s: str, max_len: int = 230) -> str:
    s = html.unescape(s or "")
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) <= max_len:
        return s
    # Trim cleanly at sentence or word boundary
    cut = s[:max_len]
    m = re.search(r"^(.{80,}?[.!?])\s", cut)
    if m:
        return m.group(1)
    return cut.rsplit(" ", 1)[0].rstrip(",;:") + "..."


def fetch_page_info(url: str) -> dict[str, object]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    raw = urllib.request.urlopen(req, timeout=15).read().decode("utf-8", errors="ignore")

    # 1. Extract official Universal Link (company?cid=... or offerdetails?oid=...)
    app_links = re.findall(
        r"https://www\.bluelightcard\.co\.uk/(?:company\?cid=[A-Za-z0-9_-]+|offerdetails\?(?:oid|cid)=[A-Za-z0-9_-]+)",
        raw,
    )
    app_url = None
    for l in app_links:
        if "/company?cid=" in l:
            app_url = l
            break
    if not app_url and app_links:
        app_url = app_links[0]

    # 2. Extract meta description
    meta_m = re.search(r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']', raw, re.I)
    if not meta_m:
        meta_m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']description["\']', raw, re.I)
    meta_desc = clean_sentence(meta_m.group(1), 240) if meta_m else ""

    # 3. Parse structured headings and paragraphs
    parser = PageParser()
    parser.feed(raw)
    blocks = [(t, txt) for t, txt in parser.blocks if not txt.startswith("© Blue")]

    headline = ""
    lead_p = ""
    how_p = ""

    for i, (t, txt) in enumerate(blocks):
        if t == "h2" and not headline and not BOILERPLATE_H2.search(txt) and not HOW_HEADING.search(txt):
            if any(k in txt.lower() for k in ("%", "£", "off", "save", "discount", "card", "free", "deal", "member")):
                headline = clean_sentence(txt, 110)
        if t == "p" and not lead_p and len(txt) > 45 and "membership costs" not in txt.lower():
            lead_p = clean_sentence(txt, 240)
        if t in ("h2", "h3") and HOW_HEADING.search(txt) and not how_p:
            # Grab next 1-2 paragraphs under the "How to use" section
            collected = []
            for j in range(i + 1, min(i + 4, len(blocks))):
                nt, ntxt = blocks[j]
                if nt in ("h1", "h2"):
                    break
                if nt == "p" and len(ntxt) > 25:
                    collected.append(ntxt)
                    if len(" ".join(collected)) > 170:
                        break
            if collected:
                how_p = clean_sentence(" ".join(collected), 240)

    # Infer redemption channels from the page copy
    combined = f"{headline} {lead_p} {how_p} {meta_desc}".lower()
    channels = []
    if "shopping card" in combined or "gift card" in combined:
        channels.append("Shopping Card")
    if "fuel card" in combined:
        channels.append("Fuel Card")
    if "show your blue light card" in combined or "at the till" in combined or "present your" in combined:
        channels.append("Show Card at Till")
    if "in-store" in combined or "in store" in combined or "at the till" in combined or "restaurant" in combined or "locations across the uk" in combined:
        channels.append("In-Store")
    if "online" in combined or "at checkout" in combined or "discount code" in combined:
        channels.append("Online")

    details = lead_p or meta_desc
    return {
        "publicUrl": url,
        "appUrl": app_url,
        "headline": headline,
        "details": details,
        "howToUse": how_p,
        "channels": list(dict.fromkeys(channels)),
    }


def make_search_app_url(brand_name: str) -> str:
    # Official iOS Universal Link & Android App Link route registered in BLC AASA/assetlinks
    return f"https://www.bluelightcard.co.uk/search?q={urllib.parse.quote(brand_name)}"


def default_how_to_use(redemption: str | None, mode: str | None, brand_name: str) -> str:
    if redemption == "shopping-card":
        return f"Open {brand_name} in the Blue Light Card app to buy a discounted Shopping Card before you pay — the saving is built in online and in-store."
    if redemption == "fuel-card":
        return f"Open {brand_name} in the Blue Light Card app to apply for or manage your discounted fuel card, then pay with it at participating forecourts."
    if redemption == "in-store":
        return f"Show your physical or digital Blue Light Card to staff at the till before paying. Open {brand_name} in the BLC app first to check any day/time exclusions."
    if redemption == "voucher":
        return f"Open {brand_name} in the Blue Light Card app to claim your unique voucher, barcode, or discount code before ordering or booking."
    if mode == "digital":
        return f"Open {brand_name} in the Blue Light Card app to copy your live member discount code or click through the verified partner link at checkout."
    return f"Open {brand_name} in the Blue Light Card app to view the live offer terms, copy your discount code, or confirm in-store card acceptance."


def default_channels(redemption: str | None, mode: str | None) -> list[str]:
    if redemption == "shopping-card":
        return ["Shopping Card", "In-Store", "Online"]
    if redemption == "fuel-card":
        return ["Fuel Card", "In-Store"]
    if redemption == "in-store":
        return ["In-Store", "Show Card at Till"]
    if redemption == "voucher":
        return ["Code / Voucher in App", "In-Store", "Online"]
    if mode == "digital":
        return ["Online", "Code in App"]
    return ["In-Store", "Online"]


def enrich_catalogs() -> dict[str, int]:
    brands_path = ROOT / "data" / "brands.json"
    all_path = ROOT / "data" / "all-brands.json"

    brands_data = json.loads(brands_path.read_text(encoding="utf-8"))
    all_data = json.loads(all_path.read_text(encoding="utf-8"))

    slug_map = build_sitemap_index()

    # Collect unique public URLs to fetch across both catalogs
    url_for_name: dict[str, str] = {}
    all_names = {b["name"] for b in brands_data["brands"]} | {b["name"] for b in all_data["brands"]}
    for name in all_names:
        u = match_public_url(name, slug_map)
        if u:
            url_for_name[name] = u

    unique_urls = sorted(set(url_for_name.values()))
    print(f"Matched {len(url_for_name)}/{len(all_names)} brands to {len(unique_urls)} public BLC pages. Fetching...")

    fetched: dict[str, dict[str, object]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        futs = {pool.submit(fetch_page_info, u): u for u in unique_urls}
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            u = futs[fut]
            done += 1
            try:
                fetched[u] = fut.result()
            except Exception:  # noqa: BLE001
                pass
            if done % 100 == 0 or done == len(unique_urls):
                print(f"  Fetched {done}/{len(unique_urls)} pages...")

    cid_hits = 0
    phys_cid_hits = 0
    details_hits = 0

    def apply_enrichment(entry: dict[str, object], is_phys: bool) -> None:
        nonlocal cid_hits, phys_cid_hits, details_hits
        name = str(entry["name"])
        red = entry.get("redemption")
        mode = entry.get("mode")
        pub_url = url_for_name.get(name)
        info = fetched.get(pub_url) if pub_url else None

        app_url = (info.get("appUrl") if info else None) or make_search_app_url(name)
        if "/company?cid=" in str(app_url):
            cid_hits += 1
            if is_phys:
                phys_cid_hits += 1

        entry["appUrl"] = app_url
        entry["blcUrl"] = app_url  # Primary link goes directly into the logged-in BLC app!
        if pub_url:
            entry["publicUrl"] = pub_url
        elif entry.get("publicUrl") and "/our-brands" in str(entry.get("publicUrl")):
            entry.pop("publicUrl", None)

        # Upgrade generic offer text if the page published a concrete headline
        cur_offer = str(entry.get("offer") or "")
        headline = str(info.get("headline") or "") if info else ""
        if headline and (
            "check blc app" in cur_offer.lower()
            or "member discount" in cur_offer.lower()
            or len(cur_offer) < 18
        ):
            clean_hl = re.sub(r"^Blue Light Card members\s+(can\s+)?", "", headline, flags=re.I)
            if clean_hl:
                clean_hl = clean_hl[0].upper() + clean_hl[1:]
                entry["offer"] = clean_hl

        details = str(info.get("details") or "") if info else ""
        if details:
            entry["details"] = details
            details_hits += 1
        elif not entry.get("details"):
            entry["details"] = f"Verified Blue Light Card partner ({name}). Tap Open in BLC App to view live member discount rates, codes, and current terms."

        how = str(info.get("howToUse") or "") if info else ""
        entry["howToUse"] = how if how else default_how_to_use(str(red) if red else None, str(mode) if mode else None, name)

        chans = list(info.get("channels") or []) if info else []
        if not chans:
            chans = default_channels(str(red) if red else None, str(mode) if mode else None)
        else:
            # Ensure redemption type cue is reflected cleanly
            if red == "shopping-card" and "Shopping Card" not in chans:
                chans.insert(0, "Shopping Card")
            elif red == "fuel-card" and "Fuel Card" not in chans:
                chans.insert(0, "Fuel Card")
            elif red == "in-store" and "In-Store" not in chans:
                chans.insert(0, "In-Store")
            if mode == "digital" and "Online" not in chans:
                chans.insert(0, "Online")
        entry["channels"] = chans[:4]

    for b in brands_data["brands"]:
        apply_enrichment(b, is_phys=True)

    # Also copy redemption / offer consistency into all-brands where physical brand matches
    phys_by_id = {b["id"]: b for b in brands_data["brands"]}
    for b in all_data["brands"]:
        if b["id"] in phys_by_id:
            pb = phys_by_id[b["id"]]
            b["redemption"] = pb.get("redemption")
            b["offer"] = pb.get("offer")
            b["appUrl"] = pb.get("appUrl")
            b["blcUrl"] = pb.get("appUrl")
            if pb.get("publicUrl"):
                b["publicUrl"] = pb["publicUrl"]
            b["details"] = pb.get("details")
            b["howToUse"] = pb.get("howToUse")
            b["channels"] = pb.get("channels")
        else:
            apply_enrichment(b, is_phys=False)

    brands_path.write_text(json.dumps(brands_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    all_path.write_text(json.dumps(all_data, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    stats = {
        "physicalTotal": len(brands_data["brands"]),
        "physicalDirectAppLinks": phys_cid_hits,
        "allBrandsTotal": len(all_data["brands"]),
        "allDirectCompanyLinks": sum(1 for b in all_data["brands"] if "/company?cid=" in str(b.get("appUrl", ""))),
        "allSearchAppLinks": sum(1 for b in all_data["brands"] if "/search?q=" in str(b.get("appUrl", ""))),
        "withPublicDetails": sum(1 for b in all_data["brands"] if b.get("publicUrl")),
    }
    print("Enrichment complete:", json.dumps(stats, indent=2))
    return stats


if __name__ == "__main__":
    enrich_catalogs()
