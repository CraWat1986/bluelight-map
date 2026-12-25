(function () {
  "use strict";

  const OVERPASS_MIRRORS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];

  const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/bright";

  const UK_CITY_PRESETS = {
    london: { lat: 51.5074, lon: -0.1278, label: "London" },
    manchester: { lat: 53.4808, lon: -2.2426, label: "Manchester" },
    birmingham: { lat: 52.4862, lon: -1.8904, label: "Birmingham" },
    edinburgh: { lat: 55.9533, lon: -3.1883, label: "Edinburgh" },
    glasgow: { lat: 55.8642, lon: -4.2518, label: "Glasgow" },
    bristol: { lat: 51.4545, lon: -2.5879, label: "Bristol" },
    leeds: { lat: 53.8008, lon: -1.5491, label: "Leeds" },
    liverpool: { lat: 53.4084, lon: -2.9916, label: "Liverpool" },
    cardiff: { lat: 51.4816, lon: -3.1791, label: "Cardiff" },
    belfast: { lat: 54.5973, lon: -5.9301, label: "Belfast" },
    newcastle: { lat: 54.9783, lon: -1.6178, label: "Newcastle" },
    sheffield: { lat: 53.3811, lon: -1.4701, label: "Sheffield" },
    nottingham: { lat: 52.9548, lon: -1.1581, label: "Nottingham" },
    leicester: { lat: 52.6369, lon: -1.1398, label: "Leicester" },
    oxford: { lat: 51.752, lon: -1.2577, label: "Oxford" },
    cambridge: { lat: 52.2053, lon: 0.1218, label: "Cambridge" },
    brighton: { lat: 50.8225, lon: -0.1372, label: "Brighton" },
    york: { lat: 53.9591, lon: -1.0815, label: "York" },
    bath: { lat: 51.3758, lon: -2.3599, label: "Bath" },
    southampton: { lat: 50.9097, lon: -1.4044, label: "Southampton" },
  };

  const CUSTOM_PINS_KEY = "blc_map_custom_pins_v1";
  const EXTRA_BRANDS_KEY = "blc_map_extra_brands_v1";
  const LAST_LOC_KEY = "blc_map_last_location_v1";
  const FAV_BRANDS_KEY = "blc_map_fav_brands_v1";
  const MI_TO_KM = 1.609344;
  const MIN_SCAN_ZOOM = 12;

  const state = {
    categories: {},
    brands: [],
    compiledBrands: [],
    allBrands: [],
    digitalCategories: {},
    activeCategories: new Set(),
    brandFilter: "",
    redemptionFilter: "all",
    digitalSearch: "",
    digitalMode: "all",
    digitalCategory: "all",
    favBrandIds: new Set(),
    osmPlaces: [],
    customPins: [],
    userGps: null,
    selectedPlace: null,
    fetchedBounds: null,
    pickMode: false,
    abortController: null,
    moveTimer: null,
    mapReady: false,
  };

  let map;
  let gpsMarker;

  const el = {
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    categoryChips: document.getElementById("category-chips"),
    statusPill: document.getElementById("status-pill"),
    statusDot: document.getElementById("status-dot"),
    statusText: document.getElementById("status-text"),
    pickBanner: document.getElementById("pick-banner"),
    cancelPickBtn: document.getElementById("cancel-pick-btn"),
    locateBtn: document.getElementById("locate-btn"),
    bottomDock: document.getElementById("bottom-dock"),
    dockList: document.getElementById("dock-list"),
    dockDigital: document.getElementById("dock-digital"),
    dockMore: document.getElementById("dock-more"),
    dockCount: document.getElementById("dock-count"),
    placeCard: document.getElementById("place-card"),
    cardCat: document.getElementById("card-cat"),
    cardDist: document.getElementById("card-dist"),
    cardClose: document.getElementById("card-close"),
    cardName: document.getElementById("card-name"),
    cardOffer: document.getElementById("card-offer"),
    cardMeta: document.getElementById("card-meta"),
    cardGmaps: document.getElementById("card-gmaps"),
    cardBlc: document.getElementById("card-blc"),
    drawerBackdrop: document.getElementById("drawer-backdrop"),
    drawer: document.getElementById("drawer"),
    drawerClose: document.getElementById("drawer-close"),
    dtabs: document.querySelectorAll(".dtab"),
    dpanels: document.querySelectorAll(".dpanel"),
    dtabNearbyCount: document.getElementById("dtab-nearby-count"),
    dtabDigitalCount: document.getElementById("dtab-digital-count"),
    nearbyFilter: document.getElementById("nearby-filter"),
    redemptionSelect: document.getElementById("redemption-select"),
    nearbyList: document.getElementById("nearby-list"),
    digitalSearch: document.getElementById("digital-search"),
    digitalModes: document.getElementById("digital-modes"),
    digitalCats: document.getElementById("digital-cats"),
    digitalList: document.getElementById("digital-list"),
    exportPinCount: document.getElementById("export-pin-count"),
    btnKml: document.getElementById("btn-kml"),
    btnGeojson: document.getElementById("btn-geojson"),
    btnCsv: document.getElementById("btn-csv"),
    btnPickMap: document.getElementById("btn-pick-map"),
    bulkForm: document.getElementById("bulk-form"),
    bulkInput: document.getElementById("bulk-input"),
    bulkBtn: document.getElementById("bulk-btn"),
    singlePinForm: document.getElementById("single-pin-form"),
    spName: document.getElementById("sp-name"),
    spOffer: document.getElementById("sp-offer"),
    spLat: document.getElementById("sp-lat"),
    spLon: document.getElementById("sp-lon"),
    savedLocalList: document.getElementById("saved-local-list"),
    extraBrandForm: document.getElementById("extra-brand-form"),
    ebName: document.getElementById("eb-name"),
    ebOffer: document.getElementById("eb-offer"),
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore
    }
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const rad = (d) => (d * Math.PI) / 180;
    const a =
      Math.sin(rad(lat2 - lat1) / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatMiles(km) {
    const mi = km / MI_TO_KM;
    return mi < 0.1 ? `${Math.round(km * 1000)} m` : `${mi.toFixed(1)} mi`;
  }

  function isInsideUk(lat, lon) {
    return lat >= 49.8 && lat <= 60.9 && lon >= -8.6 && lon <= 1.9;
  }

  function setStatus(kind, text) {
    el.statusDot.className = "status-dot" + (kind ? " " + kind : "");
    el.statusText.textContent = text;
    el.statusPill.classList.remove("hidden");
  }

  async function loadCatalogs() {
    let data = window.__EMBEDDED_BRANDS__ || null;
    if (!data) {
      for (const p of ["../data/brands.json", "./data/brands.json", "/data/brands.json"]) {
        try {
          const r = await fetch(p);
          if (r.ok) {
            data = await r.json();
            break;
          }
        } catch {}
      }
    }
    if (!data) throw new Error("Failed to load brand catalog.");
    state.categories = data.metadata.categories;
    state.brands = [...data.brands];
    const extra = loadStorage(EXTRA_BRANDS_KEY, []);
    if (Array.isArray(extra)) {
      for (const b of extra) {
        if (b && b.id && !state.brands.some((x) => x.id === b.id)) state.brands.push(b);
      }
    }
    state.compiledBrands = state.brands.map((b) => ({ ...b, regex: new RegExp(b.osmRegex, "i") }));
    state.activeCategories = new Set(Object.keys(state.categories));

    let allData = window.__EMBEDDED_ALL_BRANDS__ || null;
    if (!allData) {
      for (const p of ["../data/all-brands.json", "./data/all-brands.json", "/data/all-brands.json"]) {
        try {
          const r = await fetch(p);
          if (r.ok) {
            allData = await r.json();
            break;
          }
        } catch {}
      }
    }
    if (allData && Array.isArray(allData.brands)) {
      state.allBrands = allData.brands;
      state.digitalCategories = (allData.metadata && allData.metadata.digitalCategories) || {};
    }
    state.favBrandIds = new Set(loadStorage(FAV_BRANDS_KEY, []));
  }

  function initMap() {
    map = new maplibregl.Map({
      container: "map",
      style: MAP_STYLE_URL,
      center: [-1.8, 53.2],
      zoom: 6,
      attributionControl: true,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      state.mapReady = true;

      map.addSource("blc-places", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 42,
      });

      // Cluster circles
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "blc-places",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#0b2545",
          "circle-radius": ["step", ["get", "point_count"], 17, 15, 21, 50, 26],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#ffffff",
        },
      });

      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "blc-places",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 12.5,
        },
        paint: {
          "text-color": "#ffffff",
        },
      });

      // Individual colour-coded store dots
      map.addLayer({
        id: "unclustered-point",
        type: "circle",
        source: "blc-places",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 7.5, 16, 10.5],
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#ffffff",
        },
      });

      // Clean Google-Maps-style store name labels when zoomed in
      map.addLayer({
        id: "unclustered-label",
        type: "symbol",
        source: "blc-places",
        minzoom: 14.2,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "displayName"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 11.5,
          "text-offset": [0, 1.35],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: {
          "text-color": "#0b2545",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.6,
        },
      });

      // Tap cluster to zoom in
      map.on("click", "clusters", (e) => {
        const feats = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
        if (!feats.length) return;
        const clusterId = feats[0].properties.cluster_id;
        map.getSource("blc-places").getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err) return;
          map.easeTo({ center: feats[0].geometry.coordinates, zoom: Math.min(zoom + 0.5, 17) });
        });
      });

      // Tap store pin to open clean bottom detail sheet
      map.on("click", "unclustered-point", (e) => {
        if (state.pickMode) return;
        const feat = e.features && e.features[0];
        if (!feat) return;
        const id = feat.properties.id;
        const place = getAllPlaces().find((p) => p.id === id);
        if (place) openPlaceCard(place);
      });

      map.on("click", "unclustered-label", (e) => {
        if (state.pickMode) return;
        const feat = e.features && e.features[0];
        if (!feat) return;
        const place = getAllPlaces().find((p) => p.id === feat.properties.id);
        if (place) openPlaceCard(place);
      });

      ["clusters", "unclustered-point", "unclustered-label"].forEach((layer) => {
        map.on("mouseenter", layer, () => {
          if (!state.pickMode) map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layer, () => {
          if (!state.pickMode) map.getCanvas().style.cursor = "";
        });
      });

      map.on("click", (e) => {
        if (state.pickMode) {
          el.spLat.value = e.lngLat.lat.toFixed(6);
          el.spLon.value = e.lngLat.lng.toFixed(6);
          setPickMode(false);
          openDrawer("tools");
          el.singlePinForm.classList.remove("hidden");
          el.spName.focus();
          return;
        }
        const hit = map.queryRenderedFeatures(e.point, {
          layers: ["clusters", "unclustered-point", "unclustered-label"],
        });
        if (!hit.length) closePlaceCard();
      });

      // Auto-scan whatever the user is looking at when panning/zooming!
      map.on("moveend", () => {
        clearTimeout(state.moveTimer);
        state.moveTimer = setTimeout(() => maybeScanViewport(false), 420);
      });

      renderAll();
      startInitialLocate();
    });
  }

  function placeGpsMarker(lat, lon) {
    if (gpsMarker) gpsMarker.remove();
    const dot = document.createElement("div");
    dot.className = "gps-dot";
    gpsMarker = new maplibregl.Marker({ element: dot }).setLngLat([lon, lat]).addTo(map);
  }

  function requestGps(timeoutMs = 6000) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("No GPS"));
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
      );
    });
  }

  async function detectUkIp() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3200);
      const r = await fetch("https://get.geojs.io/v1/ip/geo.json", { signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) return null;
      const g = await r.json();
      const lat = Number(g.latitude);
      const lon = Number(g.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon) && isInsideUk(lat, lon)) {
        return { lat, lon, label: g.city || "Near You" };
      }
    } catch {}
    return null;
  }

  let gpsWatchId = null;

  function startLiveGpsWatch() {
    if (!navigator.geolocation || gpsWatchId !== null) return;
    gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        const gps = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        state.userGps = gps;
        placeGpsMarker(gps.lat, gps.lon);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  }

  async function startInitialLocate() {
    setStatus("loading", "Finding your location...");
    try {
      const gps = await requestGps(5500);
      state.userGps = gps;
      placeGpsMarker(gps.lat, gps.lon);
      startLiveGpsWatch();
      saveStorage(LAST_LOC_KEY, { lat: gps.lat, lon: gps.lon });
      map.jumpTo({ center: [gps.lon, gps.lat], zoom: 14.2 });
      maybeScanViewport(true);
      return;
    } catch {}

    const saved = loadStorage(LAST_LOC_KEY, null);
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) {
      map.jumpTo({ center: [saved.lon, saved.lat], zoom: 14 });
      maybeScanViewport(true);
      return;
    }

    const ip = await detectUkIp();
    if (ip) {
      map.jumpTo({ center: [ip.lon, ip.lat], zoom: 13.8 });
      maybeScanViewport(true);
      return;
    }

    setStatus("warn", "Tap the GPS button or search a UK postcode");
  }

  async function locateMeNow() {
    setStatus("loading", "Locating you...");
    try {
      const gps = await requestGps(9000);
      state.userGps = gps;
      placeGpsMarker(gps.lat, gps.lon);
      startLiveGpsWatch();
      saveStorage(LAST_LOC_KEY, { lat: gps.lat, lon: gps.lon });
      map.flyTo({ center: [gps.lon, gps.lat], zoom: 14.5, duration: 750 });
    } catch {
      setStatus("error", "Location blocked — search a postcode or pan the map");
    }
  }

  async function resolveUkPlace(query) {
    const q = query.trim();
    const preset = UK_CITY_PRESETS[q.toLowerCase()];
    if (preset) return preset;

    const cleaned = q.replace(/\s+/g, "");
    if (/^[a-z]{1,2}\d[a-z\d]?\d[a-z]{2}$/i.test(cleaned)) {
      const r = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(cleaned)}`);
      if (r.ok) {
        const j = await r.json();
        if (j.result) return { lat: j.result.latitude, lon: j.result.longitude, label: j.result.postcode };
      }
    }
    if (/^[a-z]{1,2}\d[a-z\d]?$/i.test(cleaned)) {
      const r = await fetch(`https://api.postcodes.io/outcodes/${encodeURIComponent(cleaned)}`);
      if (r.ok) {
        const j = await r.json();
        if (j.result) return { lat: j.result.latitude, lon: j.result.longitude, label: j.result.outcode };
      }
    }

    const nom = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&limit=1&q=${encodeURIComponent(q)}`,
      { headers: { Accept: "application/json" } }
    );
    if (nom.ok) {
      const hits = await nom.json();
      if (hits && hits.length) {
        return { lat: Number(hits[0].lat), lon: Number(hits[0].lon), label: hits[0].display_name.split(",")[0] };
      }
    }
    return null;
  }

  function isLikelyPoi(tags) {
    if (!tags) return false;
    if (tags.highway || tags.public_transport || tags.railway || tags.route || tags.waterway) return false;
    return Boolean(
      tags.shop ||
        tags.amenity ||
        tags.leisure ||
        tags.tourism ||
        tags.craft ||
        tags.office ||
        tags.brand ||
        (tags.building && tags.building !== "yes")
    );
  }

  function formatAddr(tags) {
    if (!tags) return "";
    return [
      [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "),
      tags["addr:suburb"] || tags["addr:city"] || tags["addr:town"],
      tags["addr:postcode"],
    ]
      .filter(Boolean)
      .join(", ");
  }

  function matchBrand(tags) {
    const candidates = [tags.brand, tags.name, tags.operator].filter(Boolean);
    for (const c of candidates) {
      const trimmed = c.trim();
      for (const b of state.compiledBrands) {
        if (b.regex.test(trimmed)) return b;
      }
    }
    return null;
  }

  function processElements(elements) {
    const ref = state.userGps || { lat: map.getCenter().lat, lon: map.getCenter().lng };
    const matched = [];
    for (const item of elements || []) {
      const tags = item.tags || {};
      if (!isLikelyPoi(tags)) continue;
      const lat = item.lat != null ? item.lat : item.center && item.center.lat;
      const lon = item.lon != null ? item.lon : item.center && item.center.lon;
      if (lat == null || lon == null) continue;
      const brand = matchBrand(tags);
      if (!brand) continue;

      const osmName = tags.name || brand.name;
      const displayName =
        osmName.toLowerCase().includes(brand.name.toLowerCase()) ||
        brand.name.toLowerCase().includes(osmName.toLowerCase())
          ? osmName
          : `${osmName} (${brand.name})`;

      const address = formatAddr(tags);
      matched.push({
        id: `osm-${item.type}-${item.id}`,
        brandId: brand.id,
        brandName: brand.name,
        name: osmName,
        displayName,
        category: brand.category,
        subcategory: brand.subcategory,
        redemption: brand.redemption,
        offer: brand.offer,
        blcUrl: brand.blcUrl,
        lat,
        lon,
        address,
        openingHours: tags.opening_hours || "",
        distanceKm: haversineKm(ref.lat, ref.lon, lat, lon),
        richness: (address ? 2 : 0) + (tags.opening_hours ? 1 : 0),
      });
    }

    matched.sort((a, b) => b.richness - a.richness || a.distanceKm - b.distanceKm);
    const deduped = [];
    for (const p of matched) {
      if (
        !deduped.some(
          (ex) => ex.brandId === p.brandId && haversineKm(ex.lat, ex.lon, p.lat, p.lon) < 0.065
        )
      ) {
        deduped.push(p);
      }
    }
    deduped.sort((a, b) => a.distanceKm - b.distanceKm);
    return deduped;
  }

  function boundsCoveredBy(inner, outer) {
    if (!outer) return false;
    return (
      inner.s >= outer.s &&
      inner.w >= outer.w &&
      inner.n <= outer.n &&
      inner.e <= outer.e
    );
  }

  async function maybeScanViewport(force) {
    if (!state.mapReady) return;
    const zoom = map.getZoom();
    const b = map.getBounds();
    const cur = { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() };
    const spanKm = haversineKm(cur.s, cur.w, cur.n, cur.e);

    if (zoom < MIN_SCAN_ZOOM || spanKm > 18) {
      setStatus("warn", "Zoom in to see deals here");
      return;
    }

    // Save last viewed centre so reopening returns right where you were looking
    const c = map.getCenter();
    saveStorage(LAST_LOC_KEY, { lat: c.lat, lon: c.lng });

    if (!force && boundsCoveredBy(cur, state.fetchedBounds)) {
      renderAll();
      return;
    }

    // Pad viewport by 22% so tiny pans don't trigger constant reloads
    const latPad = (cur.n - cur.s) * 0.22;
    const lonPad = (cur.e - cur.w) * 0.22;
    const fetchBox = {
      s: cur.s - latPad,
      w: cur.w - lonPad,
      n: cur.n + latPad,
      e: cur.e + lonPad,
    };

    if (state.abortController) state.abortController.abort();
    state.abortController = new AbortController();

    setStatus("loading", "Finding deals here...");
    const pat = state.brands.map((br) => `(${br.osmRegex})`).join("|");
    const bboxStr = `${fetchBox.s.toFixed(5)},${fetchBox.w.toFixed(5)},${fetchBox.n.toFixed(5)},${fetchBox.e.toFixed(5)}`;
    const query = `[out:json][timeout:25];
