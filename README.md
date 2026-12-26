# Blue Light Map

Shows shops, pubs, days out and other places near you where a Blue Light Card saves money, and how to claim each one.

Live at https://crawat1986.github.io/bluelight-map/

This is not an official Blue Light Card app. Offers change, so the app always says to check before paying.

## Where the deals come from

Blue Light Card's public pages, with no login. Each brand is one of:

| `where` | Meaning |
| --- | --- |
| `till` | Show your card in the shop |
| `card` | Buy a discounted Shopping Card in the Blue Light Card app, then pay with it |
| `book` | Book ahead through Blue Light Card |
| `fuel` | Blue Light Card fuel card |
| `ask` | Not confirmed. Drawn as a hollow pin, with "check the app first" |
| `online` | Online only. Never on the map, but in search and All brands |
| `none` | Blue Light Card says there is no discount |

Small local offers appear only in the Blue Light Card app, so people add those themselves under More.

Shop locations come from OpenStreetMap (ODbL), postcodes from postcodes.io, the map from OpenFreeMap.

## Files

- `data/brands.json`, `data/all-brands.json`: which brands exist and how to find their shops. **Old offer text in these is not used.**
- `data/rulings.json`: what each brand's page says, decided by reading it. This always wins. Edit this to correct a deal.
- `data/deals.json`: the finished list. Made by `scripts/check_deals.py`; don't edit it.
- `data/venues.json`: pubs with their own names (Wingfield Farm), from the chains' own pub lists. Made by `scripts/find_pubs.py`. OpenStreetMap isn't used for these chains.
- `data/needs-a-look.md`: brands whose page has changed, and new brand pages. Made by the same script.
- `web/`: the app. `find.js` does the searching and matching, `app.js` the screens, `kml-exporter.js` the saved files.
- `manifest.webmanifest`, `sw.js`, `icons/`: make it an installable app that opens offline. `version.json` (made by `build.py`) tells installed copies there's something newer; they swap over when left on the map, or at the next opening.
- `index.html`: what GitHub Pages serves. Made by `scripts/build.py`; don't edit it.

## Changing something

```bash
python3 scripts/check_deals.py --offline   # after editing data/ (leave out --offline to read the live pages, about 2 minutes)
python3 scripts/build.py                   # after any change
python3 -m http.server 8080                # then open http://localhost:8080/ and http://localhost:8080/tests/
```

The tests page says "All … checks passed" when it is happy.

A GitHub job runs the live check every Monday. If a page has changed since it was read, the deal turns into "check first" by itself and is listed in `data/needs-a-look.md`.

Blue Light Card's site answers "200 OK" for addresses that don't exist, so take page addresses from its [site map](https://www.bluelightcard.co.uk/en/sitemap.xml).
