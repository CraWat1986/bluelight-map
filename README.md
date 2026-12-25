# Blue Light Map — UK Discount Overlay & Google My Maps Exporter

Interactive UK map and exporter for **Blue Light Card (BLC)** participating physical branches, combining publicly listed UK BLC partner brands with live **OpenStreetMap (Overpass API)** branch coordinates and **Postcodes.io** postcode lookup.

## Features

- **All 5 major UK categories**: Food, Coffee & Dining · Supermarkets & Everyday (including Shopping Cards) · High Street Retail & Home · Leisure, Cinemas & Gyms · Motoring, Fuel & Travel.
- **Google My Maps `.kml` export**: Colour-coded pins grouped into category folders with structured `ExtendedData` (Offer, Redemption Type, Address, BLC Link).
- **GeoJSON & CSV export**: Standards-compliant RFC 7946 `.geojson` and `.csv` spreadsheet export.
- **Custom Local Pins**: Add independent local BLC offers you spot in the BLC app's *Near You* tab (which aren't published on the web) by clicking the map or importing a JSON list.

## Run the Web App Locally

Serve the repo root with any static HTTP server (no build step or dependencies needed):

```bash
cd bluelight-map
python3 -m http.server 8080
```

Then open `http://localhost:8080/web/` in your browser.

## Run the CLI Exporter

Generate `.kml`, `.geojson`, and `.csv` files straight from the terminal:

```bash
python3 export_blc_map.py --location "M1 1AE" --radius-km 4 --out-dir ./exports
python3 export_blc_map.py --location "Bristol" --radius-km 5 --categories food supermarkets
```

## Load the Overlay into the Google Maps Mobile App

1. Open [Google My Maps](https://www.google.com/mymaps) and click **Create a new map**.
2. Click **Import** on the default layer and upload your generated `.kml` file.
3. Name your map (e.g. *Blue Light Card — Local*).
4. In the **Google Maps app** on iOS/Android, tap **You / Saved** → **Maps** → select your Blue Light Card map to toggle the discount pins over your normal map whenever you're out and about.

## Data & Disclaimer

- Brand offers are curated from publicly available UK `bluelightcard.co.uk` brand/category pages (no authenticated scraping).
- Store coordinates and addresses come from OpenStreetMap contributors (ODbL).
- Offers, percentages, and participating stores can change—always check current terms inside the official Blue Light Card app before purchasing.
