#!/usr/bin/env python3
"""
Blue Light Card UK Map Exporter (CLI)

Generates Google My Maps (.kml), GeoJSON (.geojson), and CSV (.csv) overlays
of participating UK Blue Light Card physical branches around any UK postcode
or city, using OpenStreetMap (Overpass API) + Postcodes.io.

Zero third-party Python dependencies (Python 3.9+ stdlib only).

Examples:
    python3 export_blc_map.py --location "M1 1AE" --radius-km 4 --out-dir ./exports
    python3 export_blc_map.py --location "Bristol" --radius-km 5 --categories food supermarkets
    python3 export_blc_map.py --location "SW1A 1AA" --radius-km 2.5 --custom-pins my_local.json
"""

import argparse
import csv
import json
import math
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

OVERPASS_MIRRORS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

UK_CITY_PRESETS = {
    "london": (51.5074, -0.1278, "Central London"),
    "manchester": (53.4808, -2.2426, "Manchester"),
    "birmingham": (52.4862, -1.8904, "Birmingham"),
    "edinburgh": (55.9533, -3.1883, "Edinburgh"),
    "glasgow": (55.8642, -4.2518, "Glasgow"),
    "bristol": (51.4545, -2.5879, "Bristol"),
    "leeds": (53.8008, -1.5491, "Leeds"),
    "liverpool": (53.4084, -2.9916, "Liverpool"),
    "cardiff": (51.4816, -3.1791, "Cardiff"),
    "belfast": (54.5973, -5.9301, "Belfast"),
    "newcastle": (54.9783, -1.6178, "Newcastle upon Tyne"),
    "sheffield": (53.3811, -1.4701, "Sheffield"),
    "nottingham": (52.9548, -1.1581, "Nottingham"),
    "leicester": (52.6369, -1.1398, "Leicester"),
    "oxford": (51.7520, -1.2577, "Oxford"),
    "cambridge": (52.2053, 0.1218, "Cambridge"),
    "brighton": (50.8225, -0.1372, "Brighton"),
    "york": (53.9591, -1.0815, "York"),
    "bath": (51.3758, -2.3599, "Bath"),
    "southampton": (50.9097, -1.4044, "Southampton"),
}

REDEMPTION_LABELS = {
    "in-store": "Show BLC card / in-store",
    "shopping-card": "Discounted Shopping Card",
    "voucher": "Voucher / online booking",
    "fuel-card": "BLC Fuel Card",
    "custom": "Local BLC offer",
}

USER_AGENT = "BlueLightMapExporter/1.0 (+https://openstreetmap.org)"


def http_json(url: str, data: bytes | None = None, timeout: int = 30) -> dict | list:
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            **(
                {"Content-Type": "application/x-www-form-urlencoded"}
                if data is not None
                else {}
            ),
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        if not raw.lstrip().startswith(("{", "[")):
            raise ValueError(f"Non-JSON response from {url}")
        return json.loads(raw)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lon / 2) ** 2
    )
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def resolve_uk_location(query: str) -> tuple[float, float, str]:
    q = query.strip()
    if q.lower() in UK_CITY_PRESETS:
        return UK_CITY_PRESETS[q.lower()]

    cleaned = re.sub(r"\s+", "", q)
    if re.match(r"^[A-Za-z]{1,2}\d[A-Za-z\d]?\d[A-Za-z]{2}$", cleaned):
        url = f"https://api.postcodes.io/postcodes/{urllib.parse.quote(cleaned)}"
        res = http_json(url, timeout=12)
        if isinstance(res, dict) and res.get("result"):
            r = res["result"]
            return float(r["latitude"]), float(r["longitude"]), str(r["postcode"])

    if re.match(r"^[A-Za-z]{1,2}\d[A-Za-z\d]?$", cleaned):
        url = f"https://api.postcodes.io/outcodes/{urllib.parse.quote(cleaned)}"
        res = http_json(url, timeout=12)
        if isinstance(res, dict) and res.get("result"):
            r = res["result"]
            return float(r["latitude"]), float(r["longitude"]), str(r["outcode"])

    nom_url = (
        "https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&limit=1&q="
        + urllib.parse.quote(q)
    )
    hits = http_json(nom_url, timeout=15)
    if isinstance(hits, list) and hits:
        return (
            float(hits[0]["lat"]),
            float(hits[0]["lon"]),
            hits[0]["display_name"].split(",")[0],
        )

    raise RuntimeError(f'Could not resolve UK location "{query}".')


