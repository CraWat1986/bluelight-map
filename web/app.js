(function () {
  "use strict";

  const OVERPASS_MIRRORS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];

  const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/bright";

  // Real-life UK key-worker moments (intuitive alternative to dry directory categories!)
  const MOMENTS = [
    { id: "all", label: "Everything", digitalCat: "all" },
    { id: "shift-fuel", label: "Shift Fuel", digitalCat: "food-delivery", subcategories: ["Coffee & Food on the Go", "Takeaway"] },
    { id: "dinner", label: "Dinner & Pubs", digitalCat: "food-delivery", subcategories: ["Casual Dining", "Pubs & Carvery"] },
    { id: "weekly-shop", label: "Weekly Shop", digitalCat: "food-delivery", categories: ["supermarkets"] },
    { id: "car", label: "Car & Commute", digitalCat: "travel", categories: ["motoring"] },
    { id: "days-off", label: "Days Off", digitalCat: "travel", categories: ["leisure"] },
    { id: "high-street", label: "High Street & Tech", digitalCat: "tech", categories: ["retail"] },
    { id: "flash-card", label: "Flash Card Only", digitalCat: "all", flashOnly: true },
  ];

  // Plain-English everyday need synonyms -> matched brands/categories/keywords
  const NEED_SYNONYMS = {
    coffee: { label: "Coffee & Cafes", keywords: ["starbucks", "costa", "caffe nero", "caffè nero", "pret", "tim hortons", "nespresso", "hotel chocolat", "krispy kreme"], digitalCat: "food-delivery" },
    lunch: { label: "Quick Lunch & Bites", keywords: ["pret", "wasabi", "starbucks", "kfc", "burger king", "five guys", "wingstop", "popeyes", "marks & spencer", "tesco", "sainsbury", "boots"], digitalCat: "food-delivery" },
    pizza: { label: "Pizza", keywords: ["pizza", "domino", "papa john", "prezzo", "ask italian", "zizzi", "bella italia"], digitalCat: "food-delivery" },
    burger: { label: "Burgers & Chicken", keywords: ["five guys", "burger king", "kfc", "popeyes", "wingstop", "nando", "frankie"], digitalCat: "food-delivery" },
    pub: { label: "Pubs & Carvery", keywords: ["greene king", "marston", "harvester", "toby carvery", "chef & brewer", "flaming grill", "sizzling", "ember", "beefeater", "hungry horse"], digitalCat: "food-delivery" },
    food: { label: "Food & Dining", moment: "dinner", digitalCat: "food-delivery" },
    groceries: { label: "Supermarkets & Groceries", moment: "weekly-shop", digitalCat: "food-delivery" },
    supermarket: { label: "Supermarkets", moment: "weekly-shop", digitalCat: "food-delivery" },
    tyres: { label: "Tyres, MOT & Car Service", keywords: ["kwik fit", "ats", "national tyres", "protyre", "just tyres", "halfords", "euro car", "gsf"], digitalCat: "travel" },
    mot: { label: "MOT & Car Servicing", keywords: ["kwik fit", "halfords", "ats", "protyre", "national tyres"], digitalCat: "travel" },
    fuel: { label: "Fuel & Petrol", keywords: ["esso"], digitalCat: "travel" },
    petrol: { label: "Fuel & Petrol", keywords: ["esso"], digitalCat: "travel" },
    car: { label: "Car & Motoring", moment: "car", digitalCat: "travel" },
    cinema: { label: "Cinema Tickets", keywords: ["odeon", "cineworld", "vue", "picturehouse", "showcase", "the light"], digitalCat: "travel" },
    film: { label: "Cinema Tickets", keywords: ["odeon", "cineworld", "vue", "picturehouse", "showcase", "the light"], digitalCat: "travel" },
    gym: { label: "Gyms & Fitness", keywords: ["puregym", "the gym", "nuffield", "bannatyne", "gymshark", "gym king", "peloton", "myprotein"], digitalCat: "fashion-online" },
    hotel: { label: "Hotels & Stays", keywords: ["premier inn", "travelodge", "hilton", "best western", "malmaison", "booking", "hotels.com", "airbnb", "expedia"], digitalCat: "travel" },
    holiday: { label: "Holidays & Flights", keywords: ["tui", "jet2", "easyjet", "british airways", "virgin", "booking", "expedia", "haven", "butlin", "parkdean", "hoseasons", "loveholidays"], digitalCat: "travel" },
    flights: { label: "Flights & Airport Parking", keywords: ["british airways", "virgin atlantic", "ryanair", "qatar", "turkish", "airport parking", "holiday extras", "purple parking"], digitalCat: "travel" },
    train: { label: "Trains & Railcards", keywords: ["trainpal", "railcard", "eurostar", "national express", "omio"], digitalCat: "travel" },
    trainers: { label: "Trainers & Footwear", keywords: ["jd sports", "nike", "adidas", "schuh", "clarks", "foot locker", "footasylum", "office", "skechers", "vans", "new balance", "dr. martens", "size?", "offspring"], digitalCat: "fashion-online" },
    shoes: { label: "Shoes & Boots", keywords: ["clarks", "schuh", "office", "dune", "kurt geiger", "pavers", "dr. martens", "timberland", "charles clinkard", "jones", "jd sports"], digitalCat: "fashion-online" },
    clothes: { label: "Fashion & Clothing", keywords: ["new look", "primark", "next", "zara", "h&m", "river island", "matalan", "tk maxx", "asos", "boohoo", "mango", "superdry"], digitalCat: "fashion-online" },
    diy: { label: "DIY, Tools & Garden", keywords: ["b&q", "screwfix", "wickes", "homebase", "travis perkins", "brewers", "topps tiles", "dunelm", "the range"], digitalCat: "home-gifts" },
    tech: { label: "Tech, Laptops & Phones", keywords: ["currys", "apple", "samsung", "dell", "hp", "lenovo", "ao", "dyson", "shark", "ninja", "bose", "sony", "ee", "o2", "vodafone", "three"], digitalCat: "tech" },
    laptop: { label: "Laptops & Tech", keywords: ["currys", "apple", "dell", "hp", "lenovo", "laptops direct", "samsung", "ao"], digitalCat: "tech" },
    phone: { label: "Mobile Plans & Phones", keywords: ["ee", "o2", "vodafone", "three", "carphone", "apple", "samsung", "id mobile", "mobiles.co.uk"], digitalCat: "tech" },
    flowers: { label: "Flowers & Gifts", keywords: ["bloom & wild", "interflora", "appleyard", "prestige flowers", "eflorist", "bunches", "serenata", "moonpig", "funky pigeon", "notonthehighstreet"], digitalCat: "home-gifts" },
    gifts: { label: "Gifts, Cards & Treats", keywords: ["moonpig", "funky pigeon", "notonthehighstreet", "buyagift", "virgin experience", "red letter", "hotel chocolat", "pandora", "oliver bonas", "card factory", "etsy"], digitalCat: "home-gifts" },
    glasses: { label: "Glasses & Opticians", keywords: ["vision express", "glasses direct", "boots", "ray-ban", "sunglass hut", "oakley", "feel good contacts", "lenstore"], digitalCat: "beauty-health" },
    beauty: { label: "Health, Beauty & Fragrance", keywords: ["boots", "superdrug", "sephora", "space nk", "lush", "the body shop", "rituals", "the perfume shop", "the fragrance shop", "lookfantastic", "cult beauty"], digitalCat: "beauty-health" },
    pets: { label: "Pets & Supplies", keywords: ["pets at home", "zooplus", "forthglade", "pooch & mutt", "lily's kitchen", "pet drugs", "yumove"], digitalCat: "home-gifts" },
    toys: { label: "Toys & Kids", keywords: ["smyths", "the entertainer", "lego", "hamleys", "disney", "hobbycraft", "jellycat", "tonies", "jojo maman"], digitalCat: "home-gifts" },
    camping: { label: "Outdoor & Camping", keywords: ["go outdoors", "blacks", "millets", "mountain warehouse", "cotswold outdoor", "decathlon", "regatta", "trespass", "the north face", "tentbox"], digitalCat: "fashion-online" },
    bike: { label: "Bikes & Cycling", keywords: ["halfords", "evans cycles", "decathlon", "tredz"], digitalCat: "fashion-online" },
    delivery: { label: "Food Delivery & Meal Kits", keywords: ["deliveroo", "just eat", "uber eats", "hellofresh", "gousto", "ocado", "gopuff", "domino", "papa john"], digitalCat: "food-delivery" },
  };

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
    activeMoment: "all",
    needFilter: null, // { label, keywords }
    textFilter: "",
    digitalSearch: "",
    digitalMode: "all",
    digitalCategory: "all",
    favBrandIds: new Set(),
    osmPlaces: [],
    customPins: [],
    userGps: null,
    selectedPlace: null,
    trayCollapsed: false,
    fetchedBounds: null,
    pickMode: false,
    abortController: null,
    moveTimer: null,
    mapReady: false,
  };

  let map;
  let gpsMarker;
  let gpsWatchId = null;

  const el = {
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    smartDropdown: document.getElementById("smart-dropdown"),
    momentStrip: document.getElementById("moment-strip"),
    statusPill: document.getElementById("status-pill"),
    statusDot: document.getElementById("status-dot"),
    statusText: document.getElementById("status-text"),
    pickBanner: document.getElementById("pick-banner"),
    cancelPickBtn: document.getElementById("cancel-pick-btn"),
    rightFabs: document.querySelector(".right-fabs"),
    locateBtn: document.getElementById("locate-btn"),
    toolsBtn: document.getElementById("tools-btn"),
    bottomTray: document.getElementById("bottom-tray"),
    trayToggleBtn: document.getElementById("tray-toggle-btn"),
    trayTitle: document.getElementById("tray-title"),
    trayChevron: document.getElementById("tray-chevron"),
    onlineBridgeBtn: document.getElementById("online-bridge-btn"),
    onlineBridgeText: document.getElementById("online-bridge-text"),
    quickKmlBtn: document.getElementById("quick-kml-btn"),
    dealCarousel: document.getElementById("deal-carousel"),
    placeCard: document.getElementById("place-card"),
    cardSaving: document.getElementById("card-saving"),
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
    dtabDigitalCount: document.getElementById("dtab-digital-count"),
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
    } catch {}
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
  }

  // Extract punchy headline saving badge from any offer string
  function extractSavingBadge(offer, redemption) {
    const text = String(offer || "");
    const pct = text.match(/(\d+(?:\.\d+)?%)/);
    const gbp = text.match(/(£\d+(?:\.\d+)?)/);
    if (redemption === "shopping-card") {
      return { text: pct ? `${pct[1]} CARD` : "SHOP CARD", cls: "card-type" };
    }
    if (redemption === "fuel-card") {
      return { text: "FUEL CARD", cls: "voucher-type" };
    }
    if (pct) {
      return { text: `${pct[1]} OFF`, cls: redemption === "voucher" ? "voucher-type" : "" };
    }
    if (gbp) {
      return { text: `${gbp[1]} OFF`, cls: "voucher-type" };
    }
    if (redemption === "voucher") {
      return { text: "VOUCHER", cls: "voucher-type" };
    }
    return { text: "BLC DEAL", cls: "" };
  }

  function matchNeedSynonym(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return null;
    if (NEED_SYNONYMS[q]) return { key: q, ...NEED_SYNONYMS[q] };
    for (const [k, val] of Object.entries(NEED_SYNONYMS)) {
      if (q.includes(k) || (q.length >= 3 && k.startsWith(q))) {
        return { key: k, ...val };
      }
    }
    return null;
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

      map.addSource("selected-highlight", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      // Highlight ring behind selected pin
      map.addLayer({
        id: "selected-ring",
        type: "circle",
        source: "selected-highlight",
        paint: {
          "circle-radius": 20,
          "circle-color": "#1d4ed8",
          "circle-opacity": 0.24,
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#0b2545",
        },
      });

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
        paint: { "text-color": "#ffffff" },
      });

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

      map.addLayer({
        id: "unclustered-label",
        type: "symbol",
        source: "blc-places",
        minzoom: 14.0,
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

      map.on("click", "clusters", (e) => {
        const feats = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
        if (!feats.length) return;
        const clusterId = feats[0].properties.cluster_id;
        map.getSource("blc-places").getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err) return;
          map.easeTo({ center: feats[0].geometry.coordinates, zoom: Math.min(zoom + 0.6, 17) });
        });
      });

      ["unclustered-point", "unclustered-label"].forEach((layer) => {
        map.on("click", layer, (e) => {
          if (state.pickMode) return;
          const feat = e.features && e.features[0];
          if (!feat) return;
          const place = getAllPlaces().find((p) => p.id === feat.properties.id);
          if (place) selectPlace(place, false);
        });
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
        hideDropdown();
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

      map.on("moveend", () => {
        clearTimeout(state.moveTimer);
        state.moveTimer = setTimeout(() => maybeScanViewport(false), 400);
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
        return { lat, lon };
      }
    } catch {}
    return null;
  }

  async function startInitialLocate() {
    setStatus("loading", "Finding your location...");
    try {
      const gps = await requestGps(5500);
      state.userGps = gps;
      placeGpsMarker(gps.lat, gps.lon);
      startLiveGpsWatch();
      saveStorage(LAST_LOC_KEY, gps);
      map.jumpTo({ center: [gps.lon, gps.lat], zoom: 14.3 });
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

    setStatus("warn", "Tap GPS or type your postcode / what you need");
  }

  async function locateMeNow() {
    setStatus("loading", "Locating you...");
    try {
      const gps = await requestGps(9000);
      state.userGps = gps;
      placeGpsMarker(gps.lat, gps.lon);
      startLiveGpsWatch();
      saveStorage(LAST_LOC_KEY, gps);
      map.flyTo({ center: [gps.lon, gps.lat], zoom: 14.6, duration: 750 });
    } catch {
      setStatus("error", "Location blocked — type your postcode or pan map");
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
    return inner.s >= outer.s && inner.w >= outer.w && inner.n <= outer.n && inner.e <= outer.e;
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

    const c = map.getCenter();
    saveStorage(LAST_LOC_KEY, { lat: c.lat, lon: c.lng });

    if (!force && boundsCoveredBy(cur, state.fetchedBounds)) {
      renderAll();
      return;
    }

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
      redemption: "in-store",
      brandName: pin.name,
      displayName: pin.name,
      blcUrl: "https://www.bluelightcard.co.uk/en/local-offers",
      distanceKm: haversineKm(ref.lat, ref.lon, pin.lat, pin.lon),
    }));
    return [...state.osmPlaces, ...customs];
  }

  function matchesMomentAndNeed(p) {
    const moment = MOMENTS.find((m) => m.id === state.activeMoment) || MOMENTS[0];
    if (moment.flashOnly && p.redemption !== "in-store") return false;
    if (moment.categories && p.category !== "custom" && !moment.categories.includes(p.category)) {
      return false;
    }
    if (moment.subcategories && p.category !== "custom" && !moment.subcategories.includes(p.subcategory)) {
      return false;
    }
    if (state.needFilter && state.needFilter.keywords) {
      const hay = `${p.displayName} ${p.brandName} ${p.subcategory} ${p.offer}`.toLowerCase();
      if (!state.needFilter.keywords.some((kw) => hay.includes(kw))) return false;
    } else if (state.textFilter) {
      const hay = `${p.displayName} ${p.brandName} ${p.offer} ${p.address} ${p.subcategory}`.toLowerCase();
      if (!hay.includes(state.textFilter.toLowerCase())) return false;
    }
    return true;
  }

  function getFilteredMapPlaces() {
    return getAllPlaces().filter(matchesMomentAndNeed);
  }

  function getVisiblePlaces() {
    const b = state.mapReady ? map.getBounds() : null;
    return getFilteredMapPlaces().filter((p) => !b || b.contains([p.lon, p.lat]));
  }

  function getMatchingOnlineCount() {
    const moment = MOMENTS.find((m) => m.id === state.activeMoment) || MOMENTS[0];
    return state.allBrands.filter((b) => {
      if (state.needFilter && state.needFilter.keywords) {
        const hay = `${b.name} ${b.offer}`.toLowerCase();
        return state.needFilter.keywords.some((kw) => hay.includes(kw));
      }
      if (state.textFilter) {
        return `${b.name} ${b.offer}`.toLowerCase().includes(state.textFilter.toLowerCase());
      }
      if (moment.digitalCat && moment.digitalCat !== "all") {
        return b.digitalCategory === moment.digitalCat && b.mode === "digital";
      }
      return b.mode === "digital";
    }).length;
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

    if (map.getSource("selected-highlight")) {
      const sel = state.selectedPlace;
      map.getSource("selected-highlight").setData({
        type: "FeatureCollection",
        features: sel
          ? [{ type: "Feature", geometry: { type: "Point", coordinates: [sel.lon, sel.lat] }, properties: {} }]
          : [],
      });
    }
  }

  function renderMoments() {
    el.momentStrip.innerHTML = MOMENTS.map((m) => {
      const active = state.activeMoment === m.id;
      return `<button type="button" class="moment-chip ${m.flashOnly ? "flash-only" : ""} ${
        active ? "active" : ""
      }" data-moment="${esc(m.id)}">${esc(m.label)}</button>`;
    }).join("");

    el.momentStrip.querySelectorAll(".moment-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeMoment = btn.dataset.moment;
        state.needFilter = null;
        state.textFilter = "";
        el.searchInput.value = "";
        el.clearSearchBtn.classList.add("hidden");
        renderAll();
      });
    });
  }

  function renderCarousel(inView) {
    const labelPrefix = state.needFilter
      ? state.needFilter.label
      : state.textFilter
      ? `"${state.textFilter}"`
      : (MOMENTS.find((m) => m.id === state.activeMoment) || MOMENTS[0]).label;

    el.trayTitle.textContent = `${inView.length} deal${inView.length === 1 ? "" : "s"} here`;
    el.exportPinCount.textContent = String(inView.length);

    const onlineCount = getMatchingOnlineCount();
    el.onlineBridgeText.textContent =
      state.activeMoment === "all" && !state.needFilter && !state.textFilter
        ? `+ ${onlineCount} online deals`
        : `+ ${onlineCount} online`;

    if (state.mapReady && map.getZoom() >= MIN_SCAN_ZOOM) {
      setStatus("ok", `${inView.length} ${labelPrefix === "Everything" ? "BLC" : labelPrefix} deal${inView.length === 1 ? "" : "s"} in view`);
    }

    if (!inView.length) {
      el.dealCarousel.innerHTML = `<div class="tile-empty">No matching physical deals in this view — pan the map or tap <strong>${esc(
        el.onlineBridgeText.textContent
      )}</strong> for digital Blue Light Card offers.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    inView.slice(0, 60).forEach((p) => {
      const badge = extractSavingBadge(p.offer, p.redemption);
      const isSel = state.selectedPlace && state.selectedPlace.id === p.id;
      const tile = document.createElement("article");
      tile.className = "deal-tile" + (isSel ? " selected" : "");
      tile.setAttribute("role", "listitem");
      tile.innerHTML = `
        <div class="deal-tile-top">
          <span class="saving-pill ${badge.cls}">${esc(badge.text)}</span>
          <span class="tile-dist">${formatMiles(p.distanceKm)}</span>
        </div>
        <h3 class="tile-name">${esc(p.displayName)}</h3>
        <p class="tile-offer">${esc(p.offer)}</p>
      `;
      tile.addEventListener("click", () => selectPlace(p, true));
      frag.appendChild(tile);
    });
    el.dealCarousel.innerHTML = "";
    el.dealCarousel.appendChild(frag);
  }

  function selectPlace(p, fly) {
    state.selectedPlace = p;
    updateMapGeoJson();
    if (fly) {
      map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 15.8), duration: 550 });
    }
    const cat = state.categories[p.category] || { shortLabel: p.category, color: "#1D4ED8" };
    const badge = extractSavingBadge(p.offer, p.redemption);
    const redLabel = window.BlcExporter.REDEMPTION_LABELS[p.redemption] || p.redemption || "";

    el.cardSaving.textContent = badge.text;
    el.cardSaving.className = "saving-pill " + badge.cls;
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
    el.bottomTray.classList.add("hidden");
  }

  function closePlaceCard() {
    if (!state.selectedPlace) return;
    state.selectedPlace = null;
    updateMapGeoJson();
    el.placeCard.classList.add("hidden");
    el.bottomTray.classList.remove("hidden");
  }

  // Instant Smart Typeahead Dropdown as user types needs / brands / postcodes
  function renderSmartDropdown(raw) {
    const q = raw.trim();
    if (q.length < 2) {
      hideDropdown();
      return;
    }
    const low = q.toLowerCase();
    const sections = [];

    // 1. Plain-English need match (e.g., "coffee", "tyres", "trainers", "flowers")
    const need = matchNeedSynonym(low);
    if (need) {
      sections.push(
        `<div class="drop-group-title">Smart Match</div>` +
          `<button type="button" class="drop-item" data-action="need" data-key="${esc(need.key)}">
            <span class="drop-item-main">
              <span class="drop-item-title">Find ${esc(need.label)}</span>
              <span class="drop-item-sub">Filter map pins &amp; online Blue Light deals</span>
            </span>
            <span class="drop-tag green">Map + Online</span>
          </button>`
      );
    }

    // 2. Nearby physical matches in current view
    const nearbyHits = getAllPlaces()
      .filter((p) => `${p.displayName} ${p.brandName}`.toLowerCase().includes(low))
      .slice(0, 3);
    if (nearbyHits.length) {
      sections.push(
        `<div class="drop-group-title">On Map Nearby</div>` +
          nearbyHits
            .map(
              (p) => `<button type="button" class="drop-item" data-action="place" data-id="${esc(p.id)}">
                <span class="drop-item-main">
                  <span class="drop-item-title">${esc(p.displayName)}</span>
                  <span class="drop-item-sub">${esc(p.offer)}</span>
                </span>
                <span class="drop-tag green">${formatMiles(p.distanceKm)}</span>
              </button>`
            )
            .join("")
      );
    }

    // 3. Online & All 629 BLC brand matches
    const brandHits = state.allBrands
      .filter((b) => b.name.toLowerCase().includes(low))
      .slice(0, 4);
    if (brandHits.length) {
      sections.push(
        `<div class="drop-group-title">Blue Light Card Brands</div>` +
          brandHits
            .map(
              (b) => `<button type="button" class="drop-item" data-action="brand" data-name="${esc(b.name)}" data-mode="${esc(b.mode)}">
                <span class="drop-item-main">
                  <span class="drop-item-title">${esc(b.name)}</span>
                  <span class="drop-item-sub">${esc(b.offer)}</span>
                </span>
                <span class="drop-tag">${b.mode === "digital" ? "Online" : "In-store"}</span>
              </button>`
            )
            .join("")
      );
    }

    // 4. Jump to UK town/postcode option
    sections.push(
      `<div class="drop-group-title">UK Location</div>` +
        `<button type="button" class="drop-item" data-action="location" data-q="${esc(q)}">
          <span class="drop-item-main">
            <span class="drop-item-title">Go to &ldquo;${esc(q)}&rdquo; on the map</span>
            <span class="drop-item-sub">Search UK postcode, town, or high street</span>
          </span>
          <span class="drop-tag">Jump</span>
        </button>`
    );

    el.smartDropdown.innerHTML = sections.join("");
    el.smartDropdown.classList.remove("hidden");

    el.smartDropdown.querySelectorAll(".drop-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.action;
        hideDropdown();
        if (act === "need") {
          applyNeed(NEED_SYNONYMS[btn.dataset.key]);
        } else if (act === "place") {
          const place = getAllPlaces().find((x) => x.id === btn.dataset.id);
          if (place) selectPlace(place, true);
        } else if (act === "brand") {
          if (btn.dataset.mode === "digital") {
            state.digitalSearch = btn.dataset.name;
            el.digitalSearch.value = btn.dataset.name;
            openDrawer("digital");
            renderDigitalDrawer();
          } else {
            state.activeMoment = "all";
            state.needFilter = null;
            state.textFilter = btn.dataset.name;
            el.searchInput.value = btn.dataset.name;
            el.clearSearchBtn.classList.remove("hidden");
            renderAll();
          }
        } else if (act === "location") {
          await jumpToUkQuery(btn.dataset.q);
        }
      });
    });
  }

  function hideDropdown() {
    el.smartDropdown.classList.add("hidden");
  }

  function applyNeed(need) {
    if (!need) return;
    if (need.moment) {
      state.activeMoment = need.moment;
      state.needFilter = null;
    } else {
      state.activeMoment = "all";
      state.needFilter = need;
    }
    state.textFilter = "";
    el.searchInput.value = need.label;
    el.clearSearchBtn.classList.remove("hidden");
    renderAll();

    // If this need is online-only (e.g. "flowers", "flights") with 0 map pins, open Online deals automatically!
    if (!getVisiblePlaces().length && need.keywords) {
      state.digitalSearch = "";
      state.digitalMode = "all";
      state.digitalCategory = need.digitalCat || "all";
      openDrawer("digital");
      renderDigitalDrawer();
    }
  }

  async function jumpToUkQuery(q) {
    setStatus("loading", `Moving to "${q}"...`);
    const loc = await resolveUkPlace(q);
    if (loc) {
      state.needFilter = null;
      state.textFilter = "";
      el.searchInput.value = loc.label;
      el.clearSearchBtn.classList.remove("hidden");
      map.flyTo({ center: [loc.lon, loc.lat], zoom: 14.3, duration: 750 });
      return true;
    }
    setStatus("warn", `Couldn't find UK place "${q}"`);
    return false;
  }

  function renderDigitalDrawer() {
    const nearbyCounts = new Map();
    for (const p of getVisiblePlaces()) {
      nearbyCounts.set(p.brandId, (nearbyCounts.get(p.brandId) || 0) + 1);
    }

    const catEntries = [["all", { label: "All" }], ...Object.entries(state.digitalCategories)];
    el.digitalCats.innerHTML = catEntries
      .map(
        ([k, m]) =>
          `<button type="button" class="seg-btn ${state.digitalCategory === k ? "active" : ""}" data-dc="${esc(
            k
          )}">${esc(m.label)}</button>`
      )
      .join("");
    el.digitalCats.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.digitalCategory = b.dataset.dc;
        renderDigitalDrawer();
      });
    });

    const q = state.digitalSearch.trim().toLowerCase();
    const need = q ? matchNeedSynonym(q) : null;
    const filtered = state.allBrands.filter((b) => {
      if (state.digitalMode === "digital" && b.mode !== "digital") return false;
      if (state.digitalMode === "physical" && b.mode === "digital") return false;
      if (state.digitalMode === "favs" && !state.favBrandIds.has(b.id)) return false;
      if (state.digitalCategory !== "all" && b.digitalCategory !== state.digitalCategory) return false;
      if (q) {
        const hay = `${b.name} ${b.offer}`.toLowerCase();
        const direct = hay.includes(q);
        const syn = need && need.keywords && need.keywords.some((kw) => hay.includes(kw));
        if (!direct && !syn) return false;
      }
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
      card.innerHTML = `
        <div class="list-card-top">
          <div class="list-card-name">${esc(b.name)}</div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mini-pill ${b.mode === "digital" ? "online" : ""}">${
        b.mode === "digital" ? "Online" : near ? `${near} here` : "In-store"
      }</span>
            <button type="button" class="fav-star ${isFav ? "on" : ""}" aria-label="Save favourite">&#9733;</button>
          </div>
        </div>
        <p class="list-card-offer">${esc(b.offer)}</p>
        <div class="list-card-actions">
          <a class="action-btn primary" style="padding:7px 11px;font-size:12px;" href="${esc(
            b.blcUrl || "https://www.bluelightcard.co.uk/en/our-brands"
          )}" target="_blank" rel="noopener noreferrer">Open Blue Light Card &rarr;</a>
          ${
            near
              ? `<button type="button" class="action-btn secondary show-map-btn" style="padding:7px 11px;font-size:12px;">Show on map</button>`
              : ""
          }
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
          state.activeMoment = "all";
          state.needFilter = null;
          state.textFilter = b.name;
          el.searchInput.value = b.name;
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
          <div><strong>${esc(p.name)}</strong><div style="color:var(--ink-soft);font-size:11.5px;">${esc(
          p.offer
        )}</div></div>
          <button type="button" data-rm="${esc(
            p.id
          )}" class="rm-local" style="border:none;background:none;color:#b91c1c;font-weight:600;cursor:pointer;">Remove</button>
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
    renderMoments();
    updateMapGeoJson();
    renderCarousel(inView);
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
    el.searchInput.addEventListener("input", () => {
      const v = el.searchInput.value;
      el.clearSearchBtn.classList.toggle("hidden", !v.trim());
      renderSmartDropdown(v);
    });

    el.searchForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideDropdown();
      const q = el.searchInput.value.trim();
      if (!q) {
        state.needFilter = null;
        state.textFilter = "";
        el.clearSearchBtn.classList.add("hidden");
        renderAll();
        return;
      }
      el.searchInput.blur();
      el.clearSearchBtn.classList.remove("hidden");

      // 1. Plain-English need (e.g., "coffee", "tyres", "trainers", "flowers")
      const need = matchNeedSynonym(q);
      if (need) {
        applyNeed(need);
        return;
      }

      // 2. Online-only exact brand name (e.g., "ASOS", "Dyson", "Booking.com")
      const exactBrand = state.allBrands.find((b) => b.name.toLowerCase() === q.toLowerCase());
      if (exactBrand && exactBrand.mode === "digital") {
        state.digitalSearch = q;
        el.digitalSearch.value = q;
        openDrawer("digital");
        renderDigitalDrawer();
        return;
      }

      // 3. UK postcode or town/city
      const isPostcodeLike = /^[a-z]{1,2}\d/i.test(q) || Boolean(UK_CITY_PRESETS[q.toLowerCase()]);
      if (isPostcodeLike) {
        await jumpToUkQuery(q);
        return;
      }

      // 4. Filter current view by brand name, or fall back to UK location / Online directory
      state.activeMoment = "all";
      state.needFilter = null;
      state.textFilter = q;
      renderAll();
      if (!getVisiblePlaces().length) {
        const moved = await jumpToUkQuery(q);
        if (!moved) {
          state.textFilter = "";
          state.digitalSearch = q;
          el.digitalSearch.value = q;
          openDrawer("digital");
          renderDigitalDrawer();
        }
      }
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.needFilter = null;
      state.textFilter = "";
      el.clearSearchBtn.classList.add("hidden");
      hideDropdown();
      renderAll();
    });

    el.trayToggleBtn.addEventListener("click", () => {
      state.trayCollapsed = !state.trayCollapsed;
      el.dealCarousel.classList.toggle("collapsed", state.trayCollapsed);
      el.rightFabs.classList.toggle("tray-collapsed", state.trayCollapsed);
      el.trayChevron.innerHTML = state.trayCollapsed ? "&#9652;" : "&#9662;";
    });

    el.onlineBridgeBtn.addEventListener("click", () => {
      const moment = MOMENTS.find((m) => m.id === state.activeMoment) || MOMENTS[0];
      state.digitalMode = "digital";
      state.digitalCategory =
        (state.needFilter && state.needFilter.digitalCat) || moment.digitalCat || "all";
      state.digitalSearch = state.needFilter ? state.needFilter.key : state.textFilter || "";
      el.digitalSearch.value = state.digitalSearch;
      el.digitalModes.querySelectorAll(".seg-btn").forEach((x) => {
        x.classList.toggle("active", x.dataset.mode === "digital");
      });
      openDrawer("digital");
      renderDigitalDrawer();
    });

    el.quickKmlBtn.addEventListener("click", () => doExport("kml"));
    el.locateBtn.addEventListener("click", locateMeNow);
    el.toolsBtn.addEventListener("click", () => openDrawer("tools"));
    el.cardClose.addEventListener("click", closePlaceCard);

    el.drawerClose.addEventListener("click", closeDrawer);
    el.drawerBackdrop.addEventListener("click", closeDrawer);
    el.dtabs.forEach((b) => b.addEventListener("click", () => setDrawerTab(b.dataset.dtab)));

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