(
  node(${bboxStr})["name"~"${pat}",i];
  way(${bboxStr})["name"~"${pat}",i];
  node(${bboxStr})["brand"~"${pat}",i];
  way(${bboxStr})["brand"~"${pat}",i];
);
out center tags;`;

    for (let i = 0; i < OVERPASS_MIRRORS.length; i++) {
      try {
        const res = await fetch(OVERPASS_MIRRORS[i], {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ data: query }),
          signal: state.abortController.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith("{")) throw new Error("Busy");
        const json = JSON.parse(text);
        state.osmPlaces = processElements(json.elements);
        state.fetchedBounds = fetchBox;
        renderAll();
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    setStatus("error", "Map data busy — pan slightly to retry");
  }

  function getAllPlaces() {
    const ref = state.userGps || (map ? { lat: map.getCenter().lat, lon: map.getCenter().lng } : { lat: 53, lon: -2 });
    const customs = state.customPins.map((pin) => ({
      ...pin,
      category: "custom",
      subcategory: "Local Independent",
      redemption: "custom",
      brandName: pin.name,
      displayName: pin.name,
      blcUrl: "https://www.bluelightcard.co.uk/en/local-offers",
      distanceKm: haversineKm(ref.lat, ref.lon, pin.lat, pin.lon),
    }));
    return [...state.osmPlaces, ...customs];
  }

  function getVisiblePlaces() {
    const q = state.brandFilter.trim().toLowerCase();
    const b = state.mapReady ? map.getBounds() : null;
    return getAllPlaces().filter((p) => {
      if (!state.activeCategories.has(p.category)) return false;
      if (state.redemptionFilter !== "all" && p.redemption !== state.redemptionFilter) return false;
      if (q && !`${p.displayName} ${p.brandName} ${p.offer} ${p.address}`.toLowerCase().includes(q)) return false;
      if (b && !b.contains([p.lon, p.lat])) return false;
      return true;
    });
  }

  function getFilteredMapPlaces() {
    const q = state.brandFilter.trim().toLowerCase();
    return getAllPlaces().filter((p) => {
      if (!state.activeCategories.has(p.category)) return false;
      if (state.redemptionFilter !== "all" && p.redemption !== state.redemptionFilter) return false;
      if (q && !`${p.displayName} ${p.brandName} ${p.offer} ${p.address}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function updateMapGeoJson() {
    if (!state.mapReady || !map.getSource("blc-places")) return;
    const items = getFilteredMapPlaces();
    map.getSource("blc-places").setData({
      type: "FeatureCollection",
      features: items.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: {
          id: p.id,
          displayName: p.displayName,
          category: p.category,
          color: (state.categories[p.category] || {}).color || "#1D4ED8",
        },
      })),
    });
  }

  function renderCategoryChips() {
    el.categoryChips.innerHTML = Object.entries(state.categories)
      .filter(([k]) => k !== "custom" || state.customPins.length > 0)
      .map(([k, meta]) => {
        const on = state.activeCategories.has(k);
        return `<button type="button" class="chip ${on ? "" : "off"}" data-cat="${esc(k)}">
          <span class="dot" style="background:${esc(meta.color)}"></span>
          <span>${esc(meta.shortLabel || meta.label)}</span>
        </button>`;
      })
      .join("");

    el.categoryChips.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.cat;
        if (state.activeCategories.has(k)) state.activeCategories.delete(k);
        else state.activeCategories.add(k);
        renderAll();
      });
    });
  }

  function openPlaceCard(p) {
    state.selectedPlace = p;
    const cat = state.categories[p.category] || { shortLabel: p.category, color: "#1D4ED8" };
    const redLabel = window.BlcExporter.REDEMPTION_LABELS[p.redemption] || p.redemption || "";
    el.cardCat.textContent = cat.shortLabel || cat.label;
    el.cardCat.style.background = cat.color;
    el.cardDist.textContent = formatMiles(p.distanceKm);
    el.cardName.textContent = p.displayName;
    el.cardOffer.textContent = p.offer;
    el.cardMeta.textContent = [redLabel, p.address, p.openingHours].filter(Boolean).join(" · ");
    el.cardGmaps.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${p.displayName} ${p.lat.toFixed(6)},${p.lon.toFixed(6)}`
    )}`;
    el.cardBlc.href = p.blcUrl || "https://www.bluelightcard.co.uk/en/our-brands";
    el.placeCard.classList.remove("hidden");
    el.bottomDock.classList.add("hidden");
  }

  function closePlaceCard() {
    state.selectedPlace = null;
    el.placeCard.classList.add("hidden");
    el.bottomDock.classList.remove("hidden");
  }

  function renderNearbyDrawer(inView) {
    el.dockCount.textContent = String(inView.length);
    el.dtabNearbyCount.textContent = String(inView.length);
    el.exportPinCount.textContent = String(inView.length);

    if (state.mapReady && map.getZoom() >= MIN_SCAN_ZOOM) {
      setStatus("ok", `${inView.length} BLC deal${inView.length === 1 ? "" : "s"} in view`);
    }

    if (!inView.length) {
      el.nearbyList.innerHTML = `<div class="empty-box">No deals in this view.<br />Pan to a high street, zoom out slightly, or clear filters.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    inView.slice(0, 200).forEach((p) => {
      const cat = state.categories[p.category] || { color: "#1D4ED8" };
      const card = document.createElement("article");
      card.className = "list-card";
      card.innerHTML = `
        <div class="list-card-top">
          <div class="list-card-name">
            <span class="dot" style="width:9px;height:9px;border-radius:50%;flex-shrink:0;background:${esc(cat.color)}"></span>
            <span>${esc(p.displayName)}</span>
          </div>
          <span class="dist-label">${formatMiles(p.distanceKm)}</span>
        </div>
        <p class="list-card-offer">${esc(p.offer)}</p>
        <div class="list-card-sub">
          <span class="mini-pill">${esc(window.BlcExporter.REDEMPTION_LABELS[p.redemption] || "")}</span>
          <span>${esc(p.address || p.subcategory || "")}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        closeDrawer();
        map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 16), duration: 600 });
        openPlaceCard(p);
      });
      frag.appendChild(card);
    });
    el.nearbyList.innerHTML = "";
    el.nearbyList.appendChild(frag);
  }

  function renderDigitalDrawer() {
    const nearbyCounts = new Map();
    for (const p of getVisiblePlaces()) {
      nearbyCounts.set(p.brandId, (nearbyCounts.get(p.brandId) || 0) + 1);
    }

    const catEntries = [["all", { label: "All", color: "#0b2545" }], ...Object.entries(state.digitalCategories)];
    el.digitalCats.innerHTML = catEntries
      .map(([k, m]) => `<button type="button" class="seg-btn ${state.digitalCategory === k ? "active" : ""}" data-dc="${esc(k)}">${esc(m.label)}</button>`)
      .join("");
    el.digitalCats.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.digitalCategory = b.dataset.dc;
        renderDigitalDrawer();
      });
    });

    const q = state.digitalSearch.trim().toLowerCase();
    const filtered = state.allBrands.filter((b) => {
      if (state.digitalMode === "digital" && b.mode !== "digital") return false;
      if (state.digitalMode === "physical" && b.mode === "digital") return false;
      if (state.digitalMode === "favs" && !state.favBrandIds.has(b.id)) return false;
      if (state.digitalCategory !== "all" && b.digitalCategory !== state.digitalCategory) return false;
      if (q && !`${b.name} ${b.offer}`.toLowerCase().includes(q)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const fa = state.favBrandIds.has(a.id) ? 0 : 1;
      const fb = state.favBrandIds.has(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      const na = nearbyCounts.get(a.id) || 0;
      const nb = nearbyCounts.get(b.id) || 0;
      if (na !== nb) return nb - na;
      return a.name.localeCompare(b.name);
    });

    el.dtabDigitalCount.textContent = String(filtered.length);

    if (!filtered.length) {
      el.digitalList.innerHTML = `<div class="empty-box">No matching brands found.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.slice(0, 200).forEach((b) => {
      const near = nearbyCounts.get(b.id) || 0;
      const isFav = state.favBrandIds.has(b.id);
      const card = document.createElement("article");
      card.className = "list-card";
      card.style.cursor = "default";
      card.innerHTML = `
        <div class="list-card-top">
          <div class="list-card-name"><span>${esc(b.name)}</span></div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mini-pill ${b.mode === "digital" ? "online" : ""}">${b.mode === "digital" ? "Online" : near ? `${near} in view` : "In-store"}</span>
            <button type="button" class="fav-star ${isFav ? "on" : ""}" aria-label="Save favourite">&#9733;</button>
          </div>
        </div>
        <p class="list-card-offer">${esc(b.offer)}</p>
        <div class="list-card-actions">
          <a class="action-btn primary" style="padding:7px 11px;font-size:12px;" href="${esc(b.blcUrl || "https://www.bluelightcard.co.uk/en/our-brands")}" target="_blank" rel="noopener noreferrer">Open Blue Light Card &rarr;</a>
          ${near ? `<button type="button" class="action-btn secondary show-map-btn" style="padding:7px 11px;font-size:12px;">Show on map</button>` : ""}
        </div>
      `;

      card.querySelector(".fav-star").addEventListener("click", () => {
        if (state.favBrandIds.has(b.id)) state.favBrandIds.delete(b.id);
        else state.favBrandIds.add(b.id);
        saveStorage(FAV_BRANDS_KEY, [...state.favBrandIds]);
        renderDigitalDrawer();
      });

      const showBtn = card.querySelector(".show-map-btn");
      if (showBtn) {
        showBtn.addEventListener("click", () => {
          state.brandFilter = b.name;
          el.searchInput.value = b.name;
          el.nearbyFilter.value = b.name;
          el.clearSearchBtn.classList.remove("hidden");
          closeDrawer();
          renderAll();
        });
      }
      frag.appendChild(card);
    });
    el.digitalList.innerHTML = "";
    el.digitalList.appendChild(frag);
  }

  function renderSavedLocals() {
    if (!state.customPins.length) {
      el.savedLocalList.innerHTML = "";
      return;
    }
    el.savedLocalList.innerHTML = state.customPins
      .map(
        (p) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:#fff;border:1px solid var(--border);border-radius:8px;font-size:12.5px;">
          <div><strong>${esc(p.name)}</strong><div style="color:var(--ink-soft);font-size:11.5px;">${esc(p.offer)}</div></div>
          <button type="button" data-rm="${esc(p.id)}" class="rm-local" style="border:none;background:none;color:#b91c1c;font-weight:600;cursor:pointer;">Remove</button>
        </div>`
      )
      .join("");
    el.savedLocalList.querySelectorAll(".rm-local").forEach((b) => {
      b.addEventListener("click", () => {
        state.customPins = state.customPins.filter((x) => x.id !== b.dataset.rm);
        saveStorage(CUSTOM_PINS_KEY, state.customPins);
        renderAll();
      });
    });
  }

  function renderAll() {
    const inView = getVisiblePlaces();
    renderCategoryChips();
    updateMapGeoJson();
    renderNearbyDrawer(inView);
    renderDigitalDrawer();
    renderSavedLocals();
  }

  function setDrawerTab(tab) {
    el.dtabs.forEach((b) => b.classList.toggle("active", b.dataset.dtab === tab));
    el.dpanels.forEach((p) => p.classList.toggle("active", p.id === `dpanel-${tab}`));
  }

  function openDrawer(tab) {
    closePlaceCard();
    setDrawerTab(tab);
    el.drawerBackdrop.classList.remove("hidden");
    el.drawer.classList.remove("hidden");
  }

  function closeDrawer() {
    el.drawerBackdrop.classList.add("hidden");
    el.drawer.classList.add("hidden");
  }

  function setPickMode(on) {
    state.pickMode = on;
    el.pickBanner.classList.toggle("hidden", !on);
    if (on) closeDrawer();
    if (map) map.getCanvas().style.cursor = on ? "crosshair" : "";
  }

  function doExport(fmt) {
    const items = getVisiblePlaces();
    if (!items.length) {
      setStatus("warn", "No deals in current map view to export");
      return;
    }
    const title = "Blue Light Card UK Deals";
    if (fmt === "kml") {
      window.BlcExporter.triggerDownload(
        window.BlcExporter.buildKml(items, state.categories, { title }),
        "bluelight-deals-map.kml",
        "application/vnd.google-earth.kml+xml;charset=utf-8"
      );
    } else if (fmt === "geojson") {
      window.BlcExporter.triggerDownload(
        window.BlcExporter.buildGeoJson(items, state.categories, { title }),
        "bluelight-deals-map.geojson",
        "application/geo+json;charset=utf-8"
      );
    } else {
      window.BlcExporter.triggerDownload(
        window.BlcExporter.buildCsv(items, state.categories),
        "bluelight-deals-map.csv",
        "text/csv;charset=utf-8"
      );
    }
    setStatus("ok", `Exported ${items.length} deals (${fmt.toUpperCase()})`);
  }

  function bindEvents() {
    el.searchForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = el.searchInput.value.trim();
      if (!q) {
        state.brandFilter = "";
        el.clearSearchBtn.classList.add("hidden");
        renderAll();
        return;
      }
      el.searchInput.blur();
      el.clearSearchBtn.classList.remove("hidden");

      // Check if user searched a brand name (physical or online) first
      const exactBrand = state.allBrands.find((b) => b.name.toLowerCase() === q.toLowerCase());
      if (exactBrand && exactBrand.mode === "digital") {
        state.digitalSearch = q;
        el.digitalSearch.value = q;
        openDrawer("digital");
        renderDigitalDrawer();
        return;
      }

      setStatus("loading", `Finding "${q}"...`);
      const loc = await resolveUkPlace(q);
      if (loc) {
        state.brandFilter = "";
        el.nearbyFilter.value = "";
        map.flyTo({ center: [loc.lon, loc.lat], zoom: 14.2, duration: 750 });
        return;
      }

      // Otherwise filter visible brands on map + open digital if none on map
      state.brandFilter = q;
      el.nearbyFilter.value = q;
      renderAll();
      if (!getVisiblePlaces().length) {
        state.digitalSearch = q;
        el.digitalSearch.value = q;
        openDrawer("digital");
        renderDigitalDrawer();
      }
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      el.nearbyFilter.value = "";
      state.brandFilter = "";
      el.clearSearchBtn.classList.add("hidden");
      renderAll();
    });

    el.locateBtn.addEventListener("click", locateMeNow);
    el.cardClose.addEventListener("click", closePlaceCard);

    el.dockList.addEventListener("click", () => openDrawer("nearby"));
    el.dockDigital.addEventListener("click", () => openDrawer("digital"));
    el.dockMore.addEventListener("click", () => openDrawer("tools"));
    el.drawerClose.addEventListener("click", closeDrawer);
    el.drawerBackdrop.addEventListener("click", closeDrawer);
    el.dtabs.forEach((b) => b.addEventListener("click", () => setDrawerTab(b.dataset.dtab)));

    el.nearbyFilter.addEventListener("input", () => {
      state.brandFilter = el.nearbyFilter.value;
      renderAll();
    });
    el.redemptionSelect.addEventListener("change", () => {
      state.redemptionFilter = el.redemptionSelect.value;
      renderAll();
    });

    el.digitalSearch.addEventListener("input", () => {
      state.digitalSearch = el.digitalSearch.value;
      renderDigitalDrawer();
    });
    el.digitalModes.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.digitalMode = b.dataset.mode;
        el.digitalModes.querySelectorAll(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
        renderDigitalDrawer();
      });
    });

    el.btnKml.addEventListener("click", () => doExport("kml"));
    el.btnGeojson.addEventListener("click", () => doExport("geojson"));
    el.btnCsv.addEventListener("click", () => doExport("csv"));

    el.btnPickMap.addEventListener("click", () => setPickMode(true));
    el.cancelPickBtn.addEventListener("click", () => setPickMode(false));

    el.singlePinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const lat = Number(el.spLat.value);
      const lon = Number(el.spLon.value);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      state.customPins.unshift({
        id: "custom-" + Date.now(),
        name: el.spName.value.trim(),
        offer: el.spOffer.value.trim(),
        lat,
        lon,
        address: "",
      });
      saveStorage(CUSTOM_PINS_KEY, state.customPins);
      state.activeCategories.add("custom");
      el.singlePinForm.reset();
      el.singlePinForm.classList.add("hidden");
      renderAll();
      closeDrawer();
      setStatus("ok", "Saved local BLC deal");
    });

    el.bulkForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const lines = el.bulkInput.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return;
      el.bulkBtn.disabled = true;
      let added = 0;
      for (const line of lines) {
        const parts = line.split(/\s*[|,]\s*/);
        const name = parts[0] || "";
        const pc = parts[1] || "";
        const offer = parts.slice(2).join(", ") || "Local Blue Light Card offer";
        if (!name || !pc) continue;
        const loc = await resolveUkPlace(pc);
        if (loc) {
          state.customPins.unshift({ id: "custom-" + Date.now() + "-" + added, name, offer, lat: loc.lat, lon: loc.lon, address: loc.label });
          added++;
        }
      }
      saveStorage(CUSTOM_PINS_KEY, state.customPins);
      state.activeCategories.add("custom");
      el.bulkInput.value = "";
      el.bulkBtn.disabled = false;
      renderAll();
      setStatus("ok", `Added ${added} local BLC deal${added === 1 ? "" : "s"}`);
    });

    el.extraBrandForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = el.ebName.value.trim();
      const offer = el.ebOffer.value.trim();
      if (!name) return;
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "");
      const nb = {
        id: "extra-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name,
        category: "retail",
        subcategory: "Added Chain",
        redemption: "in-store",
        offer: offer || "Blue Light Card member offer",
        osmRegex: `^${escaped}`,
        blcUrl: "https://www.bluelightcard.co.uk/en/our-brands",
      };
      const saved = loadStorage(EXTRA_BRANDS_KEY, []).filter((x) => x.id !== nb.id);
      saved.push(nb);
      saveStorage(EXTRA_BRANDS_KEY, saved);
      if (!state.brands.some((x) => x.id === nb.id)) {
        state.brands.push(nb);
        state.compiledBrands.push({ ...nb, regex: new RegExp(nb.osmRegex, "i") });
      }
      el.extraBrandForm.reset();
      state.fetchedBounds = null;
      closeDrawer();
      maybeScanViewport(true);
    });
  }

  async function boot() {
    state.customPins = loadStorage(CUSTOM_PINS_KEY, []);
    bindEvents();
    try {
      await loadCatalogs();
      initMap();
    } catch (err) {
      setStatus("error", err.message);
    }
  }

  boot();
})();