def is_likely_business_poi(tags: dict) -> bool:
    if not tags:
        return False
    for blocked in ("highway", "public_transport", "railway", "route", "waterway"):
        if blocked in tags:
            return False
    return bool(
        tags.get("shop")
        or tags.get("amenity")
        or tags.get("leisure")
        or tags.get("tourism")
        or tags.get("craft")
        or tags.get("office")
        or tags.get("brand")
        or (tags.get("building") and tags.get("building") != "yes")
    )


def format_address(tags: dict) -> str:
    street = " ".join(
        p for p in (tags.get("addr:housenumber"), tags.get("addr:street")) if p
    )
    locality = tags.get("addr:suburb") or tags.get("addr:city") or tags.get("addr:town")
    postcode = tags.get("addr:postcode")
    return ", ".join(p for p in (street, locality, postcode) if p)


def fetch_osm_branches(
    lat: float, lon: float, radius_km: float, brands: list[dict]
) -> list[dict]:
    radius_m = int(round(radius_km * 1000))
    combined_pattern = "|".join(f"({b['osmRegex']})" for b in brands)
    overpass_ql = (
        f"[out:json][timeout:30];\n"
        f"(\n"
        f'  node(around:{radius_m},{lat:.5f},{lon:.5f})["name"~"{combined_pattern}",i];\n'
        f'  way(around:{radius_m},{lat:.5f},{lon:.5f})["name"~"{combined_pattern}",i];\n'
        f'  node(around:{radius_m},{lat:.5f},{lon:.5f})["brand"~"{combined_pattern}",i];\n'
        f'  way(around:{radius_m},{lat:.5f},{lon:.5f})["brand"~"{combined_pattern}",i];\n'
        f");\n"
        f"out center tags;"
    )
    encoded = urllib.parse.urlencode({"data": overpass_ql}).encode("utf-8")

    payload = None
    last_err = None
    for mirror in OVERPASS_MIRRORS:
        try:
            payload = http_json(mirror, data=encoded, timeout=35)
            break
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"[warn] Mirror {mirror} failed ({exc}); trying next...", file=sys.stderr)

    if not isinstance(payload, dict):
        raise RuntimeError(f"All Overpass mirrors failed: {last_err}")

    compiled = [(b, re.compile(b["osmRegex"], re.IGNORECASE)) for b in brands]
    matched = []
    for elem in payload.get("elements", []):
        tags = elem.get("tags") or {}
        if not is_likely_business_poi(tags):
            continue
        e_lat = elem.get("lat") if "lat" in elem else (elem.get("center") or {}).get("lat")
        e_lon = elem.get("lon") if "lon" in elem else (elem.get("center") or {}).get("lon")
        if e_lat is None or e_lon is None:
            continue

        matched_brand = None
        for candidate in (tags.get("brand"), tags.get("name"), tags.get("operator")):
            if not candidate:
                continue
            c_clean = candidate.strip()
            for brand, pattern in compiled:
                if pattern.search(c_clean):
                    matched_brand = brand
                    break
            if matched_brand:
                break

        if not matched_brand:
            continue

        osm_name = tags.get("name") or matched_brand["name"]
        if (
            matched_brand["name"].lower() in osm_name.lower()
            or osm_name.lower() in matched_brand["name"].lower()
        ):
            display_name = osm_name
        else:
            display_name = f"{osm_name} ({matched_brand['name']})"

        address = format_address(tags)
        dist = haversine_km(lat, lon, float(e_lat), float(e_lon))
        richness = (2 if address else 0) + (1 if tags.get("opening_hours") else 0)

        matched.append(
            {
                "id": f"osm-{elem['type']}-{elem['id']}",
                "brandId": matched_brand["id"],
                "brandName": matched_brand["name"],
                "name": osm_name,
                "displayName": display_name,
                "category": matched_brand["category"],
                "subcategory": matched_brand["subcategory"],
                "redemption": matched_brand["redemption"],
                "offer": matched_brand["offer"],
                "blcUrl": matched_brand["blcUrl"],
                "lat": float(e_lat),
                "lon": float(e_lon),
                "address": address,
                "openingHours": tags.get("opening_hours", ""),
                "distanceKm": round(dist, 3),
                "source": "openstreetmap",
                "_richness": richness,
            }
        )

    matched.sort(key=lambda x: (-x["_richness"], x["distanceKm"]))
    deduped = []
    for place in matched:
        if any(
            existing["brandId"] == place["brandId"]
            and haversine_km(existing["lat"], existing["lon"], place["lat"], place["lon"]) < 0.065
            for existing in deduped
        ):
            continue
        place.pop("_richness", None)
        deduped.append(place)

    deduped.sort(key=lambda x: x["distanceKm"])
    return deduped


