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

  const state = {
    categories: {},
    brands: [],
    compiledBrands: [],
    activeCategories: new Set(),
    redemptionFilter: "all",
    searchText: "",
    center: { lat: 51.5014, lon: -0.1419, label: "SW1A 1AA" },
    radiusKm: 2.5,
    osmPlaces: [],
    customPins: [],
    pickMode: false,
    abortController: null,
  };

  let map;
  let markersLayer;
  let radiusCircle;
  let centerMarker;
  let markerById = new Map();

  // DOM refs
  const el = {
    sidebar: document.getElementById("sidebar"),
    mobileSheetToggle: document.getElementById("mobile-sheet-toggle"),
    locationForm: document.getElementById("location-form"),
    locationInput: document.getElementById("location-input"),
    geolocateBtn: document.getElementById("geolocate-btn"),
    scanBtn: document.getElementById("scan-btn"),
    radiusSlider: document.getElementById("radius-slider"),
    radiusValue: document.getElementById("radius-value"),
    statusBar: document.getElementById("status-bar"),
    statusText: document.getElementById("status-text"),
    tabBtns: document.querySelectorAll(".tab-btn"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    badgePlaces: document.getElementById("badge-places"),
    badgeCustom: document.getElementById("badge-custom"),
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

  function slugify(str) {
    return String(str || "uk")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
  }

  function loadCustomPins() {
    try {
      const raw = localStorage.getItem(CUSTOM_PINS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCustomPins() {
    try {
      localStorage.setItem(CUSTOM_PINS_KEY, JSON.stringify(state.customPins));
    } catch {
      // Ignore storage quota errors
    }
  }

  function initMap() {
    map = L.map("map", {
      center: [state.center.lat, state.center.lon],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    map.on("click", (ev) => {
      if (!state.pickMode) return;
      el.pinLat.value = ev.latlng.lat.toFixed(6);
      el.pinLon.value = ev.latlng.lng.toFixed(6);
      setPickMode(false);
      el.pinName.focus();
      setStatus("ok", "Coordinates captured from map — enter business details and save.");
    });
  }

  function setPickMode(enabled) {
    state.pickMode = enabled;
    el.mapBanner.classList.toggle("hidden", !enabled);
    el.pickOnMapBtn.classList.toggle("active", enabled);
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
          // Try next path
        }
      }
    }
    if (!data) {
      throw new Error("Could not load brands.json dataset.");
    }

    state.categories = data.metadata.categories;
    state.brands = [...data.brands];
    const savedExtra = loadExtraBrands();
    for (const b of savedExtra) {
      if (!state.brands.some((x) => x.id === b.id)) state.brands.push(b);
    }
    state.compiledBrands = state.brands.map((b) => ({
      ...b,
      regex: new RegExp(b.osmRegex, "i"),
    }));
    state.activeCategories = new Set(Object.keys(state.categories));
  }

  function loadExtraBrands() {
    try {
      const raw = localStorage.getItem("blc_map_extra_brands_v1");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveExtraBrands(list) {
    try {
      localStorage.setItem("blc_map_extra_brands_v1", JSON.stringify(list));
    } catch {
      // Ignore storage errors
    }
  }

  async function resolveUkLocation(rawQuery) {
    const query = rawQuery.trim();
    if (!query) throw new Error("Enter a UK postcode or city.");

    const preset = UK_CITY_PRESETS[query.toLowerCase()];
    if (preset) return preset;

    // Try full UK postcode via postcodes.io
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

    // Try UK outcode (e.g. M1, SW1A, EH1)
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

    // Fallback to OpenStreetMap Nominatim restricted to UK
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=gb&limit=1&q=${encodeURIComponent(
      query
    )}`;
    const nomRes = await fetch(nomUrl, {
      headers: { Accept: "application/json" },
    });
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
    // Filter for real physical venues/shops/amenities and match either name or brand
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
    // Exclude transport stops, streets, and non-venue features that happen to share a brand name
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

    // Deduplicate same-brand node+way overlaps within 65 m
    matched.sort((a, b) => b.richness - a.richness || a.distanceKm - b.distanceKm);
    const deduped = [];
    for (const place of matched) {
      const duplicate = deduped.some(
        (existing) =>
          existing.brandId === place.brandId &&
          haversineKm(existing.lat, existing.lon, place.lat, place.lon) < 0.065
      );
      if (!duplicate) {
        deduped.push(place);
      }
    }

    deduped.sort((a, b) => a.distanceKm - b.distanceKm);
    return deduped;
  }

  async function fetchOverpassWithFailover(query, signal) {
    let lastError = null;
    for (let i = 0; i < OVERPASS_MIRRORS.length; i++) {
      const endpoint = OVERPASS_MIRRORS[i];
      setStatus(
        "loading",
        `Scanning OpenStreetMap for BLC stores (mirror ${i + 1}/${OVERPASS_MIRRORS.length})...`
      );
      try {
        const body = new URLSearchParams({ data: query });
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body,
          signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const text = await res.text();
        if (!text.trim().startsWith("{")) {
          throw new Error("Non-JSON Overpass response (server busy)");
        }
        return JSON.parse(text);
      } catch (err) {
        if (err.name === "AbortError") throw err;
        lastError = err;
      }
    }
    throw lastError || new Error("All OpenStreetMap Overpass mirrors failed.");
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

  function renderCategoryPills() {
    const all = getAllPlaces();
    const counts = {};
    for (const key of Object.keys(state.categories)) counts[key] = 0;
    for (const p of all) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }

    el.categoryFilters.innerHTML = Object.entries(state.categories)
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

    el.categoryFilters.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.cat;
        if (state.activeCategories.has(key)) {
          state.activeCategories.delete(key);
        } else {
          state.activeCategories.add(key);
        }
        renderAll();
      });
    });
  }

  function buildPopupHtml(p) {
    const cat = state.categories[p.category] || { label: p.category, color: "#1D4ED8" };
    const redLabel =
      window.BlcExporter.REDEMPTION_LABELS[p.redemption] || p.redemption || "";
    const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${p.displayName} ${p.lat},${p.lon}`
    )}`;
    return `<div class="popup-body">
      <span class="popup-cat" style="background:${escapeHtml(cat.color)}">${escapeHtml(
      cat.shortLabel || cat.label
    )}</span>
      <h3 class="popup-title">${escapeHtml(p.displayName)}</h3>
      <p class="popup-offer">${escapeHtml(p.offer)}</p>
      <p class="popup-addr">
        <strong>How to use:</strong> ${escapeHtml(redLabel)}
        ${p.address ? `<br />${escapeHtml(p.address)}` : ""}
        ${p.openingHours ? `<br />Hours: ${escapeHtml(p.openingHours)}` : ""}
      </p>
      <div class="popup-links">
        <a href="${escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">Google Maps</a>
        ${
          p.blcUrl
            ? `<a href="${escapeHtml(
                p.blcUrl
              )}" target="_blank" rel="noopener noreferrer">Open in Blue Light Card &rarr;</a>`
            : ""
        }
      </div>
    </div>`;
  }

  function renderMapMarkers(visible) {
    markersLayer.clearLayers();
    markerById.clear();

    if (radiusCircle) radiusCircle.remove();
    if (centerMarker) centerMarker.remove();

    radiusCircle = L.circle([state.center.lat, state.center.lon], {
      radius: state.radiusKm * 1000,
      color: "#134074",
      weight: 1.5,
      dashArray: "6 5",
      fillColor: "#2563eb",
      fillOpacity: 0.05,
    }).addTo(map);

    centerMarker = L.circleMarker([state.center.lat, state.center.lon], {
      radius: 6,
      color: "#ffffff",
      weight: 2,
      fillColor: "#0b2545",
      fillOpacity: 1,
    })
      .bindTooltip(`Search centre: ${state.center.label}`, { direction: "top" })
      .addTo(map);

    for (const p of visible) {
      const cat = state.categories[p.category] || { color: "#1D4ED8" };
      const initial = (p.brandName || p.name || "?").charAt(0).toUpperCase();
      const icon = L.divIcon({
        className: "",
        html: `<div class="blc-marker-pin" style="background:${escapeHtml(
          cat.color
        )}">${escapeHtml(initial)}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        popupAnchor: [0, -12],
      });

      const marker = L.marker([p.lat, p.lon], { icon })
        .bindPopup(buildPopupHtml(p), { maxWidth: 280 })
        .addTo(markersLayer);
      markerById.set(p.id, marker);
    }
  }

  function renderPlacesList(visible) {
    el.badgePlaces.textContent = String(visible.length);
    el.badgeCustom.textContent = String(state.customPins.length);

    if (!visible.length) {
      el.placesList.innerHTML = `<div class="empty-state">
        <p class="empty-title">No matching BLC branches</p>
        <p class="empty-copy">Try widening the search radius, clearing filters, or scanning a nearby town centre.</p>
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
          <span class="place-dist">${p.distanceKm.toFixed(2)} km</span>
        </div>
        <p class="place-offer">${escapeHtml(p.offer)}</p>
        <div class="place-meta">
          <span class="redemption-tag">${escapeHtml(redLabel)}</span>
          <span>${escapeHtml(p.address || p.subcategory || "")}</span>
        </div>
      `;
      card.addEventListener("click", () => {
        map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 16), { duration: 0.5 });
        const marker = markerById.get(p.id);
        if (marker) marker.openPopup();
      });
      fragment.appendChild(card);
    });

    el.placesList.innerHTML = "";
    el.placesList.appendChild(fragment);
  }

  function renderCustomPinsList() {
    if (!state.customPins.length) {
      el.customPinsList.innerHTML = `<p class="empty-copy" style="padding:8px 0;">No local pins saved yet.</p>`;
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
        const id = btn.dataset.deleteId;
        state.customPins = state.customPins.filter((p) => p.id !== id);
        saveCustomPins();
        renderAll();
      });
    });

    el.customPinsList.querySelectorAll(".place-card").forEach((card) => {
      card.addEventListener("click", () => {
        const pin = state.customPins.find((p) => p.id === card.dataset.pinId);
        if (!pin) return;
        map.flyTo([pin.lat, pin.lon], 16, { duration: 0.5 });
        const marker = markerById.get(pin.id);
        if (marker) marker.openPopup();
      });
    });
  }

  function renderExportSummary(visible) {
    el.exportCount.textContent = String(visible.length);
    const activeLayers = new Set(visible.map((p) => p.category)).size;
    el.exportLayers.textContent = String(activeLayers);
    const disabled = visible.length === 0;
    el.exportKmlBtn.disabled = disabled;
    el.exportGeojsonBtn.disabled = disabled;
    el.exportCsvBtn.disabled = disabled;
    el.quickExportKml.disabled = disabled;
  }

  function renderAll() {
    const visible = getVisiblePlaces();
    renderCategoryPills();
    renderMapMarkers(visible);
    renderPlacesList(visible);
    renderCustomPinsList();
    renderExportSummary(visible);
  }

  async function scanCoordinates(lat, lon, label) {
    if (state.abortController) {
      state.abortController.abort();
    }
    state.abortController = new AbortController();
    state.center = { lat, lon, label };
    el.scanBtn.disabled = true;

    const zoom = state.radiusKm <= 2 ? 14 : state.radiusKm <= 5 ? 13 : state.radiusKm <= 10 ? 12 : 11;
    map.setView([lat, lon], zoom);

    try {
      const query = buildOverpassQuery(lat, lon, state.radiusKm * 1000);
      const data = await fetchOverpassWithFailover(query, state.abortController.signal);
      state.osmPlaces = processOverpassElements(data.elements, lat, lon);
      renderAll();
      setStatus(
        "ok",
        `Found ${state.osmPlaces.length} BLC branches within ${state.radiusKm} km of ${label}.`
      );
    } catch (err) {
      if (err.name === "AbortError") return;
      setStatus("error", `Scan failed: ${err.message}. Try a smaller radius or retry.`);
    } finally {
      el.scanBtn.disabled = false;
    }
  }

  async function handleLocationSearch(queryText) {
    setStatus("loading", `Looking up "${queryText}"...`);
    el.scanBtn.disabled = true;
    try {
      const loc = await resolveUkLocation(queryText);
      await scanCoordinates(loc.lat, loc.lon, loc.label);
    } catch (err) {
      setStatus("error", err.message);
      el.scanBtn.disabled = false;
    }
  }

  function handleExport(format) {
    const visible = getVisiblePlaces();
    if (!visible.length) return;
    const areaSlug = slugify(state.center.label);
    const title = `Blue Light Card — ${state.center.label} (${state.radiusKm}km)`;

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

    el.radiusSlider.addEventListener("input", () => {
      state.radiusKm = Number(el.radiusSlider.value);
      el.radiusValue.textContent = `${state.radiusKm} km`;
    });

    document.querySelectorAll(".city-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const q = chip.dataset.query;
        el.locationInput.value = q;
        handleLocationSearch(q);
      });
    });

    el.geolocateBtn.addEventListener("click", () => {
      if (!navigator.geolocation) {
        setStatus("error", "Geolocation is not available in this browser.");
        return;
      }
      setStatus("loading", "Getting your GPS location...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          scanCoordinates(pos.coords.latitude, pos.coords.longitude, "My Location");
        },
        () => {
          setStatus("error", "Location access denied — enter a UK postcode instead.");
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    el.scanViewportBtn.addEventListener("click", () => {
      const c = map.getCenter();
      scanCoordinates(c.lat, c.lng, `Map view (${c.lat.toFixed(3)}, ${c.lng.toFixed(3)})`);
    });

    el.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        el.tabBtns.forEach((b) => {
          const isTarget = b.dataset.tab === target;
          b.classList.toggle("active", isTarget);
          b.setAttribute("aria-selected", String(isTarget));
        });
        el.tabPanels.forEach((panel) => {
          panel.classList.toggle("active", panel.id === `panel-${target}`);
        });
      });
    });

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
          setStatus("loading", `Geocoding ${i + 1}/${lines.length}: ${name} (${locQuery})...`);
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
        saveCustomPins();
        state.activeCategories.add("custom");
        bulkInput.value = "";
        if (bulkBtn) bulkBtn.disabled = false;
        renderAll();
        setStatus(
          added > 0 ? "ok" : "error",
          `Imported ${added} local BLC pin${added === 1 ? "" : "s"}${failed ? ` (${failed} failed — check postcode format)` : ""}.`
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
        const saved = loadExtraBrands().filter((x) => x.id !== newBrand.id);
        saved.push(newBrand);
        saveExtraBrands(saved);
        if (!state.brands.some((x) => x.id === newBrand.id)) {
          state.brands.push(newBrand);
          state.compiledBrands.push({ ...newBrand, regex: new RegExp(newBrand.osmRegex, "i") });
        }
        nameEl.value = "";
        offerEl.value = "";
        setStatus("ok", `Added "${brandName}" to scanner — re-scanning ${state.center.label}...`);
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
      saveCustomPins();
      el.customPinForm.reset();
      state.activeCategories.add("custom");
      renderAll();
      map.flyTo([pin.lat, pin.lon], 16, { duration: 0.5 });
      setStatus("ok", `Saved local BLC pin "${pin.name}".`);
    });

    el.importJsonInput.addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const items = JSON.parse(text);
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
        saveCustomPins();
        renderAll();
        setStatus("ok", `Imported ${added} local BLC pins.`);
      } catch (err) {
        setStatus("error", `Import failed: ${err.message}`);
      } finally {
        ev.target.value = "";
      }
    });

    el.exportKmlBtn.addEventListener("click", () => handleExport("kml"));
    el.quickExportKml.addEventListener("click", () => handleExport("kml"));
    el.exportGeojsonBtn.addEventListener("click", () => handleExport("geojson"));
    el.exportCsvBtn.addEventListener("click", () => handleExport("csv"));

    el.mobileSheetToggle.addEventListener("click", () => {
      el.sidebar.classList.toggle("collapsed");
    });
  }

  async function boot() {
    initMap();
    state.customPins = loadCustomPins();
    bindEvents();
    try {
      await loadBrandCatalog();
      renderAll();
      // Auto-scan Central London on first open so map is immediately rich
      await handleLocationSearch(el.locationInput.value);
    } catch (err) {
      setStatus("error", err.message);
    }
  }

  boot();
})();
