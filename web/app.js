(function () {
  "use strict";

  const OVERPASS_MIRRORS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];

  const UK_CITY_PRESETS = {
    london: { lat: 51.5074, lon: -0.1278, label: "Central London" },
    manchester: { lat: 53.4808, lon: -2.2426, label: "Manchester" },
    birmingham: { lat: 52.4862, lon: -1.8904, label: "Birmingham" },
    edinburgh: { lat: 55.9533, lon: -3.1883, label: "Edinburgh" },
    glasgow: { lat: 55.8642, lon: -4.2518, label: "Glasgow" },
    bristol: { lat: 51.4545, lon: -2.5879, label: "Bristol" },
    leeds: { lat: 53.8008, lon: -1.5491, label: "Leeds" },
    liverpool: { lat: 53.4084, lon: -2.9916, label: "Liverpool" },
    cardiff: { lat: 51.4816, lon: -3.1791, label: "Cardiff" },
    belfast: { lat: 54.5973, lon: -5.9301, label: "Belfast" },
    newcastle: { lat: 54.9783, lon: -1.6178, label: "Newcastle upon Tyne" },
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

  const state = {
    categories: {},
    brands: [],
    compiledBrands: [],
    allBrands: [],
    digitalCategories: {},
    digitalSearch: "",
    digitalMode: "all",
    digitalCategory: "all",
    favBrandIds: new Set(),
    activeCategories: new Set(),
    redemptionFilter: "all",
    searchText: "",
    center: { lat: 52.6369, lon: -1.1398, label: "UK" },
    userGps: null,
    radiusMiles: 2.0,
    osmPlaces: [],
    customPins: [],
    pickMode: false,
    tileStyle: "clean",
    abortController: null,
  };

  let map;
  let baseTileLayer;
  let markersCluster;
  let radiusCircle;
  let userGpsMarker;
  let markerById = new Map();

  const el = {
    sidebar: document.getElementById("sidebar"),
    mobilePeekBar: document.getElementById("mobile-peek-bar"),
    peekSummary: document.getElementById("peek-summary"),
    peekStatusDot: document.getElementById("peek-status-dot"),
    peekToggleLabel: document.getElementById("peek-toggle-label"),
    mobileSearchForm: document.getElementById("mobile-search-form"),
    mobileLocationInput: document.getElementById("mobile-location-input"),
    mobileCatStrip: document.getElementById("mobile-cat-strip"),
    locationForm: document.getElementById("location-form"),
    locationInput: document.getElementById("location-input"),
    geolocateBtn: document.getElementById("geolocate-btn"),
    fabLocate: document.getElementById("fab-locate"),
    fabLayer: document.getElementById("fab-layer"),
    scanBtn: document.getElementById("scan-btn"),
    radiusSlider: document.getElementById("radius-slider"),
    radiusValue: document.getElementById("radius-value"),
    statusBar: document.getElementById("status-bar"),
    statusText: document.getElementById("status-text"),
    tabBtns: document.querySelectorAll(".tab-btn"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    badgePlaces: document.getElementById("badge-places"),
    badgeDigital: document.getElementById("badge-digital"),
    badgeCustom: document.getElementById("badge-custom"),
    digitalSearch: document.getElementById("digital-search"),
    digitalModePills: document.getElementById("digital-mode-pills"),
    digitalCatPills: document.getElementById("digital-cat-pills"),
    digitalList: document.getElementById("digital-list"),
    categoryFilters: document.getElementById("category-filters"),
    placeSearch: document.getElementById("place-search"),
    redemptionFilter: document.getElementById("redemption-filter"),
    placesList: document.getElementById("places-list"),
    pickOnMapBtn: document.getElementById("pick-on-map-btn"),
    mapBanner: document.getElementById("map-banner"),
    cancelPickBtn: document.getElementById("cancel-pick-btn"),
    customPinForm: document.getElementById("custom-pin-form"),
    pinName: document.getElementById("pin-name"),
    pinLat: document.getElementById("pin-lat"),
    pinLon: document.getElementById("pin-lon"),
    pinOffer: document.getElementById("pin-offer"),
    pinAddress: document.getElementById("pin-address"),
    customPinsList: document.getElementById("custom-pins-list"),
    importJsonInput: document.getElementById("import-json-input"),
    exportCount: document.getElementById("export-count"),
    exportLayers: document.getElementById("export-layers"),
    exportKmlBtn: document.getElementById("export-kml-btn"),
    exportGeojsonBtn: document.getElementById("export-geojson-btn"),
    exportCsvBtn: document.getElementById("export-csv-btn"),
    quickExportKml: document.getElementById("quick-export-kml"),
    scanViewportBtn: document.getElementById("scan-viewport-btn"),
  };

  function setStatus(kind, message) {
    el.statusBar.className = "status-bar" + (kind ? " " + kind : "");
    el.statusText.textContent = message;
    if (el.peekStatusDot) {
      el.peekStatusDot.className = "peek-dot" + (kind ? " " + kind : "");
    }
    if (el.peekSummary && kind === "loading") {
      el.peekSummary.textContent = message;
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatMiles(km) {
    const mi = km / MI_TO_KM;
    return mi < 0.1 ? `${Math.round(km * 1000)} m` : `${mi.toFixed(1)} mi`;
  }

  function slugify(str) {
    return String(str || "uk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
  }

  function isInsideUk(lat, lon) {
    return lat >= 49.8 && lat <= 60.9 && lon >= -8.6 && lon <= 1.9;
  }

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJsonStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore quota errors
    }
  }

  function applyBaseTileLayer(style) {
    if (baseTileLayer) baseTileLayer.remove();
    state.tileStyle = style;
    baseTileLayer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }
    ).addTo(map);
    const pane = map.getPane("tilePane");
    if (pane) {
      pane.style.filter =
        style === "clean" ? "saturate(0.65) contrast(0.95) brightness(1.04)" : "";
    }
  }

  function initMap() {
    map = L.map("map", {
      center: [54.0, -2.5],
      zoom: 6,
      zoomControl: true,
    });

    applyBaseTileLayer("clean");

    if (typeof L.markerClusterGroup === "function") {
      markersCluster = L.markerClusterGroup({
        maxClusterRadius: 42,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        iconCreateFunction(cluster) {
          const count = cluster.getChildCount();
          const size = count >= 50 ? 44 : count >= 15 ? 40 : 36;
          return L.divIcon({
            html: `<div class="blc-cluster-inner">${count}</div>`,
            className: "blc-cluster",
            iconSize: [size, size],
          });
        },
      }).addTo(map);
    } else {
      markersCluster = L.layerGroup().addTo(map);
    }

    map.on("click", (ev) => {
      if (!state.pickMode) return;
      el.pinLat.value = ev.latlng.lat.toFixed(6);
      el.pinLon.value = ev.latlng.lng.toFixed(6);
      setPickMode(false);
      el.sidebar.classList.remove("collapsed");
      el.pinName.focus();
      setStatus("ok", "Location captured — enter business name & offer, then save.");
    });
  }

  function setPickMode(enabled) {
    state.pickMode = enabled;
    el.mapBanner.classList.toggle("hidden", !enabled);
    el.pickOnMapBtn.classList.toggle("active", enabled);
    if (enabled && window.innerWidth <= 860) {
      el.sidebar.classList.add("collapsed");
    }
    if (map) {
      map.getContainer().style.cursor = enabled ? "crosshair" : "";
    }
  }

  async function loadBrandCatalog() {
    let data = window.__EMBEDDED_BRANDS__ || null;
    if (!data) {
      const candidatePaths = ["../data/brands.json", "./data/brands.json", "/data/brands.json"];
      for (const path of candidatePaths) {
        try {
          const res = await fetch(path);
          if (res.ok) {
            data = await res.json();
            break;
          }
        } catch {
          // Try next
        }
      }
    }
    if (!data) throw new Error("Could not load brands.json dataset.");

    state.categories = data.metadata.categories;
    state.brands = [...data.brands];
    const savedExtra = loadJsonStorage(EXTRA_BRANDS_KEY, []);
    if (Array.isArray(savedExtra)) {
      for (const b of savedExtra) {
        if (b && b.id && !state.brands.some((x) => x.id === b.id)) {
          state.brands.push(b);
        }
      }
    }
    state.compiledBrands = state.brands.map((b) => ({
      ...b,
      regex: new RegExp(b.osmRegex, "i"),
    }));
    state.activeCategories = new Set(Object.keys(state.categories));

    // Load unified physical + digital directory (all 629 public BLC brands)
    let allData = window.__EMBEDDED_ALL_BRANDS__ || null;
    if (!allData) {
      for (const path of ["../data/all-brands.json", "./data/all-brands.json", "/data/all-brands.json"]) {
        try {
          const res = await fetch(path);
          if (res.ok) {
            allData = await res.json();
            break;
          }
        } catch {
          // Try next
        }
      }
    }
    if (allData && Array.isArray(allData.brands)) {
      state.allBrands = allData.brands;
      state.digitalCategories = (allData.metadata && allData.metadata.digitalCategories) || {};
    } else {
      state.allBrands = state.brands.map((b) => ({
        name: b.name,
        id: b.id,
        mode: "both",
        physCategory: b.category,
        digitalCategory: "fashion-online",
        offer: b.offer,
        blcUrl: b.blcUrl,
      }));
    }
    const savedFavs = loadJsonStorage(FAV_BRANDS_KEY, []);
    state.favBrandIds = new Set(Array.isArray(savedFavs) ? savedFavs : []);
  }

  async function reverseGeocodeUkPostcode(lat, lon) {
    try {
      const res = await fetch(
        `https://api.postcodes.io/postcodes?lon=${lon.toFixed(5)}&lat=${lat.toFixed(5)}&limit=1`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.result && json.result.length) {
          const r = json.result[0];
          return r.admin_district
            ? `${r.postcode} (${r.admin_district})`
            : r.postcode;
        }
      }
    } catch {
      // Fall back to generic label
    }
    return "My Location";
  }

  async function detectIpLocationUk() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch("https://get.geojs.io/v1/ip/geo.json", { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      const g = await res.json();
      const lat = Number(g.latitude);
      const lon = Number(g.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon) && isInsideUk(lat, lon)) {
        return { lat, lon, label: g.city || g.region || "Near You" };
      }
    } catch {
      // Ignore IP lookup failure
    }
    return null;
  }

  function requestBrowserGps(timeoutMs = 7000) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation unavailable"));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          }),
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
      );
    });
  }

  async function resolveUkLocation(rawQuery) {
    const query = rawQuery.trim();
    if (!query) throw new Error("Enter a UK postcode or town.");

    const preset = UK_CITY_PRESETS[query.toLowerCase()];
    if (preset) return preset;

    const cleaned = query.replace(/\s+/g, "");
    if (/^[a-z]{1,2}\d[a-z\d]?\d[a-z]{2}$/i.test(cleaned)) {
      const res = await fetch(
        `https://api.postcodes.io/postcodes/${encodeURIComponent(cleaned)}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.result) {
          return {
            lat: json.result.latitude,
            lon: json.result.longitude,
            label: json.result.postcode,
          };
        }
      }
    }

    if (/^[a-z]{1,2}\d[a-z\d]?$/i.test(cleaned)) {
      const res = await fetch(
        `https://api.postcodes.io/outcodes/${encodeURIComponent(cleaned)}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.result) {
          return {
            lat: json.result.latitude,
            lon: json.result.longitude,
            label: json.result.outcode,
          };
        }
      }
    }

    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&limit=1&q=${encodeURIComponent(
      query
    )}`;
    const nomRes = await fetch(nomUrl, { headers: { Accept: "application/json" } });
    if (nomRes.ok) {
      const hits = await nomRes.json();
      if (hits && hits.length > 0) {
        return {
          lat: Number(hits[0].lat),
          lon: Number(hits[0].lon),
          label: hits[0].display_name.split(",")[0],
        };
      }
    }

    throw new Error(`Could not find UK location "${query}". Try a postcode like M1 1AE.`);
  }

  function buildOverpassQuery(lat, lon, radiusMeters) {
    const combinedPattern = state.brands.map((b) => `(${b.osmRegex})`).join("|");
    return `[out:json][timeout:25];