def build_kml(places: list[dict], categories: dict, title: str) -> str:
    styles = []
    for cat_key, meta in categories.items():
        icon = meta.get("kmlIcon", "http://maps.google.com/mapfiles/kml/paddle/blu-circle.png")
        styles.append(
            f'    <Style id="style-{xml_escape(cat_key)}">\n'
            f"      <IconStyle>\n"
            f"        <scale>1.0</scale>\n"
            f"        <Icon><href>{xml_escape(icon)}</href></Icon>\n"
            f"      </IconStyle>\n"
            f"      <LabelStyle><scale>0.85</scale></LabelStyle>\n"
            f"    </Style>"
        )

    grouped: dict[str, list[dict]] = {k: [] for k in categories}
    for p in places:
        grouped.setdefault(p["category"], []).append(p)

    folders = []
    for cat_key, items in grouped.items():
        if not items:
            continue
        cat_label = categories.get(cat_key, {}).get("label", cat_key)
        placemarks = []
        for p in items:
            red_label = REDEMPTION_LABELS.get(p.get("redemption", ""), p.get("redemption", ""))
            desc_parts = [
                f"Offer: {p['offer']}",
                f"How to use: {red_label}",
                f"Type: {p['subcategory']}" if p.get("subcategory") else "",
                f"Address: {p['address']}" if p.get("address") else "",
                f"Hours: {p['openingHours']}" if p.get("openingHours") else "",
                f"Blue Light Card: {p['blcUrl']}" if p.get("blcUrl") else "",
            ]
            desc = "\n".join(line for line in desc_parts if line)
            placemarks.append(
                "      <Placemark>\n"
                f"        <name>{xml_escape(p['displayName'])}</name>\n"
                f"        <description>{xml_escape(desc)}</description>\n"
                f"        <styleUrl>#style-{xml_escape(cat_key)}</styleUrl>\n"
                "        <ExtendedData>\n"
                f'          <Data name="Brand"><value>{xml_escape(p["brandName"])}</value></Data>\n'
                f'          <Data name="Category"><value>{xml_escape(cat_label)}</value></Data>\n'
                f'          <Data name="Offer"><value>{xml_escape(p["offer"])}</value></Data>\n'
                f'          <Data name="Redemption"><value>{xml_escape(red_label)}</value></Data>\n'
                f'          <Data name="Address"><value>{xml_escape(p.get("address", ""))}</value></Data>\n'
                f'          <Data name="BLC_URL"><value>{xml_escape(p.get("blcUrl", ""))}</value></Data>\n'
                "        </ExtendedData>\n"
                f"        <Point><coordinates>{p['lon']:.6f},{p['lat']:.6f},0</coordinates></Point>\n"
                "      </Placemark>"
            )
        folders.append(
            "    <Folder>\n"
            f"      <name>{xml_escape(cat_label)} ({len(items)})</name>\n"
            + "\n".join(placemarks)
            + "\n    </Folder>"
        )

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<kml xmlns="http://www.opengis.net/kml/2.2">\n'
        "  <Document>\n"
        f"    <name>{xml_escape(title)}</name>\n"
        "    <description>Blue Light Card UK participating store branches from public BLC listings + OpenStreetMap (ODbL). Always confirm latest T&amp;Cs in the BLC app.</description>\n"
        + "\n".join(styles)
        + "\n"
        + "\n".join(folders)
        + "\n  </Document>\n</kml>\n"
    )


def build_geojson(places: list[dict], categories: dict, title: str, area: str) -> str:
    doc = {
        "type": "FeatureCollection",
        "name": title,
        "metadata": {
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "area": area,
            "count": len(places),
            "attribution": "Locations © OpenStreetMap contributors (ODbL)",
        },
        "features": [
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [round(p["lon"], 6), round(p["lat"], 6)],
                },
                "properties": {
                    "name": p["displayName"],
                    "brand": p["brandName"],
                    "category": p["category"],
                    "categoryLabel": categories.get(p["category"], {}).get("label", p["category"]),
                    "subcategory": p.get("subcategory", ""),
                    "offer": p["offer"],
                    "redemption": p.get("redemption", "in-store"),
                    "redemptionLabel": REDEMPTION_LABELS.get(p.get("redemption", ""), ""),
                    "address": p.get("address", ""),
                    "openingHours": p.get("openingHours", ""),
                    "blcUrl": p.get("blcUrl", ""),
                    "markerColor": categories.get(p["category"], {}).get("color", "#1D4ED8"),
                    "source": p.get("source", "openstreetmap"),
                },
            }
            for p in places
        ],
    }
    return json.dumps(doc, indent=2, ensure_ascii=False)


