(function () {
  "use strict";
  const F = window.Find;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];
  const CATS = {
    food: ["Food and drink", "#c2410c", "orange"], supermarkets: ["Groceries", "#15803d", "grn"], retail: ["Shops", "#1d4ed8", "blu"],
    leisure: ["Days out", "#7c3aed", "purple"], motoring: ["Cars", "#475569", "wht"], custom: ["My places", "#be185d", "pink"],
  };
  const CHIPS = [
    ["all", "All", () => true],
    ["coffee", "Coffee and takeaway", (d) => d.sub === "Coffee & Food on the Go" || d.sub === "Takeaway"],
    ["eat", "Restaurants and pubs", (d) => d.sub === "Casual Dining" || d.sub === "Pubs & Carvery"],
    ["groceries", "Groceries", (d) => d.cat === "supermarkets"],
    ["shops", "Shops", (d) => d.cat === "retail"],
    ["out", "Days out and hotels", (d) => d.cat === "leisure"],
    ["cars", "Cars and fuel", (d) => d.cat === "motoring"],
  ];
  const KINDS = { "fashion-online": "Clothes and sport", tech: "Tech, phones and bills", travel: "Travel", "beauty-health": "Health and beauty", "home-gifts": "Home, gifts and pets", "food-delivery": "Food and drink" };
  // How you get the discount: the short line, then what to do.
  const HOW = {
    till: ["Show your card", "Show your Blue Light Card, or the code from the app, before you pay."],
    card: ["Buy the card in the app", "Buy a Shopping Card in the Blue Light Card app first, then pay with it. The saving is in the price of the card."],
    book: ["Get it in the app first", "Open the offer in the Blue Light Card app before you book or buy. You won’t get it by turning up."],
    fuel: ["Needs a fuel card", "Order the free fuel card in the Blue Light Card app, then pay with it."],
    ask: ["Check the app first", "Look this one up in the Blue Light Card app before you go."],
    online: ["Online only", "Get the code or link in the Blue Light Card app and use it on their website. It doesn’t work in shops."],
    none: ["No discount", ""],
    mine: ["You added this", "Show your Blue Light Card before you pay."],
  };
  const CITIES = { hull: [53.7446, -0.3326, "Hull"], newcastle: [54.9783, -1.6178, "Newcastle"], london: [51.5074, -0.1278, "London"] };
  const K = { pins: "blc_map_custom_pins_v1", chains: "blc_map_extra_brands_v1", at: "blc_map_last_location_v1", saved: "blc_map_fav_brands_v1", shops: "blc_map_shops_v2" };
  const MIN_ZOOM = 12, WEEK = 7 * 864e5;

  const store = {
    get(k, other) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? other : v; } catch { return other; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  let deals = [], checked = "", finders = [], byId = new Map(), venues = [], listed = [];
  let map = null, mapReady = false, popup = null, meDot = null;
  let at = { lat: 54, lon: -2.3 }, started = false, moved = false, gps = null, watching = false;
  let places = new Map(), boxes = [], loading = false, failed = false, asking = null, turn = 0;
  let chip = "all", only = null; // only: { ids: Set, label, item }
  let mine = [], saved = new Set(), open = null, tab = "map", picking = false, picked = null;
  const brandPage = { q: "", where: "all", kind: "" };

  /* ---------- Small helpers ---------- */
  function km(a, b) {
    const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  }
  function miles(k) { const m = k / 1.609344; return m < 0.1 ? "Here" : m < 10 ? m.toFixed(1) + " mi" : Math.round(m) + " mi"; }
  const from = () => (gps && km(gps, at) < 40 ? gps : at);
  // How far to say a place is: from you, or from the town you searched for. Never from the middle of the map.
  let base = null;
  const away = (p) => (gps || base ? miles(km(gps || base, p)) : "");
  const colour = (d) => (CATS[d.cat] || CATS.retail)[1];
  const kindOf = (d) => (d.mine ? "mine" : d.where);
  const weak = (d) => (d.where === "ask" ? "weak" : d.where === "none" ? "none" : "");
  const inPerson = (d) => Boolean(d.osm) || d.mine;
  const day = (iso) => new Date(iso + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const short = (d) => (d.where === "ask" ? "Check first" : d.offer.split(/, | when | with a |; /)[0]);

  /* ---------- What's on the map ---------- */
  function setDeals(data) {
    checked = data.checked;
    deals = data.deals.slice();
    for (const b of store.get(K.chains, [])) {
      if (b && b.name && b.osmRegex) deals.push({ id: b.id, name: b.name, cat: "retail", sub: "", kind: "", where: "till", mine: true, offer: b.offer || "Discount", app: b.appUrl, osm: b.osmRegex });
    }
    byId = new Map(deals.map((d) => [d.id, d]));
    // Chains with their own official pub list don't need looking for on OpenStreetMap, which can be out of date.
    const has = new Set(venues.map((v) => v.b));
    finders = deals.filter((d) => d.osm && !has.has(d.id)).map((d) => ({ deal: d, osm: new RegExp(d.osm, "i"), web: d.web ? new RegExp(d.web, "i") : null }));
  }

  function mineAsPlaces() {
    return mine.map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, name: p.name, addr: p.address || "",
      deal: { id: p.id, name: p.name, cat: "custom", sub: "", where: "till", mine: true, offer: p.offer, app: "https://www.bluelightcard.co.uk/en/local-offers" } }));
  }
  const allPlaces = () => [...places.values(), ...listed, ...mineAsPlaces()];

  function wanted(p) {
    if (only) return only.ids.has(p.deal.id) || (p.deal.cat === "custom" && F.norm(p.name).includes(F.norm(only.label)));
    return p.deal.cat === "custom" || CHIPS.find((c) => c[0] === chip)[2](p.deal);
  }

  // The part of the map you can see, not what's hidden behind the list.
  function view() {
    if (!mapReady) { const h = 0.028, w = 0.045; return { s: at.lat - h, n: at.lat + h, w: at.lon - w, e: at.lon + w }; }
    const c = map.getContainer(), wide = innerWidth >= 820;
    const bottom = wide ? c.clientHeight : c.clientHeight - 252;
    const a = map.unproject([0, wide ? 0 : 60]), b = map.unproject([c.clientWidth, bottom]);
    return { s: b.lat, n: a.lat, w: a.lng, e: b.lng };
  }
  const within = (p, v) => p.lat >= v.s && p.lat <= v.n && p.lon >= v.w && p.lon <= v.e;
  const closeEnough = () => !mapReady || map.getZoom() >= MIN_ZOOM;

  function toPlace(el) {
    const t = el.tags || {}, lat = el.lat != null ? el.lat : (el.center || {}).lat, lon = el.lon != null ? el.lon : (el.center || {}).lon;
    if (lat == null) return null;
    const deal = F.brandOf(t, finders);
    if (!deal) return null;
    const own = t.name || deal.name, a = F.norm(own).replace(/ /g, ""), b = F.norm(deal.name).replace(/ /g, "");
    return {
      id: el.type[0] + el.id, lat, lon, deal,
      name: a.includes(b) || b.includes(a) ? own : `${own} (${deal.name.replace(/ Pubs$/, "")})`,
      addr: [[t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), t["addr:city"] || t["addr:town"], t["addr:postcode"]].filter(Boolean).join(", "),
      hours: F.hours(t.opening_hours), phone: t.phone || t["contact:phone"] || "",
    };
  }
  function addPlaces(els) {
    for (const el of els) {
      const p = toPlace(el);
      if (!p || places.has(p.id)) continue;
      // The same shop is sometimes drawn twice, as a point and as a building.
      const twin = [...places.values()].find((o) => o.deal === p.deal && km(o, p) < 0.065);
      if (twin) { if (!twin.addr) twin.addr = p.addr; if (!twin.hours) twin.hours = p.hours; continue; }
      places.set(p.id, p);
    }
  }

  // Ask one map server; if it's slow or busy, ask the next as well and take whichever answers first.
  function askServers(query, signal) {
    return new Promise((done, fail) => {
      let n = 0, left = SERVERS.length, over = false, timer;
      const stop = new AbortController();
      const finish = (fn, v) => { if (!over) { over = true; clearTimeout(timer); stop.abort(); fn(v); } };
      signal.addEventListener("abort", () => finish(fail, new DOMException("", "AbortError")));
      const next = () => {
        clearTimeout(timer);
        if (over || n >= SERVERS.length) return;
        fetch(SERVERS[n++], { method: "POST", body: new URLSearchParams({ data: query }), signal: stop.signal })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
          .then((j) => (j.remark && !j.elements.length ? Promise.reject(new Error("busy")) : finish(done, j.elements)))
          .catch(() => { if (!--left) finish(fail, new Error("busy")); else next(); });
        timer = setTimeout(next, 5000);
      };
      next();
    });
  }
  const box = (v) => [v.s, v.w, v.n, v.e].map((x) => x.toFixed(4)).join(",");

  async function load(force) {
    if (!started || !closeEnough()) return draw();
    const v = view();
    if (!force && boxes.some((b) => v.s >= b.s && v.n <= b.n && v.w >= b.w && v.e <= b.e)) return draw();
    const h = (v.n - v.s) * 0.3, w = (v.e - v.w) * 0.3, want = { s: v.s - h, n: v.n + h, w: v.w - w, e: v.e + w };
    if (asking) asking.abort();
    const ctl = (asking = new AbortController()), me = ++turn;
    loading = true; failed = false; draw();
    const names = finders.map((f) => f.deal.osm).join("|");
    const pubs = finders.filter((f) => f.deal.sub === "Pubs & Carvery").map((f) => f.deal.osm).join("|");
    const sites = finders.filter((f) => f.web).map((f) => f.deal.web).join("|");
    try {
      const els = await askServers(
        `[out:json][timeout:25][bbox:${box(want)}];(nwr["name"~"${names}",i];nwr["brand"~"${names}",i];nwr["amenity"]["operator"~"${pubs}",i];nwr["amenity"]["website"~"${sites}",i];);out center tags;`, ctl.signal);
      if (places.size > 3000) { places.clear(); boxes = []; }
      addPlaces(els);
      boxes.push(want);
      const near = [...places.values()].filter((p) => within(p, want)).slice(0, 700);
      store.set(K.shops, { on: Date.now(), checked, box: want, list: near.map((p) => ({ ...p, deal: p.deal.id })) });
    } catch (e) {
      if (e.name === "AbortError") return;
      failed = true;
    }
    if (me === turn) { loading = false; draw(); }
  }

  /* ---------- Drawing ---------- */
  function rowFor(p, extra) {
    const d = p.deal, line = HOW[kindOf(d)][0];
    return `<button type="button" class="row ${weak(d)}" data-place="${esc(p.id)}" style="--c:${colour(d)}"><span class="dot"></span><span class="mid"><b>${esc(p.name)}</b>
      <span class="offer">${esc(d.offer)}</span><span class="how">${esc(line)}${extra ? ` · ${extra} more` : ""}</span></span><span class="end">${away(p)}</span></button>`;
  }
  function brandRow(d) {
    const end = d.where === "ask" ? "Check first" : d.where === "online" || d.where === "none" ? "" : "In shops";
    const how = d.where === "ask" || d.where === "none" ? "" : `<span class="how">${esc(HOW[kindOf(d)][0])}</span>`;
    return `<button type="button" class="row ${weak(d)}" data-brand="${esc(d.id)}"><span class="mid"><b>${esc(d.name)}</b><span class="offer">${esc(d.offer)}</span>${how}</span><span class="end">${end}</span></button>`;
  }

  function draw() {
    const v = view(), far = !closeEnough(), here = far ? [] : allPlaces().filter((p) => wanted(p) && within(p, v));
    const o = from();
    here.sort((a, b) => km(o, a) - km(o, b));
    $("chips").innerHTML = CHIPS.map(([id, label]) => `<button type="button" class="chip ${!only && chip === id ? "on" : ""}" aria-pressed="${!only && chip === id}" data-chip="${id}">${label}</button>`).join("");

    const n = here.length, what = only ? ` for ${only.label}` : "";
    const title = !started ? "Where are you?" : far ? "Zoom in to see deals" : loading && !n ? "Looking for deals" : failed && !n ? "Couldn’t load the shops" : n ? `${n} ${n === 1 ? "place" : "places"} here${what}` : `Nothing here${what}`;
    if ($("sheet-title").textContent !== title) $("sheet-title").textContent = title;

    let html = "";
    if (only) html += here.map((p) => rowFor(p)).join("");
    else {
      const groups = new Map();
      for (const p of here) { const k = p.own || p.deal.cat === "custom" ? p.id : p.deal.id; if (groups.has(k)) groups.get(k).more++; else groups.set(k, { p, more: 0 }); }
      html += [...groups.values()].map((g) => rowFor(g.p, g.more)).join("");
    }
    if (!started) html = `<div class="say"><p>Search for a town or postcode above, or let the map use your location.</p><div class="btns"><button type="button" class="btn main" data-do="locate">Use my location</button></div></div>`;
    else if (far) html = `<div class="say"><div class="btns"><button type="button" class="btn main" data-do="closer">Zoom in</button></div></div>`;
    else if (failed && !n) html = `<div class="say"><p>The free map service is busy. It usually clears in a minute.</p><div class="btns"><button type="button" class="btn main" data-do="retry">Try again</button></div></div>`;
    else if (!n && !loading) {
      html = `<div class="say"><p>${only ? "Move the map, or look further away." : "Move the map or zoom out to look further."}</p><div class="btns">${only && only.ids.size ? `<button type="button" class="btn main" data-do="further">Find the nearest</button>` : ""}</div></div>`;
    }
    if (only && only.item) {
      const net = [...only.ids].map((i) => byId.get(i)).filter((d) => d && d.where === "online");
      if (net.length) html += `<button type="button" class="row" data-do="net"><span class="mid"><b>${net.length} online ${net.length === 1 ? "shop" : "shops"} for ${esc(only.label)}</b><span class="how">${esc(net.slice(0, 3).map((d) => d.name).join(", "))}</span></span></button>`;
    }
    if (n && failed) html += `<div class="say"><p>Some shops may be missing. The map service is busy.</p><button type="button" class="btn" data-do="retry">Try again</button></div>`;
    const list = $("list"), top = list.scrollTop;
    if (list.dataset.html !== html) { list.innerHTML = html; list.dataset.html = html; list.scrollTop = top; }

    if (!mapReady) return;
    const shown = allPlaces().filter(wanted);
    map.getSource("deals").setData({ type: "FeatureCollection", features: shown.map((p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      properties: { id: p.id, name: p.name, offer: short(p.deal), color: colour(p.deal), weak: p.deal.where === "ask" ? 1 : 0 } })) });
    const s = open && open.place;
    map.getSource("chosen").setData({ type: "FeatureCollection", features: s ? [{ type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] }, properties: {} }] : [] });
  }

  /* ---------- One deal ---------- */
  function showDeal(deal, place) {
    if (!open) history.pushState({ card: 1 }, "");
    open = { deal, place: place || null };
    const d = deal, k = kindOf(d), id = d.id, how = HOW[k][1];
    const app = d.app || `https://www.bluelightcard.co.uk/search?q=${encodeURIComponent(d.name)}`;
    const where = place ? [away(place).replace(/mi$/, "mi away"), place.addr].filter(Boolean).join(" · ") : d.where === "online" || d.where === "none" ? "" : "Has shops you can visit";
    const src = d.mine || (d.where === "ask" && !d.page) ? "" : `From ${d.page ? `<a href="${esc(d.page)}" target="_blank" rel="noopener">Blue Light Card’s public pages</a>` : "Blue Light Card’s public pages"}, ${day(checked)}. Offers change, so check the app.`;
    $("card").className = weak(d);
    $("card").innerHTML = `
      <div class="card-top"><h2>${esc(place ? place.name : d.name)}</h2>
        ${d.cat === "custom" ? "" : `<button type="button" class="star ${saved.has(id) ? "on" : ""}" data-do="save" aria-pressed="${saved.has(id)}" aria-label="Save ${esc(d.name)}"><svg class="ico" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/></svg></button>`}
        <button type="button" class="x" data-do="close" aria-label="Close">&times;</button></div>
      ${where ? `<p class="where">${esc(where)}</p>` : ""}${place && place.hours ? `<p class="where">${esc(place.hours)}</p>` : ""}
      <p class="big">${esc(d.offer)}</p>${how ? `<p class="how-to">${esc(how)}</p>` : ""}${d.note ? `<p class="note">${esc(d.note)}</p>` : ""}
      <div class="btns">
        ${d.where === "none" ? "" : `<a class="btn main" href="${esc(app)}" target="_blank" rel="noopener">Open in Blue Light Card</a>`}
        ${place ? `<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${place.lat.toFixed(6)},${place.lon.toFixed(6)}" target="_blank" rel="noopener">Directions</a>` : inPerson(d) ? `<button type="button" class="btn" data-do="nearest">Find the nearest</button>` : ""}
        ${k === "till" || k === "mine" ? `<a class="btn" href="https://www.bluelightcard.co.uk/your-card" target="_blank" rel="noopener">Show my card</a>` : ""}
        ${place && place.phone ? `<a class="btn" href="tel:${esc(place.phone.split(/[;,]/)[0].replace(/[^\d+]/g, ""))}">Call</a>` : ""}
      </div>${src ? `<p class="src">${src}</p>` : ""}`;
    $("card").hidden = false; $("card").scrollTop = 0;
    if (place && mapReady) map.easeTo({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 15), duration: 450 });
    draw();
  }
  function hideDeal() { if (!open) return; open = null; $("card").hidden = true; draw(); }
  const closeDeal = () => { if (open) { if (history.state && history.state.card) history.back(); else hideDeal(); } };

  /* ---------- Searching ---------- */
  function limit(list, label, item) {
    only = { ids: new Set(list.map((d) => d.id)), label, item: Boolean(item) };
    $("q").value = label; $("q-clear").hidden = false; closeSugg();
    show("map");
  }
  function clearSearch() { only = null; $("q").value = ""; $("q-clear").hidden = true; closeSugg(); draw(); }

  // Nothing on screen: look 25 miles out for just these brands (days out: 200 miles), then show the closest.
  async function nearest() {
    if (!only) return;
    const here = () => allPlaces().filter((p) => only && only.ids.has(p.deal.id)).sort((a, b) => km(from(), a) - km(from(), b));
    const go = (list) => {
      if (!list.length) return false;
      const o = from(), p = list[0];
      if (!mapReady) { at = { lat: p.lat, lon: p.lon }; draw(); return true; }
      const both = new maplibregl.LngLatBounds([o.lon, o.lat], [o.lon, o.lat]).extend([p.lon, p.lat]), fit = { padding: 45, maxZoom: 15 };
      moved = true;
      if ((map.cameraForBounds(both, fit) || { zoom: 0 }).zoom >= MIN_ZOOM + 0.1) map.fitBounds(both, { ...fit, duration: 600 });
      else { map.jumpTo({ center: [p.lon, p.lat], zoom: 14 }); showDeal(p.deal, p); } // Too far off to show with where you are.
      return true;
    };
    const v = view();
    if (here().some((p) => within(p, v))) return draw();
    const f = finders.filter((x) => only.ids.has(x.deal.id));
    if (!f.length) { go(here()); return draw(); }
    if (asking) asking.abort();
    const ctl = (asking = new AbortController()), me = ++turn, o = from(), rx = f.map((x) => x.deal.osm).join("|"),
      trip = f.every((x) => /^Days Out/.test(x.deal.sub)), near = `${trip ? '[~"^(tourism|leisure)$"~"."]' : ""}(around:${trip ? 320000 : 40000},${o.lat.toFixed(4)},${o.lon.toFixed(4)})`;
    loading = true; failed = false; draw();
    try { addPlaces(await askServers(`[out:json][timeout:25];(nwr${near}["brand"~"${rx}",i];nwr${near}["name"~"${rx}",i];);out center tags;`, ctl.signal)); }
    catch (e) { if (e.name === "AbortError") return; failed = true; }
    if (me !== turn) return;
    loading = false; started = true;
    const found = go(here()); draw();
    if (!found && !failed) { $("sheet-title").textContent = `No ${only.label} within ${trip ? 200 : 25} miles`; }
  }

  function goTo(lat, lon, label, zoom) {
    only = null; started = true; moved = true; closeSugg(); show("map");
    $("q").value = label || ""; $("q-clear").hidden = !label;
    at = { lat, lon }; base = at; store.set(K.at, at);
    if (!mapReady) moved = false;
    if (mapReady) map.jumpTo({ center: [lon, lat], zoom: zoom || 14 });
    load();
  }

  async function townsLike(q) {
    const r = await fetch(`https://api.postcodes.io/places?limit=100&q=${encodeURIComponent(q)}`);
    if (!r.ok) return [];
    const size = { City: 0, Town: 1, Village: 2, "Suburban Area": 2 }, n = F.norm(q), o = from();
    const list = ((await r.json()).result || []).map((x) => ({ name: x.name_1, area: x.county_unitary || x.district_borough || x.region || "", lat: x.latitude, lon: x.longitude, size: x.local_type in size ? size[x.local_type] : 3, same: F.norm(x.name_1) === n }));
    const local = (x) => x.size < 2 && F.norm(x.name).startsWith(n) && km(o, x) < 30;
    // Tiny hamlets only count when they are nearby or typed in full.
    return list.filter((x) => (F.norm(x.name).startsWith(n) || F.norm(x.name).split(" ").includes(n)) && (x.size < 3 || x.same || km(o, x) < 30))
      .sort((a, b) => local(b) - local(a) || b.same - a.same || Math.min(a.size, 2) - Math.min(b.size, 2) || km(o, a) - km(o, b));
  }
  async function goPostcode(p) {
    const r = await fetch(`https://api.postcodes.io/${p.kind}/${p.code}`);
    const x = r.ok ? (await r.json()).result : null;
    if (!x) return false;
    goTo(x.latitude, x.longitude, x.postcode || x.outcode, p.kind === "outcodes" ? 13 : 14.5);
    return true;
  }
  function pickBrand(d) {
    if (d.osm) { limit([d], d.name); nearest(); } else { only = null; $("q").value = d.name; $("q-clear").hidden = false; closeSugg(); showDeal(d); }
  }
  function pickItem(it) {
    const list = F.dealsForItem(it, deals);
    limit(list, it.label, true);
    nearest();
  }

  async function search(raw) {
    const q = raw.trim();
    if (!q) return clearSearch();
    $("q").blur(); $("q-clear").hidden = false;
    const say = (t) => { $("sugg").innerHTML = `<div class="say">${t}</div>`; $("sugg").hidden = false; };
    try {
      const pc = F.postcode(q);
      if (pc && !F.exactBrand(q, deals)) return (await goPostcode(pc)) || say(`There’s no postcode ${esc(q.toUpperCase())}.`);
      const brand = F.exactBrand(q, deals);
      if (brand) return pickBrand(brand);
      const item = F.itemFor(q);
      if (item && item.whole) return pickItem(item);
      // A single pub or shop typed by its own name, such as Wingfield Farm.
      const known = pubsLike(q, true)[0] || allPlaces().filter((p) => F.norm(p.name) === F.norm(q)).sort((a, b) => km(from(), a) - km(from(), b))[0];
      if (known) { only = null; closeSugg(); return showDeal(known.deal, known); }
      const chain = finders.find((x) => x.osm.test(q));
      if (chain) return pickBrand(chain.deal);
      const city = CITIES[F.norm(q)];
      if (city) return goTo(city[0], city[1], city[2]);
      const towns = await townsLike(q), like = F.brandsLike(q, deals), t = towns[0];
      // A far-off village doesn't beat a shop: Costa is in Orkney, Nuffield in Oxfordshire.
      const shop = like.some((d) => F.norm(d.name).split(" ")[0] === F.norm(q));
      if (t && (km(from(), t) < 30 || (t.same && (t.size < 2 || !shop)))) return goTo(t.lat, t.lon, t.name);
      if (like.length === 1) return pickBrand(like[0]);
      if (like.length) return limit(like.filter((d) => d.where !== "none"), q), nearest();
      if (item) return pickItem(item);
      if (towns[0]) return goTo(towns[0].lat, towns[0].lon, towns[0].name);
      say(`<p><b>Nothing found for “${esc(q)}”.</b></p><p>If it’s a shop, it isn’t on Blue Light Card’s public list.</p><a class="btn" href="https://www.bluelightcard.co.uk/search?q=${encodeURIComponent(q)}" target="_blank" rel="noopener">Search the Blue Light Card app</a>`);
    } catch { say("Couldn’t search just now. Check your connection and try again."); }
  }

  // Pubs by their own name, nearest first. "Darleys" finds "The Darleys, Hessle". A one-word name only counts nearby.
  function pubsLike(q, whole) {
    const n = F.norm(q).replace(/^the /, ""), o = from(), many = n.includes(" ");
    if (n.length < 3) return [];
    return listed.filter((p) => (whole ? p.own === n || p.own.startsWith(n + " ") : p.own.startsWith(n))).map((p) => ({ p, k: km(o, p) })).filter((x) => x.k < (whole && many ? 700 : 50)).sort((a, b) => a.k - b.k).map((x) => x.p);
  }

  let typed = 0, wait;
  function suggest() {
    const q = $("q").value.trim(), box = $("sugg"), me = ++typed;
    clearTimeout(wait);
    if (!q) {
      box.innerHTML = `<h3>Try one of these</h3><div class="pills">${["Coffee", "Pub food", "Pizza", "Groceries", "Cinema", "Tyres", "Running shoes", "Perfume"].map((x) => `<button type="button" class="chip" data-say="${x}">${x}</button>`).join("")}</div>`;
      box.hidden = false; return;
    }
    const brands = F.brandsLike(q, deals).slice(0, 5), items = F.itemsLike(q).slice(0, 2), pubs = pubsLike(q).slice(0, 3);
    const html = (towns) =>
      (brands.length ? `<h3>Brands</h3>${brands.map(brandRow).join("")}` : "") +
      (pubs.length ? `<h3>Pubs</h3>${pubs.map((p) => `<button type="button" class="row" data-place="${p.id}"><span class="mid"><b>${esc(p.name)}</b><span class="offer">${esc(p.deal.offer)}</span><span class="how">${esc(p.addr)}</span></span><span class="end">${away(p)}</span></button>`).join("")}` : "") +
      (items.length ? `<h3>Things to buy</h3>${items.map((i) => `<button type="button" class="row" data-item="${esc(i.label)}"><span class="mid"><b>${esc(i.label)}</b></span></button>`).join("")}` : "") +
      (towns.length ? `<h3>Places</h3>${towns.map((t) => `<button type="button" class="row" data-lat="${t.lat}" data-lon="${t.lon}" data-name="${esc(t.name)}"><span class="mid"><b>${esc(t.name)}</b><span class="how">${esc(t.area)}</span></span></button>`).join("")}` : "");
    const put = (towns) => { const h = html(towns); box.innerHTML = h || `<div class="say">Press search to look for “${esc(q)}”.</div>`; box.hidden = false; };
    put([]);
    if (q.length > 2 && !/\d/.test(q)) wait = setTimeout(async () => { try { const t = await townsLike(q); if (me === typed && t.length && document.activeElement === $("q")) put(t.slice(0, 4)); } catch {} }, 300);
  }
  const closeSugg = () => { typed++; clearTimeout(wait); $("sugg").hidden = true; };

  /* ---------- Pages ---------- */
  function brandList() {
    const s = brandPage, item = s.q ? F.itemFor(s.q) : null;
    let list = s.q ? (item && item.whole ? F.dealsForItem(item, deals) : F.brandsLike(s.q, deals)) : deals;
    if (!s.q) list = list.filter((d) => d.where !== "none");
    if (s.where === "shops") list = list.filter(inPerson);
    if (s.where === "online") list = list.filter((d) => d.where === "online");
    if (s.kind) list = list.filter((d) => d.kind === s.kind);
    const n = list.length;
    return `<p class="say">${n ? `${n} ${n === 1 ? "brand" : "brands"}` : "No brand like that on Blue Light Card’s public list."}</p>${list.map(brandRow).join("")}`;
  }
  const PAGES = {
    brands: () => `<h1>All brands</h1><div class="tools">
      <input id="b-q" class="field" type="search" placeholder="Brand or item" aria-label="Search all brands" value="${esc(brandPage.q)}" />
      <div class="seg">${[["all", "All"], ["shops", "In shops"], ["online", "Online"]].map(([k, l]) => `<button type="button" class="chip ${brandPage.where === k ? "on" : ""}" data-where="${k}">${l}</button>`).join("")}</div>
      <select id="b-kind" class="field" aria-label="Type of brand"><option value="">Every type</option>${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${brandPage.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      <div id="b-list">${brandList()}</div>`,
    saved: () => {
      const list = deals.filter((d) => saved.has(d.id));
      return `<h1>Saved</h1>${list.length ? list.map(brandRow).join("") : `<p class="say">Tap the star on any deal to keep it here.</p>`}
        ${mine.length ? `<div class="block"><h2>Places you added</h2>${mine.map((p) => `<div class="own"><span><b>${esc(p.name)}</b><br>${esc(p.offer)}</span><button type="button" data-remove="${esc(p.id)}">Remove</button></div>`).join("")}</div>` : ""}`;
    },
    more: () => {
      const n = shownNow().length;
      return `<h1>More</h1>
      ${appBlock()}
      <div class="block"><a class="btn main" href="https://www.bluelightcard.co.uk/your-card" target="_blank" rel="noopener">Show my card</a></div>
      <div class="block"><h2>Local cafes and shops</h2><p>Small local offers are only in the Blue Light Card app. When you find a good one, add it here so it’s on your map.</p>
        <form id="add"><input class="field" name="name" placeholder="Name of the place" aria-label="Name of the place" required /><input class="field" name="offer" placeholder="Discount, such as 15% off" aria-label="Discount" required />
        <input class="field" name="pc" placeholder="Postcode" aria-label="Postcode" ${picked ? `value="Tapped on the map" readonly` : ""} /><button type="submit" class="btn main">Add to my map</button><button type="button" class="btn" data-do="pick">Choose on the map instead</button><p id="add-say" role="status"></p></form>
        <details><summary>Add several at once</summary><form id="bulk"><p>One on each line: name | postcode | discount</p><textarea class="field" name="lines" rows="4" aria-label="Places, one on each line"></textarea><button type="submit" class="btn">Add them</button><p id="bulk-say" role="status"></p></form></details></div>
      <div class="block"><h2>Add a missing chain</h2><p>Every branch near you will show on the map.</p><form id="chain"><input class="field" name="name" placeholder="Name of the chain" aria-label="Name of the chain" required /><input class="field" name="offer" placeholder="Discount" aria-label="Discount" required /><button type="submit" class="btn">Add chain</button></form></div>
      <div class="block"><h2>Copy to Google Maps</h2><p>${n ? `Saves the ${n} ${n === 1 ? "place" : "places"} now on the map as a file. Open <a href="https://www.google.com/mymaps" target="_blank" rel="noopener">Google My Maps</a> and import it.` : "Go to a place with deals on the map first."}</p>
        <div class="btns"><button type="button" class="btn" data-save="kml" ${n ? "" : "disabled"}>Google Maps file</button><button type="button" class="btn" data-save="csv" ${n ? "" : "disabled"}>Spreadsheet</button><button type="button" class="btn" data-save="geojson" ${n ? "" : "disabled"}>GeoJSON</button></div></div>
      <div class="block"><h2>About the deals</h2><p>Read from Blue Light Card’s public pages on ${day(checked)}. A hollow pin means the deal isn’t confirmed, so check the app before you go.</p>
        <p>Shop locations come from OpenStreetMap, so a new or closed shop may be wrong.</p><p>This map isn’t made by or connected with Blue Light Card.</p></div>`;
    },
  };
  /* ---------- Installing and updating ---------- */
  let askInstall = null, newer = false;
  const installed = () => matchMedia("(display-mode: standalone)").matches;
  function appBlock() {
    if (newer) return `<div class="block"><h2>New version ready</h2><p>It goes on by itself when you leave the app. Or do it now.</p><button type="button" class="btn main" data-do="update">Update now</button></div>`;
    if (installed()) return "";
    if (askInstall) return `<div class="block"><h2>Put it on your phone</h2><p>Opens like any other app and keeps itself up to date.</p><button type="button" class="btn main" data-do="install">Install the app</button></div>`;
    return `<div class="block"><h2>Put it on your phone</h2><p>Open your browser’s menu, then choose “Install app” or “Add to Home screen”. It keeps itself up to date.</p></div>`;
  }
  const refreshMore = () => { const e = document.activeElement; if (tab === "more" && !/^(INPUT|TEXTAREA)$/.test(e ? e.tagName : "") && ![...$("page").querySelectorAll("input:not([readonly]),textarea")].some((x) => x.value)) $("page").innerHTML = PAGES.more(); };
  async function lookForNew() {
    if (newer || !window.VERSION) return;
    try {
      const r = await fetch("./version.json", { cache: "no-store" });
      if (r.ok && (await r.json()).version !== window.VERSION) { newer = true; if (document.hidden) quietly(); else refreshMore(); }
    } catch { /* No signal: try again next time. */ }
  }
  // Only swap versions while nobody is looking, and never in the middle of something.
  function quietly() { if (newer && !open && !picking && tab === "map" && !only && !$("q").value) location.reload(); }
  function keepUpToDate() {
    if (!window.VERSION) return;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); askInstall = e; refreshMore(); });
    addEventListener("appinstalled", () => { askInstall = null; refreshMore(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) quietly(); else lookForNew(); });
    setInterval(lookForNew, 36e5); lookForNew();
  }

  function shownNow() { if (!closeEnough() || !started) return []; const v = view(); return allPlaces().filter((p) => wanted(p) && within(p, v)); }

  function show(name) {
    tab = name;
    if (open) { open = null; $("card").hidden = true; if (history.state && history.state.card) history.replaceState(null, ""); }
    document.querySelectorAll("#tabs button").forEach((b) => { const on = b.dataset.tab === name; b.classList.toggle("on", on); b.setAttribute("aria-current", on ? "page" : "false"); });
    $("page").hidden = name === "map";
    if (name !== "map") { $("page").innerHTML = PAGES[name](); $("page").scrollTop = 0; }
    draw();
  }
  function setFull(on) { $("sheet").classList.toggle("full", on); $("sheet-head").setAttribute("aria-expanded", on); }

  function addMine(name, offer, lat, lon, address) {
    mine.unshift({ id: `custom-${Date.now()}-${mine.length}`, name, offer, lat, lon, address });
    store.set(K.pins, mine);
  }
  async function findPostcode(pc) {
    const p = F.postcode(pc || "");
    if (!p) return null;
    const r = await fetch(`https://api.postcodes.io/${p.kind}/${p.code}`), x = r.ok ? (await r.json()).result : null;
    return x && { lat: x.latitude, lon: x.longitude, label: x.postcode || x.outcode };
  }
  function pick(on) { picking = on; $("pick").hidden = !on; document.body.classList.toggle("picking", on); if (on) show("map"); }

  function save(kind) {
    const X = window.BlcExporter, cats = Object.fromEntries(Object.entries(CATS).map(([k, [label, color, pin]]) => [k, { label, shortLabel: label, color, kmlIcon: `https://maps.google.com/mapfiles/kml/paddle/${pin}-circle.png` }]));
    const list = shownNow().map((p) => ({ name: p.name, displayName: p.name, brandName: p.deal.name, category: p.deal.cat, subcategory: p.deal.sub, offer: p.deal.offer, details: p.deal.note || "", redemption: HOW[kindOf(p.deal)][0], howToUse: HOW[kindOf(p.deal)][1],
      address: p.addr, openingHours: p.hours || "", lat: p.lat, lon: p.lon, blcUrl: p.deal.app, appUrl: p.deal.app, publicUrl: p.deal.page || "", distanceKm: km(from(), p) }));
    const title = "Blue Light Card deals";
    if (kind === "kml") X.triggerDownload(X.buildKml(list, cats, { title }), "blue-light-deals.kml", "application/vnd.google-earth.kml+xml;charset=utf-8");
    else if (kind === "csv") X.triggerDownload(X.buildCsv(list, cats), "blue-light-deals.csv", "text/csv;charset=utf-8");
    else X.triggerDownload(X.buildGeoJson(list, cats, { title }), "blue-light-deals.geojson", "application/geo+json;charset=utf-8");
  }

  /* ---------- Where you are ---------- */
  function setGps(pos) {
    gps = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    if (mapReady) {
      if (!meDot) { const e = document.createElement("div"); e.className = "me"; meDot = new maplibregl.Marker({ element: e }).setLngLat([gps.lon, gps.lat]).addTo(map); }
      meDot.setLngLat([gps.lon, gps.lat]);
    }
  }
  function locate(asked) {
    if (!navigator.geolocation) return noGps(asked);
    if (asked && !started) $("sheet-title").textContent = "Finding where you are";
    navigator.geolocation.getCurrentPosition((pos) => {
      setGps(pos);
      if (!watching) { watching = true; navigator.geolocation.watchPosition(setGps, () => {}, { enableHighAccuracy: true, maximumAge: 15000 }); }
      if (!asked && moved) return draw();
      started = true; at = { ...gps }; store.set(K.at, at);
      if (mapReady) map.jumpTo({ center: [gps.lon, gps.lat], zoom: Math.max(map.getZoom(), 14) });
      load();
    }, () => noGps(asked), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  function noGps(asked) {
    draw();
    if (asked) { $("sugg").innerHTML = `<div class="say">Your phone didn’t share your location. Allow it in the browser’s site settings, or search for a town or postcode.</div>`; $("sugg").hidden = false; }
  }

  function startMap() {
    try {
      map = new maplibregl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/bright", center: [at.lon, at.lat], zoom: started ? 14 : 5.5, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    } catch { map = null; }
    if (!map) { document.body.classList.add("nomap"); if (started) load(); return; }
    map.touchZoomRotate.disableRotation();
    if (innerWidth < 820) map.setPadding({ top: 100, bottom: 252, left: 0, right: 0 });
    map.on("dragstart", () => (moved = true));
    map.on("zoomstart", (e) => { if (e.originalEvent) moved = true; });
    map.on("load", () => {
      const none = { type: "FeatureCollection", features: [] }, single = ["!", ["has", "point_count"]];
      map.addSource("deals", { type: "geojson", data: none, cluster: true, clusterMaxZoom: 13, clusterRadius: 40 });
      map.addSource("chosen", { type: "geojson", data: none });
      map.addLayer({ id: "ring", type: "circle", source: "chosen", paint: { "circle-radius": 19, "circle-color": "#1d4ed8", "circle-opacity": 0.22, "circle-stroke-width": 2.5, "circle-stroke-color": "#0b2545" } });
      map.addLayer({ id: "groups", type: "circle", source: "deals", filter: ["has", "point_count"], paint: { "circle-color": "#0b2545", "circle-radius": ["step", ["get", "point_count"], 18, 15, 22, 50, 27], "circle-stroke-width": 2.5, "circle-stroke-color": "#fff" } });
      map.addLayer({ id: "group-n", type: "symbol", source: "deals", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13 }, paint: { "text-color": "#fff" } });
      map.addLayer({ id: "pins", type: "circle", source: "deals", filter: single, paint: { "circle-color": ["case", ["==", ["get", "weak"], 1], "#ffffff", ["get", "color"]], "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 8, 16, 11],
        "circle-stroke-width": 3, "circle-stroke-color": ["case", ["==", ["get", "weak"], 1], ["get", "color"], "#ffffff"] } });
      map.addLayer({ id: "names", type: "symbol", source: "deals", minzoom: 13.5, filter: single, layout: { "text-field": ["format", ["get", "name"], {}, "\n", {}, ["get", "offer"], { "font-scale": 0.92, "text-color": "#047857" }], "text-font": ["Noto Sans Bold"], "text-size": 12.5,
        "text-max-width": 11, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true }, paint: { "text-color": "#0b2545", "text-halo-color": "#fff", "text-halo-width": 2 } });
      map.on("click", (e) => {
        closeSugg();
        if (picking) { picked = { lat: e.lngLat.lat, lon: e.lngLat.lng }; pick(false); show("more"); $("add").scrollIntoView(); return; }
        const r = 12, near = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ["groups", "pins", "names"] });
        if (!near.length) return closeDeal();
        const f = near.find((x) => x.layer.id === "pins") || near[0];
        if (f.layer.id === "groups") return map.getSource("deals").getClusterExpansionZoom(f.properties.cluster_id).then((z) => { moved = true; map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + 0.5, 17) }); });
        const p = allPlaces().find((x) => x.id === f.properties.id);
        if (p) showDeal(p.deal, p);
      });
      map.on("moveend", () => { const c = map.getCenter(); at = { lat: c.lat, lon: c.lng }; if (started || moved) { started = started || closeEnough(); if (closeEnough()) store.set(K.at, at); } clearTimeout(wait2); wait2 = setTimeout(() => load(), 350); });
      mapReady = true;
      if (gps) setGps({ coords: { latitude: gps.lat, longitude: gps.lon } });
      // Your location, or a search, can arrive before the map is ready.
      if (started && !moved && (map.getZoom() < MIN_ZOOM || km({ lat: map.getCenter().lat, lon: map.getCenter().lng }, at) > 0.05)) map.jumpTo({ center: [at.lon, at.lat], zoom: 14 });
      load();
    });
  }
  let wait2;

  /* ---------- Taps ---------- */
  const DO = {
    locate: () => locate(true), retry: () => (only && !boxes.length ? nearest() : load(true)), further: nearest,
    closer: () => map && map.easeTo({ zoom: 13.5 }),
    net: () => { brandPage.q = $("q").value; brandPage.where = "online"; brandPage.kind = ""; const ids = only.ids, label = only.label; show("brands"); $("b-q").value = brandPage.q = label; $("b-list").innerHTML = deals.filter((d) => ids.has(d.id) && d.where === "online").map(brandRow).join(""); },
    update: () => location.reload(),
    install: () => { const ask = askInstall; askInstall = null; if (ask) ask.prompt(); },
    close: closeDeal,
    nearest: () => { const d = open.deal; hideDeal(); history.replaceState(null, ""); limit([d], d.name); nearest(); },
    save: () => { const id = open.deal.id; saved.has(id) ? saved.delete(id) : saved.add(id); store.set(K.saved, [...saved]); const s = $("card").querySelector(".star"); s.classList.toggle("on", saved.has(id)); s.setAttribute("aria-pressed", saved.has(id)); if (tab === "saved") $("page").innerHTML = PAGES.saved(); },
    pick: () => { if (!mapReady) return; pick(true); },
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button, a");
    if (!e.target.closest("#top")) closeSugg();
    if (!b) return;
    const d = b.dataset;
    if (d.do) DO[d.do]();
    else if (d.tab) show(d.tab);
    else if (d.chip) { chip = d.chip; only = null; $("q").value = ""; $("q-clear").hidden = true; $("list").scrollTop = 0; draw(); const on = $("chips").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    else if (d.place) { const p = allPlaces().find((x) => x.id === d.place); if (p) { closeSugg(); setFull(false); showDeal(p.deal, p); } }
    else if (d.brand) { const x = byId.get(d.brand); if (b.closest("#sugg")) { $("q").blur(); pickBrand(x); } else showDeal(x); }
    else if (d.item) pickItem(F.itemsLike($("q").value).find((i) => i.label === d.item));
    else if (d.lat) goTo(+d.lat, +d.lon, d.name);
    else if (d.say) { $("q").value = d.say; search(d.say); }
    else if (d.where) { brandPage.where = d.where; $("page").querySelectorAll("[data-where]").forEach((x) => x.classList.toggle("on", x === b)); $("b-list").innerHTML = brandList(); }
    else if (d.remove) { mine = mine.filter((p) => p.id !== d.remove); store.set(K.pins, mine); $("page").innerHTML = PAGES.saved(); draw(); }
    else if (d.save) save(d.save);
  });
  $("sheet-head").addEventListener("click", () => setFull(!$("sheet").classList.contains("full")));
  let y0 = null;
  $("sheet-head").addEventListener("touchstart", (e) => (y0 = e.touches[0].clientY), { passive: true });
  $("sheet-head").addEventListener("touchend", (e) => { const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dy) > 25) { e.preventDefault(); setFull(dy < 0); } });
  $("locate").addEventListener("click", () => locate(true));
  $("pick-cancel").addEventListener("click", () => { pick(false); show("more"); });
  $("q").addEventListener("focus", suggest);
  $("q").addEventListener("input", () => { $("q-clear").hidden = !$("q").value; suggest(); });
  $("q").addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSugg(); $("q").blur(); } });
  $("q-clear").addEventListener("click", clearSearch);
  $("search").addEventListener("submit", (e) => { e.preventDefault(); closeSugg(); search($("q").value); });
  $("page").addEventListener("input", (e) => { if (e.target.id === "b-q") { brandPage.q = e.target.value; $("b-list").innerHTML = brandList(); } });
  $("page").addEventListener("change", (e) => { if (e.target.id === "b-kind") { brandPage.kind = e.target.value; $("b-list").innerHTML = brandList(); } });
  $("page").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, v = (n) => (f.elements[n] ? f.elements[n].value.trim() : "");
    try {
      if (f.id === "add") {
        const p = picked || (await findPostcode(v("pc")));
        if (!p) { $("add-say").textContent = "Type a full UK postcode, or choose the place on the map."; return; }
        addMine(v("name"), v("offer"), p.lat, p.lon, p.label || ""); picked = null; goTo(p.lat, p.lon, "", 15);
      } else if (f.id === "bulk") {
        let ok = 0; const bad = [];
        for (const line of v("lines").split("\n").map((l) => l.trim()).filter(Boolean)) {
          const [name, pc, ...rest] = line.split(/\s*\|\s*/), p = name && (await findPostcode(pc));
          if (p) { addMine(name, rest.join(", ") || "Local offer", p.lat, p.lon, p.label); ok++; } else bad.push(line);
        }
        f.elements.lines.value = bad.join("\n");
        $("bulk-say").textContent = `Added ${ok}.` + (bad.length ? ` ${bad.length} left above need a correct postcode.` : ""); draw();
      } else if (f.id === "chain") {
        const name = v("name"), id = "extra-" + F.norm(name).replace(/ /g, "-"), list = store.get(K.chains, []).filter((x) => x.id !== id);
        list.push({ id, name, offer: v("offer"), osmRegex: "^" + name.replace(/[.*+?^${}()|[\]\\"]/g, "."), appUrl: `https://www.bluelightcard.co.uk/search?q=${encodeURIComponent(name)}` });
        store.set(K.chains, list); setDeals({ checked, deals: deals.filter((d) => !d.mine) }); boxes = []; pickBrand(byId.get(id));
      }
    } catch { const s = f.querySelector("[role=status]"); if (s) s.textContent = "Couldn’t check the postcode. Try again."; }
  });
  addEventListener("popstate", () => { if (open) hideDeal(); });
  addEventListener("resize", () => { if (mapReady) draw(); });

  /* ---------- Start ---------- */
  (async function () {
    let data = window.DEALS;
    if (!data) data = await (await fetch("../data/deals.json")).json();
    venues = window.VENUES || (await (await fetch("../data/venues.json")).json());
    setDeals(data);
    listed = venues.map((v, i) => ({ v, i, d: byId.get(v.b) })).filter((x) => x.d && x.d.osm).map(({ v, i, d }) => {
      const a = F.norm(v.n), b = F.norm(d.name.replace(/ Pubs$/, ""));
      return { id: `v${i}`, lat: v.at[0], lon: v.at[1], deal: d, own: a.replace(/^the /, ""), name: a.includes(b) ? v.n : `${v.n} (${d.name.replace(/ Pubs$/, "")})`, addr: v.a, hours: "", phone: v.t };
    });
    mine = store.get(K.pins, []); saved = new Set(store.get(K.saved, []));
    const last = store.get(K.at, null), kept = store.get(K.shops, null);
    if (last && Number.isFinite(last.lat)) { at = { lat: last.lat, lon: last.lon }; base = at; started = true; }
    // Shops from last time show at once, then refresh if they're a week old or the deals have changed.
    if (kept && kept.list) {
      for (const p of kept.list) { const d = byId.get(p.deal); if (d && finders.some((f) => f.deal === d)) places.set(p.id, { ...p, deal: d }); }
      if (Date.now() - kept.on < WEEK && kept.checked === checked) boxes.push(kept.box);
    }
    draw(); startMap(); locate(false);
    keepUpToDate();
    if (location.hash === "#test") window.APP = { map: () => map, places, boxes, view, search, allPlaces, shownNow, state: () => ({ at, started, loading, failed, only: only && only.label, tab, title: $("sheet-title").textContent }) };
  })();
})();