(
  node(around:${Math.round(radiusMeters)},${lat.toFixed(5)},${lon.toFixed(5)})["name"~"${combinedPattern}",i];
  way(around:${Math.round(radiusMeters)},${lat.toFixed(5)},${lon.toFixed(5)})["name"~"${combinedPattern}",i];
  node(around:${Math.round(radiusMeters)},${lat.toFixed(5)},${lon.toFixed(5)})["brand"~"${combinedPattern}",i];
  way(around:${Math.round(radiusMeters)},${lat.toFixed(5)},${lon.toFixed(5)})["brand"~"${combinedPattern}",i];
);
out center tags;`;
  }

  function isLikelyBusinessPoi(tags) {
    if (!tags) return false;
    if (tags.highway || tags.public_transport || tags.railway || tags.route || tags.waterway) {
      return false;
    }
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

  function formatOsmAddress(tags) {
    if (!tags) return "";
    const parts = [
      [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "),
      tags["addr:suburb"] || tags["addr:city"] || tags["addr:town"],
      tags["addr:postcode"],
    ].filter(Boolean);
    return parts.join(", ");
  }

  function matchBrand(tags) {
    const candidates = [tags.brand, tags.name, tags.operator].filter(Boolean);
    for (const candidate of candidates) {
      for (const brand of state.compiledBrands) {
        if (brand.regex.test(candidate.trim())) {
          return brand;
        }
      }
    }
    return null;
  }

  function processOverpassElements(elements, centerLat, centerLon) {
    const matched = [];
    for (const item of elements || []) {
      const tags = item.tags || {};
      if (!isLikelyBusinessPoi(tags)) continue;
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

      const address = formatOsmAddress(tags);
      const distKm = haversineKm(centerLat, centerLon, lat, lon);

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
        distanceKm: distKm,
        source: "openstreetmap",
        richness: (address ? 2 : 0) + (tags.opening_hours ? 1 : 0) + (tags.website ? 1 : 0),
      });
    }

    matched.sort((a, b) => b.richness - a.richness || a.distanceKm - b.distanceKm);
    const deduped = [];
    for (const place of matched) {
      const duplicate = deduped.some(
        (existing) =>
          existing.brandId === place.brandId &&
          haversineKm(existing.lat, existing.lon, place.lat, place.lon) < 0.065
      );
      if (!duplicate) deduped.push(place);
    }

    deduped.sort((a, b) => a.distanceKm - b.distanceKm);
    return deduped;
  }

  async function fetchOverpassWithFailover(query, signal) {
    let lastError = null;
    for (let i = 0; i < OVERPASS_MIRRORS.length; i++) {
      const endpoint = OVERPASS_MIRRORS[i];
      setStatus("loading", `Scanning UK BLC stores nearby...`);
      try {
        const body = new URLSearchParams({ data: query });
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
          signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith("{")) throw new Error("Overpass server busy");
        return JSON.parse(text);
      } catch (err) {
        if (err.name === "AbortError") throw err;
        lastError = err;
      }
    }
    throw lastError || new Error("All OpenStreetMap mirrors failed.");
  }

  function getAllPlaces() {
    const customMapped = state.customPins.map((pin) => ({
      ...pin,
      category: "custom",
      subcategory: "Local Independent",
      redemption: "custom",
      brandName: pin.name,
      displayName: pin.name,
      blcUrl: "https://www.bluelightcard.co.uk/en/local-offers",
      distanceKm: haversineKm(state.center.lat, state.center.lon, pin.lat, pin.lon),
      source: "custom",
    }));
    return [...state.osmPlaces, ...customMapped];
  }

  function getVisiblePlaces() {
    const q = state.searchText.trim().toLowerCase();
    return getAllPlaces().filter((p) => {
      if (!state.activeCategories.has(p.category)) return false;
      if (state.redemptionFilter !== "all" && p.redemption !== state.redemptionFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.displayName} ${p.brandName} ${p.offer} ${p.address} ${p.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderCategoryPillsInto(container, counts) {
    if (!container) return;
    container.innerHTML = Object.entries(state.categories)
      .map(([key, meta]) => {
        const active = state.activeCategories.has(key);
        return `<button type="button" class="cat-pill ${active ? "" : "off"}" data-cat="${escapeHtml(
          key
        )}" aria-pressed="${active}">
          <span class="swatch" style="background:${escapeHtml(meta.color)}"></span>
          <span>${escapeHtml(meta.shortLabel || meta.label)}</span>
          <span class="cat-count">${counts[key] || 0}</span>
        </button>`;
      })
      .join("");

    container.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.cat;
        if (state.activeCategories.has(key)) state.activeCategories.delete(key);
        else state.activeCategories.add(key);
        renderAll();
      });
    });
  }

  function renderCategoryPills() {
    const all = getAllPlaces();
    const counts = {};
    for (const key of Object.keys(state.categories)) counts[key] = 0;
    for (const p of all) counts[p.category] = (counts[p.category] || 0) + 1;
    renderCategoryPillsInto(el.categoryFilters, counts);
    renderCategoryPillsInto(el.mobileCatStrip, counts);
  }

  function buildPopupHtml(p) {
    const cat = state.categories[p.category] || { label: p.category, color: "#1D4ED8" };
    const redLabel =
      window.BlcExporter.REDEMPTION_LABELS[p.redemption] || p.redemption || "";
    const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(
      6
    )},${p.lon.toFixed(6)}`;
    return `<div class="popup-body">
      <span class="popup-cat" style="background:${escapeHtml(cat.color)}">${escapeHtml(
      cat.shortLabel || cat.label
    )}</span>
      <h3 class="popup-title">${escapeHtml(p.displayName)}</h3>
      <p class="popup-offer">${escapeHtml(p.offer)}</p>
      <p class="popup-addr">
        <strong>How to use:</strong> ${escapeHtml(redLabel)} · ${formatMiles(p.distanceKm)}
        ${p.address ? `<br />${escapeHtml(p.address)}` : ""}
        ${p.openingHours ? `<br />Hours: ${escapeHtml(p.openingHours)}` : ""}
      </p>
      <div class="popup-links">
        <a class="popup-btn secondary" href="${escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">Directions</a>
        ${
          p.blcUrl
            ? `<a class="popup-btn primary" href="${escapeHtml(
                p.blcUrl
              )}" target="_blank" rel="noopener noreferrer">Open in BLC &rarr;</a>`
            : ""
        }
      </div>
    </div>`;
  }

  function renderMapMarkers(visible) {
    markersCluster.clearLayers();
    markerById.clear();

    if (radiusCircle) radiusCircle.remove();
    if (userGpsMarker) userGpsMarker.remove();

    radiusCircle = L.circle([state.center.lat, state.center.lon], {
      radius: state.radiusMiles * MI_TO_KM * 1000,
      color: "#134074",
      weight: 1.5,
      dashArray: "6 5",
      fillColor: "#2563eb",
      fillOpacity: 0.05,
    }).addTo(map);

    if (state.userGps) {
      userGpsMarker = L.marker([state.userGps.lat, state.userGps.lon], {
        icon: L.divIcon({
          className: "",
          html: '<div class="user-gps-dot"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
        zIndexOffset: 1000,
      })
        .bindTooltip("You are here", { direction: "top" })
        .addTo(map);
    }

    const markers = [];
    for (const p of visible) {
      const cat = state.categories[p.category] || { color: "#1D4ED8" };
      const initial = (p.brandName || p.name || "?").charAt(0).toUpperCase();
      const icon = L.divIcon({
        className: "",
        html: `<div class="blc-marker-pin" style="background:${escapeHtml(
          cat.color
        )}">${escapeHtml(initial)}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -13],
      });

      const marker = L.marker([p.lat, p.lon], { icon }).bindPopup(
        buildPopupHtml(p),
        { maxWidth: 280 }
      );
      markerById.set(p.id, marker);
      markers.push(marker);
    }

    if (typeof markersCluster.addLayers === "function") {
      markersCluster.addLayers(markers);
    } else {
      markers.forEach((m) => m.addTo(markersCluster));
    }
  }

  function renderPlacesList(visible) {
    el.badgePlaces.textContent = String(visible.length);
    el.badgeCustom.textContent = String(state.customPins.length);
    if (el.peekSummary) {
      el.peekSummary.textContent = `${visible.length} BLC deals near ${state.center.label}`;
    }

    if (!visible.length) {
      el.placesList.innerHTML = `<div class="empty-state">
        <p class="empty-title">No matching BLC branches</p>
        <p class="empty-copy">Try increasing the radius slider, enabling more categories, or panning to a town centre and tapping "Search this area".</p>
      </div>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    visible.slice(0, 350).forEach((p) => {
      const cat = state.categories[p.category] || { color: "#1D4ED8", shortLabel: p.category };
      const redLabel =
        window.BlcExporter.REDEMPTION_LABELS[p.redemption] || p.redemption || "";
      const card = document.createElement("article");
      card.className = "place-card";
      card.innerHTML = `
        <div class="place-top">
          <div class="place-name-wrap">
            <span class="place-dot" style="background:${escapeHtml(cat.color)}"></span>
            <h3 class="place-name">${escapeHtml(p.displayName)}</h3>
          </div>
          <span class="place-dist">${formatMiles(p.distanceKm)}</span>
        </div>
        <p class="place-offer">${escapeHtml(p.offer)}</p>
        <div class="place-meta">
          <span class="redemption-tag">${escapeHtml(redLabel)}</span>
          <span>${escapeHtml(p.address || p.subcategory || "")}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        if (window.innerWidth <= 860) {
          el.sidebar.classList.add("collapsed");
          updatePeekToggleText();
        }
        const marker = markerById.get(p.id);
        if (marker && typeof markersCluster.zoomToShowLayer === "function") {
          markersCluster.zoomToShowLayer(marker, () => {
            map.setView([p.lat, p.lon], Math.max(map.getZoom(), 16));
            marker.openPopup();
          });
        } else {
          map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 16), { duration: 0.45 });
          if (marker) marker.openPopup();
        }
      });
      fragment.appendChild(card);
    });

    el.placesList.innerHTML = "";
    el.placesList.appendChild(fragment);
  }

  function renderCustomPinsList() {
    if (!state.customPins.length) {
      el.customPinsList.innerHTML = `<p class="empty-copy" style="padding:6px 0;">No local pins saved yet.</p>`;
      return;
    }

    el.customPinsList.innerHTML = state.customPins
      .map(
        (pin) => `<div class="place-card" data-pin-id="${escapeHtml(pin.id)}">
          <div class="place-top">
            <div class="place-name-wrap">
              <span class="place-dot" style="background:#BE185D"></span>
              <h3 class="place-name">${escapeHtml(pin.name)}</h3>
            </div>
            <button type="button" class="delete-pin-btn" data-delete-id="${escapeHtml(
              pin.id
            )}">Remove</button>
          </div>
          <p class="place-offer">${escapeHtml(pin.offer)}</p>
          <div class="place-meta">
            <span>${escapeHtml(pin.address || `${pin.lat.toFixed(4)}, ${pin.lon.toFixed(4)}`)}</span>
          </div>
        </div>`
      )
      .join("");

    el.customPinsList.querySelectorAll(".delete-pin-btn").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        state.customPins = state.customPins.filter((p) => p.id !== btn.dataset.deleteId);
        saveJsonStorage(CUSTOM_PINS_KEY, state.customPins);
        renderAll();
      });
    });

    el.customPinsList.querySelectorAll(".place-card").forEach((card) => {
      card.addEventListener("click", () => {
        const pin = state.customPins.find((p) => p.id === card.dataset.pinId);
        if (!pin) return;
        if (window.innerWidth <= 860) {
          el.sidebar.classList.add("collapsed");
          updatePeekToggleText();
        }
        map.flyTo([pin.lat, pin.lon], 16, { duration: 0.45 });
        const marker = markerById.get(pin.id);
        if (marker) marker.openPopup();
      });
    });
  }

  function renderExportSummary(visible) {
    el.exportCount.textContent = String(visible.length);
    el.exportLayers.textContent = String(new Set(visible.map((p) => p.category)).size);
    const disabled = visible.length === 0;
    el.exportKmlBtn.disabled = disabled;
    el.exportGeojsonBtn.disabled = disabled;
    el.exportCsvBtn.disabled = disabled;
    if (el.quickExportKml) el.quickExportKml.disabled = disabled;
  }

  function switchToTab(target) {
    el.tabBtns.forEach((b) => {
      const isTarget = b.dataset.tab === target;
      b.classList.toggle("active", isTarget);
      b.setAttribute("aria-selected", String(isTarget));
    });
    el.tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${target}`);
    });
  }

  function renderDigitalCatalog() {
    if (!el.digitalList) return;

    // Count nearby physical branches per brandId so users see live nearby counts right in the directory
    const nearbyCounts = new Map();
    for (const p of state.osmPlaces) {
      nearbyCounts.set(p.brandId, (nearbyCounts.get(p.brandId) || 0) + 1);
    }

    if (el.digitalCatPills) {
      const entries = [
        ["all", { label: "All categories", color: "#0b2545" }],
        ...Object.entries(state.digitalCategories),
      ];
      el.digitalCatPills.innerHTML = entries
        .map(([k, meta]) => {
          const active = state.digitalCategory === k;
          return `<button type="button" class="cat-pill ${active ? "" : "off"}" data-dcat="${escapeHtml(
            k
          )}"><span class="swatch" style="background:${escapeHtml(meta.color)}"></span><span>${escapeHtml(
            meta.label
          )}</span></button>`;
        })
        .join("");
      el.digitalCatPills.querySelectorAll(".cat-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.digitalCategory = btn.dataset.dcat;
          renderDigitalCatalog();
        });
      });
    }

    const q = state.digitalSearch.trim().toLowerCase();
    const filtered = state.allBrands.filter((b) => {
      if (state.digitalMode === "digital" && b.mode !== "digital") return false;
      if (state.digitalMode === "physical" && b.mode === "digital") return false;
      if (state.digitalMode === "favs" && !state.favBrandIds.has(b.id)) return false;
      if (state.digitalCategory !== "all" && b.digitalCategory !== state.digitalCategory) {
        return false;
      }
      if (q && !`${b.name} ${b.offer}`.toLowerCase().includes(q)) return false;
      return true;
    });

    // Sort favourites first, then brands with nearby physical stores, then A-Z
    filtered.sort((a, b) => {
      const fa = state.favBrandIds.has(a.id) ? 0 : 1;
      const fb = state.favBrandIds.has(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      const na = nearbyCounts.get(a.id) || 0;
      const nb = nearbyCounts.get(b.id) || 0;
      if (na !== nb) return nb - na;
      return a.name.localeCompare(b.name);
    });

    if (el.badgeDigital) {
      el.badgeDigital.textContent = String(filtered.length);
    }

    if (!filtered.length) {
      el.digitalList.innerHTML = `<div class="empty-state">
        <p class="empty-title">No matching Blue Light Card brands</p>
        <p class="empty-copy">Try clearing your search or switching back to "All".</p>
      </div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.slice(0, 220).forEach((b) => {
      const catMeta = state.digitalCategories[b.digitalCategory] || {
        label: "Blue Light Card",
        color: "#1D4ED8",
      };
      const isFav = state.favBrandIds.has(b.id);
      const nearCount = nearbyCounts.get(b.id) || 0;
      const badgeLabel =
        b.mode === "digital"
          ? "Online"
          : nearCount > 0
          ? `In-store (${nearCount} nearby)`
          : "In-store & Online";

      const card = document.createElement("article");
      card.className = "place-card";
      card.style.cursor = "default";
      card.innerHTML = `
        <div class="place-top">
          <div class="place-name-wrap">
            <span class="place-dot" style="background:${escapeHtml(catMeta.color)}"></span>
            <h3 class="place-name">${escapeHtml(b.name)}</h3>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mode-badge ${b.mode === "digital" ? "digital" : ""}">${escapeHtml(
        badgeLabel
      )}</span>
            <button type="button" class="fav-btn ${isFav ? "saved" : ""}" data-fav-id="${escapeHtml(
        b.id
      )}" title="Save favourite" aria-label="Save ${escapeHtml(b.name)}">&#9733;</button>
          </div>
        </div>
        <p class="place-offer">${escapeHtml(b.offer)}</p>
        <div class="digital-actions">
          <a class="mini-btn primary" href="${escapeHtml(
            b.blcUrl || "https://www.bluelightcard.co.uk/en/our-brands"
          )}" target="_blank" rel="noopener noreferrer">Open in BLC &rarr;</a>
          ${
            nearCount > 0
              ? `<button type="button" class="mini-btn show-on-map-btn" data-brand-name="${escapeHtml(
                  b.name
                )}">Show ${nearCount} on map</button>`
              : ""
          }
        </div>
      `;

      const favBtn = card.querySelector(".fav-btn");
      favBtn.addEventListener("click", () => {
        if (state.favBrandIds.has(b.id)) state.favBrandIds.delete(b.id);
        else state.favBrandIds.add(b.id);
        saveJsonStorage(FAV_BRANDS_KEY, [...state.favBrandIds]);
        renderDigitalCatalog();
      });

      const showBtn = card.querySelector(".show-on-map-btn");
      if (showBtn) {
        showBtn.addEventListener("click", () => {
          state.searchText = b.name;
          el.placeSearch.value = b.name;
          state.activeCategories = new Set(Object.keys(state.categories));
          switchToTab("places");
          renderAll();
          if (window.innerWidth <= 860) {
            el.sidebar.classList.add("collapsed");
            updatePeekToggleText();
          }
        });
      }

      frag.appendChild(card);
    });

    el.digitalList.innerHTML = "";
    el.digitalList.appendChild(frag);
  }

  function renderAll() {
    const visible = getVisiblePlaces();
    renderCategoryPills();
    renderMapMarkers(visible);
    renderPlacesList(visible);
    renderDigitalCatalog();
    renderCustomPinsList();
    renderExportSummary(visible);
  }

  function updatePeekToggleText() {
    if (!el.peekToggleLabel) return;
    const collapsed = el.sidebar.classList.contains("collapsed");
    el.peekToggleLabel.textContent = collapsed ? "Show list & export" : "Back to map";
  }

  async function scanCoordinates(lat, lon, label) {
    if (state.abortController) state.abortController.abort();
    state.abortController = new AbortController();
    state.center = { lat, lon, label };
    saveJsonStorage(LAST_LOC_KEY, state.center);

    el.locationInput.value = label;
    if (el.mobileLocationInput) el.mobileLocationInput.value = label;
    el.scanBtn.disabled = true;

    const zoom =
      state.radiusMiles <= 1.5
        ? 14
        : state.radiusMiles <= 3.5
        ? 13
        : state.radiusMiles <= 6
        ? 12
        : 11;
    map.setView([lat, lon], zoom);

    try {
      const radiusMeters = state.radiusMiles * MI_TO_KM * 1000;
      const query = buildOverpassQuery(lat, lon, radiusMeters);
      const data = await fetchOverpassWithFailover(query, state.abortController.signal);
      state.osmPlaces = processOverpassElements(data.elements, lat, lon);
      renderAll();
      setStatus(
        "ok",
        `Found ${state.osmPlaces.length} BLC branches within ${state.radiusMiles.toFixed(
          1
        )} mi of ${label}.`
      );
    } catch (err) {
      if (err.name === "AbortError") return;
      setStatus("error", `Scan failed: ${err.message}. Try a smaller radius or retry.`);
    } finally {
      el.scanBtn.disabled = false;
    }
  }

  async function handleLocationSearch(queryText) {
    setStatus("loading", `Finding "${queryText}"...`);
    el.scanBtn.disabled = true;
    try {
      const loc = await resolveUkLocation(queryText);
      await scanCoordinates(loc.lat, loc.lon, loc.label);
    } catch (err) {
      setStatus("error", err.message);
      el.scanBtn.disabled = false;
    }
  }

  async function locateAndScanUser(isStartup = false) {
    setStatus("loading", "Getting your live GPS location...");
    try {
      const gps = await requestBrowserGps(isStartup ? 5500 : 10000);
      state.userGps = gps;
      const label = await reverseGeocodeUkPostcode(gps.lat, gps.lon);
      await scanCoordinates(gps.lat, gps.lon, label);
      return true;
    } catch {
      if (!isStartup) {
        setStatus("error", "GPS permission blocked — type your UK postcode above instead.");
      }
      return false;
    }
  }

  function handleExport(format) {
    const visible = getVisiblePlaces();
    if (!visible.length) return;
    const areaSlug = slugify(state.center.label);
    const title = `Blue Light Card — ${state.center.label} (${state.radiusMiles}mi)`;

    if (format === "kml") {
      const kml = window.BlcExporter.buildKml(visible, state.categories, { title });
      window.BlcExporter.triggerDownload(
        kml,
        `bluelight-discounts-${areaSlug}.kml`,
        "application/vnd.google-earth.kml+xml;charset=utf-8"
      );
      setStatus("ok", `Exported ${visible.length} pins to bluelight-discounts-${areaSlug}.kml`);
    } else if (format === "geojson") {
      const geojson = window.BlcExporter.buildGeoJson(visible, state.categories, {
        title,
        area: state.center.label,
      });
      window.BlcExporter.triggerDownload(
        geojson,
        `bluelight-discounts-${areaSlug}.geojson`,
        "application/geo+json;charset=utf-8"
      );
      setStatus("ok", `Exported ${visible.length} pins to GeoJSON.`);
    } else if (format === "csv") {
      const csv = window.BlcExporter.buildCsv(visible, state.categories);
      window.BlcExporter.triggerDownload(
        csv,
        `bluelight-discounts-${areaSlug}.csv`,
        "text/csv;charset=utf-8"
      );
      setStatus("ok", `Exported ${visible.length} pins to CSV.`);
    }
  }

  function bindEvents() {
    el.locationForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      handleLocationSearch(el.locationInput.value);
    });

    if (el.mobileSearchForm) {
      el.mobileSearchForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        el.mobileLocationInput.blur();
        handleLocationSearch(el.mobileLocationInput.value);
      });
    }

    el.radiusSlider.addEventListener("input", () => {
      state.radiusMiles = Number(el.radiusSlider.value);
      el.radiusValue.textContent = `${state.radiusMiles.toFixed(1)} mi`;
    });

    el.radiusSlider.addEventListener("change", () => {
      scanCoordinates(state.center.lat, state.center.lon, state.center.label);
    });

    el.geolocateBtn.addEventListener("click", () => locateAndScanUser(false));
    el.fabLocate.addEventListener("click", () => locateAndScanUser(false));

    el.fabLayer.addEventListener("click", () => {
      applyBaseTileLayer(state.tileStyle === "clean" ? "osm" : "clean");
    });

    el.scanViewportBtn.addEventListener("click", () => {
      const c = map.getCenter();
      reverseGeocodeUkPostcode(c.lat, c.lng).then((label) =>
        scanCoordinates(c.lat, c.lng, label)
      );
    });

    if (el.mobilePeekBar) {
      el.mobilePeekBar.addEventListener("click", () => {
        el.sidebar.classList.toggle("collapsed");
        updatePeekToggleText();
      });
    }

    el.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => switchToTab(btn.dataset.tab));
    });

    if (el.digitalSearch) {
      el.digitalSearch.addEventListener("input", () => {
        state.digitalSearch = el.digitalSearch.value;
        renderDigitalCatalog();
      });
    }

    if (el.digitalModePills) {
      el.digitalModePills.querySelectorAll(".mode-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
          state.digitalMode = pill.dataset.mode;
          el.digitalModePills.querySelectorAll(".mode-pill").forEach((p) => {
            p.classList.toggle("active", p === pill);
          });
          renderDigitalCatalog();
        });
      });
    }

    el.placeSearch.addEventListener("input", () => {
      state.searchText = el.placeSearch.value;
      renderAll();
    });

    el.redemptionFilter.addEventListener("change", () => {
      state.redemptionFilter = el.redemptionFilter.value;
      renderAll();
    });

    el.pickOnMapBtn.addEventListener("click", () => setPickMode(!state.pickMode));
    el.cancelPickBtn.addEventListener("click", () => setPickMode(false));

    const bulkForm = document.getElementById("bulk-paste-form");
    const bulkInput = document.getElementById("bulk-paste-input");
    const bulkBtn = document.getElementById("bulk-import-btn");
    if (bulkForm && bulkInput) {
      bulkForm.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const lines = bulkInput.value
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (!lines.length) return;
        if (bulkBtn) bulkBtn.disabled = true;
        let added = 0;
        let failed = 0;
        for (let i = 0; i < lines.length; i++) {
          const parts = lines[i].split(/\s*[|,]\s*/);
          const name = parts[0] || "";
          const locQuery = parts[1] || "";
          const offer = parts.slice(2).join(", ") || "Local Blue Light Card offer";
          if (!name || !locQuery) {
            failed++;
            continue;
          }
          setStatus("loading", `Geocoding ${i + 1}/${lines.length}: ${name}...`);
          try {
            const loc = await resolveUkLocation(locQuery);
            state.customPins.unshift({
              id: `custom-${Date.now()}-${i}`,
              name,
              lat: loc.lat,
              lon: loc.lon,
              offer,
              address: loc.label,
            });
            added++;
          } catch {
            failed++;
          }
        }
        saveJsonStorage(CUSTOM_PINS_KEY, state.customPins);
        state.activeCategories.add("custom");
        bulkInput.value = "";
        if (bulkBtn) bulkBtn.disabled = false;
        renderAll();
        setStatus(
          added > 0 ? "ok" : "error",
          `Imported ${added} local pin${added === 1 ? "" : "s"}${failed ? ` (${failed} failed)` : ""}.`
        );
      });
    }

    const extraBrandForm = document.getElementById("custom-brand-form");
    if (extraBrandForm) {
      extraBrandForm.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const nameEl = document.getElementById("extra-brand-name");
        const offerEl = document.getElementById("extra-brand-offer");
        const brandName = nameEl.value.trim();
        const offer = offerEl.value.trim();
        if (!brandName) return;
        const escaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, "");
        const newBrand = {
          id: "extra-" + slugify(brandName),
          name: brandName,
          category: "retail",
          subcategory: "Custom Added Chain",
          redemption: "in-store",
          offer: offer || "Blue Light Card member discount",
          osmRegex: `^${escaped}`,
          blcUrl: "https://www.bluelightcard.co.uk/en/our-brands",
        };
        const saved = loadJsonStorage(EXTRA_BRANDS_KEY, []).filter((x) => x.id !== newBrand.id);
        saved.push(newBrand);
        saveJsonStorage(EXTRA_BRANDS_KEY, saved);
        if (!state.brands.some((x) => x.id === newBrand.id)) {
          state.brands.push(newBrand);
          state.compiledBrands.push({ ...newBrand, regex: new RegExp(newBrand.osmRegex, "i") });
        }
        nameEl.value = "";
        offerEl.value = "";
        setStatus("ok", `Added "${brandName}" — re-scanning ${state.center.label}...`);
        await scanCoordinates(state.center.lat, state.center.lon, state.center.label);
      });
    }

    el.customPinForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const lat = Number(el.pinLat.value);
      const lon = Number(el.pinLon.value);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        setStatus("error", "Please enter valid latitude and longitude.");
        return;
      }
      const pin = {
        id: `custom-${Date.now()}`,
        name: el.pinName.value.trim(),
        lat,
        lon,
        offer: el.pinOffer.value.trim(),
        address: el.pinAddress.value.trim(),
      };
      state.customPins.unshift(pin);
      saveJsonStorage(CUSTOM_PINS_KEY, state.customPins);
      el.customPinForm.reset();
      state.activeCategories.add("custom");
      renderAll();
      map.flyTo([pin.lat, pin.lon], 16, { duration: 0.45 });
      setStatus("ok", `Saved local pin "${pin.name}".`);
    });

    el.importJsonInput.addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        const items = JSON.parse(await file.text());
        if (!Array.isArray(items)) throw new Error("JSON must be an array of pins.");
        let added = 0;
        for (const item of items) {
          if (item && item.name && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon))) {
            state.customPins.push({
              id: `custom-${Date.now()}-${added}`,
              name: String(item.name),
              lat: Number(item.lat),
              lon: Number(item.lon),
              offer: String(item.offer || "Local Blue Light Card offer"),
              address: String(item.address || ""),
            });
            added++;
          }
        }
        saveJsonStorage(CUSTOM_PINS_KEY, state.customPins);
        renderAll();
        setStatus("ok", `Imported ${added} local BLC pins.`);
      } catch (err) {
        setStatus("error", `Import failed: ${err.message}`);
      } finally {
        ev.target.value = "";
      }
    });

    el.exportKmlBtn.addEventListener("click", () => handleExport("kml"));
    if (el.quickExportKml) el.quickExportKml.addEventListener("click", () => handleExport("kml"));
    el.exportGeojsonBtn.addEventListener("click", () => handleExport("geojson"));
    el.exportCsvBtn.addEventListener("click", () => handleExport("csv"));
  }

  async function boot() {
    initMap();
    state.customPins = loadJsonStorage(CUSTOM_PINS_KEY, []);
    bindEvents();
    updatePeekToggleText();
    try {
      await loadBrandCatalog();
      renderAll();

      // 1. Try live browser GPS first (defaults to the user's real location!)
      const gotGps = await locateAndScanUser(true);
      if (gotGps) return;

      // 2. Fall back to last saved location on this device
      const lastLoc = loadJsonStorage(LAST_LOC_KEY, null);
      if (lastLoc && Number.isFinite(lastLoc.lat) && Number.isFinite(lastLoc.lon)) {
        await scanCoordinates(lastLoc.lat, lastLoc.lon, lastLoc.label || "Saved Area");
        return;
      }

      // 3. Fall back to approximate UK IP location (no hardcoded London!)
      setStatus("loading", "Detecting your UK area...");
      const ipLoc = await detectIpLocationUk();
      if (ipLoc) {
        await scanCoordinates(ipLoc.lat, ipLoc.lon, ipLoc.label);
        return;
      }

      // 4. Final neutral UK view inviting postcode or GPS tap
      setStatus("ok", "Tap the GPS target button or enter your UK postcode to scan deals near you.");
      if (el.peekSummary) el.peekSummary.textContent = "Enter UK postcode or tap GPS";
    } catch (err) {
      setStatus("error", err.message);
    }
  }

  boot();
})();