def write_csv(path: Path, places: list[dict], categories: dict) -> None:
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            ["Name", "Brand", "Category", "Offer", "Redemption", "Address", "Latitude", "Longitude", "BLC_URL"]
        )
        for p in places:
            writer.writerow(
                [
                    p["displayName"],
                    p["brandName"],
                    categories.get(p["category"], {}).get("label", p["category"]),
                    p["offer"],
                    REDEMPTION_LABELS.get(p.get("redemption", ""), p.get("redemption", "")),
                    p.get("address", ""),
                    f"{p['lat']:.6f}",
                    f"{p['lon']:.6f}",
                    p.get("blcUrl", ""),
                ]
            )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Export Blue Light Card UK store discounts to KML (Google My Maps), GeoJSON, and CSV."
    )
    parser.add_argument("--location", required=True, help='UK postcode or city (e.g. "SW1A 1AA", "Manchester")')
    parser.add_argument("--radius-km", type=float, default=3.0, help="Search radius in kilometres (default: 3.0)")
    parser.add_argument(
        "--categories",
        nargs="+",
        choices=["food", "supermarkets", "retail", "leisure", "motoring"],
        help="Optional subset of categories to include (default: all)",
    )
    parser.add_argument("--custom-pins", type=Path, help="Optional JSON file of your own local BLC pins")
    parser.add_argument("--out-dir", type=Path, default=Path("./exports"), help="Output directory (default: ./exports)")
    parser.add_argument(
        "--brands-file",
        type=Path,
        default=Path(__file__).resolve().parent / "data" / "brands.json",
        help="Path to brands.json",
    )
    args = parser.parse_args()

    catalog = json.loads(args.brands_file.read_text(encoding="utf-8"))
    categories = catalog["metadata"]["categories"]
    brands = catalog["brands"]
    if args.categories:
        selected = set(args.categories)
        brands = [b for b in brands if b["category"] in selected]

    print(f"Resolving UK location: {args.location}...")
    lat, lon, label = resolve_uk_location(args.location)
    print(f"-> {label} ({lat:.5f}, {lon:.5f}), radius {args.radius_km} km")

    places = fetch_osm_branches(lat, lon, args.radius_km, brands)

    if args.custom_pins and args.custom_pins.exists():
        raw_pins = json.loads(args.custom_pins.read_text(encoding="utf-8"))
        for idx, pin in enumerate(raw_pins):
            p_lat, p_lon = float(pin["lat"]), float(pin["lon"])
            places.append(
                {
                    "id": f"custom-{idx}",
                    "brandId": "custom",
                    "brandName": pin["name"],
                    "name": pin["name"],
                    "displayName": pin["name"],
                    "category": "custom",
                    "subcategory": "Local Independent",
                    "redemption": "custom",
                    "offer": pin.get("offer", "Local Blue Light Card offer"),
                    "blcUrl": "https://www.bluelightcard.co.uk/en/local-offers",
                    "lat": p_lat,
                    "lon": p_lon,
                    "address": pin.get("address", ""),
                    "openingHours": "",
                    "distanceKm": round(haversine_km(lat, lon, p_lat, p_lon), 3),
                    "source": "custom",
                }
            )

    args.out_dir.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")[:32] or "uk"
    title = f"Blue Light Card — {label} ({args.radius_km:g}km)"

    kml_path = args.out_dir / f"bluelight-{slug}.kml"
    geojson_path = args.out_dir / f"bluelight-{slug}.geojson"
    csv_path = args.out_dir / f"bluelight-{slug}.csv"

    kml_path.write_text(build_kml(places, categories, title), encoding="utf-8")
    geojson_path.write_text(build_geojson(places, categories, title, label), encoding="utf-8")
    write_csv(csv_path, places, categories)

    counts: dict[str, int] = {}
    for p in places:
        counts[p["category"]] = counts.get(p["category"], 0) + 1

    print(f"Found {len(places)} BLC branches across {len(counts)} categories:")
    for cat_key, count in sorted(counts.items(), key=lambda kv: -kv[1]):
        print(f"  - {categories.get(cat_key, {}).get('label', cat_key)}: {count}")
    print(f"Saved:\n  KML:     {kml_path}\n  GeoJSON: {geojson_path}\n  CSV:     {csv_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
