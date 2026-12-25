(function () {
  "use strict";

  const OVERPASS_MIRRORS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ];

  const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/bright";

  // Plain, descriptive UK category filters (no jargon!)
  const FILTERS = [
    { id: "all", label: "All Deals", digitalCat: "all" },
    { id: "coffee-takeaway", label: "Coffee & Takeaway", digitalCat: "food-delivery", subcategories: ["Coffee & Food on the Go", "Takeaway"] },
    { id: "restaurants-pubs", label: "Restaurants & Pubs", digitalCat: "food-delivery", subcategories: ["Casual Dining", "Pubs & Carvery"] },
    { id: "supermarkets", label: "Supermarkets", digitalCat: "food-delivery", categories: ["supermarkets"] },
    { id: "high-street", label: "High Street & Shops", digitalCat: "fashion-online", categories: ["retail"] },
    { id: "leisure", label: "Cinemas, Gyms & Hotels", digitalCat: "travel", categories: ["leisure"] },
    { id: "motoring", label: "Fuel, MOT & Tyres", digitalCat: "travel", categories: ["motoring"] },
    { id: "in-store-only", label: "Show Card In-Store", digitalCat: "all", inStoreOnly: true },
  ];

  // Product & Need -> Recommended UK Blue Light Card stores (both physical & online!)
  const PRODUCT_RECOMMENDATIONS = [
    { triggers: ["air fryer", "airfryer", "kettle", "toaster", "blender", "cookware", "pan", "pots", "kitchen appliance", "slow cooker"], label: "Air Fryers & Kitchen Gear", keywords: ["ninja", "currys", "argos", "ao", "lakeland", "procook", "john lewis", "very", "dunelm", "the range", "sage", "appliances direct"], digitalCat: "tech" },
    { triggers: ["coffee machine", "espresso", "coffee pods"], label: "Coffee Machines & Pods", keywords: ["nespresso", "sage", "currys", "argos", "ao", "john lewis", "lakeland", "very"], digitalCat: "tech" },
    { triggers: ["vacuum", "hoover", "cordless vacuum", "carpet cleaner"], label: "Vacuums & Floorcare", keywords: ["shark", "dyson", "vax", "eufy", "currys", "ao", "argos", "john lewis", "very"], digitalCat: "tech" },
    { triggers: ["washing machine", "fridge", "freezer", "dishwasher", "tumble dryer", "oven", "microwave", "appliance"], label: "Home Appliances", keywords: ["ao", "currys", "beko", "lg", "samsung", "marks electrical", "appliances direct", "john lewis", "argos", "very", "hughes"], digitalCat: "tech" },
    { triggers: ["tv", "television", "oled", "soundbar", "speaker", "headphones", "earbuds", "audio"], label: "TVs, Headphones & Audio", keywords: ["currys", "samsung", "sony", "bose", "jbl", "sonos", "lg", "ao", "argos", "john lewis", "very", "apple", "hughes"], digitalCat: "tech" },
    { triggers: ["laptop", "macbook", "chromebook", "pc", "computer", "monitor", "tablet", "ipad", "printer", "ink"], label: "Laptops, Tablets & Tech", keywords: ["currys", "apple", "dell", "hp", "lenovo", "acer", "samsung", "laptops direct", "ao", "argos", "john lewis", "very", "cartridge people"], digitalCat: "tech" },
    { triggers: ["iphone", "phone", "smartphone", "mobile", "sim", "airtime", "phone case"], label: "Phones, SIM Plans & Cases", keywords: ["ee", "o2", "vodafone", "three", "carphone warehouse", "apple", "samsung", "id mobile", "mobiles.co.uk", "currys", "casetify", "burga", "musicmagpie"], digitalCat: "tech" },
    { triggers: ["playstation", "ps5", "xbox", "nintendo", "gaming", "video game", "controller"], label: "Gaming & Consoles", keywords: ["playstation", "game", "cdkeys", "currys", "argos", "very", "smyths toys", "john lewis"], digitalCat: "tech" },
    { triggers: ["broadband", "wifi", "internet", "vpn", "energy", "gas", "electric"], label: "Broadband, VPN & Bills", keywords: ["virgin media", "ee", "vodafone", "british gas", "nordvpn", "surfshark"], digitalCat: "tech" },
    { triggers: ["mattress", "bed", "duvet", "bedding", "pillow"], label: "Mattresses, Beds & Bedding", keywords: ["simba sleep", "emma", "bensons for beds", "dusk", "dunelm", "john lewis", "wayfair", "very", "argos", "the white company", "noa & nani"], digitalCat: "home-gifts" },
    { triggers: ["sofa", "couch", "furniture", "table", "chair", "wardrobe", "desk", "bookshelf"], label: "Sofas & Furniture", keywords: ["sofa club", "furniture village", "furniture123", "wayfair", "dunelm", "john lewis", "cotswold company", "roseland furniture", "la redoute", "argos", "very", "the range"], digitalCat: "home-gifts" },
    { triggers: ["paint", "wallpaper", "decorating", "blinds", "rug", "tiles", "lighting", "lamp", "radiator", "bathroom"], label: "Decorating, Paint & Home", keywords: ["b&q", "wickes", "brewers", "homebase", "topps tiles", "blinds 2go", "ruggable", "i love wallpaper", "lighting direct", "plumbworld", "best heating", "dunelm", "the range"], digitalCat: "home-gifts" },
    { triggers: ["drill", "tools", "diy", "timber", "screws", "shed", "garden", "plants", "lawnmower", "bbq", "pizza oven"], label: "DIY, Tools & Garden", keywords: ["b&q", "screwfix", "wickes", "homebase", "travis perkins", "ooni", "the range", "gardening express", "thompson & morgan", "j. parker", "aosom", "vonhaus"], digitalCat: "home-gifts" },
    { triggers: ["running shoes", "trainers", "sneakers", "football boots", "gym shoes"], label: "Trainers & Running Shoes", keywords: ["jd sports", "nike", "adidas", "new balance", "hoka", "on running", "asics", "sportsshoes", "sports direct", "decathlon", "schuh", "foot locker", "footasylum", "office", "size?", "offspring", "skechers", "vans", "converse", "reebok", "puma", "asos"], digitalCat: "fashion-online" },
    { triggers: ["boots", "shoes", "sandals", "heels", "loafers", "footwear", "crocs", "uggs", "wellies"], label: "Shoes & Boots", keywords: ["clarks", "schuh", "dr. martens", "timberland", "office", "dune london", "kurt geiger", "pavers", "charles clinkard", "jones bootmaker", "crocs", "ugg", "birkenstock", "fitflop", "kickers", "asos", "next", "john lewis"], digitalCat: "fashion-online" },
    { triggers: ["coat", "jacket", "waterproof", "fleece", "outdoor", "hiking", "camping", "tent", "sleeping bag", "dryrobe"], label: "Coats, Outdoor & Camping", keywords: ["go outdoors", "blacks", "millets", "mountain warehouse", "cotswold outdoor", "the north face", "berghaus", "regatta", "craghoppers", "trespass", "tog24", "decathlon", "dryrobe", "tentbox", "fatface", "seasalt"], digitalCat: "fashion-online" },
    { triggers: ["suit", "shirt", "tie", "menswear", "tuxedo", "wedding suit"], label: "Suits & Menswear", keywords: ["moss", "charles tyrwhitt", "hawes & curtis", "suit direct", "next", "marks & spencer", "ted baker", "paul smith", "burton", "mainline menswear", "flannels", "john lewis"], digitalCat: "fashion-online" },
    { triggers: ["gymwear", "leggings", "sportswear", "activewear", "tracksuit", "gym"], label: "Gymwear & Fitness", keywords: ["gymshark", "gym king", "lululemon", "sweaty betty", "adanola", "tala", "aybl", "jd sports", "nike", "adidas", "under armour", "decathlon", "puregym", "the gym group", "nuffield health", "bannatyne", "peloton"], digitalCat: "fashion-online" },
    { triggers: ["jeans", "dress", "clothes", "clothing", "jumper", "hoodie", "fashion", "lingerie", "pyjamas", "underwear"], label: "Clothes & Fashion", keywords: ["new look", "primark", "next", "zara", "h&m", "river island", "matalan", "tk maxx", "levi", "marks & spencer", "asos", "boohoo", "mango", "superdry", "monsoon", "hobbs", "white stuff", "fatface", "boux avenue", "ann summers", "lounge", "boden", "very"], digitalCat: "fashion-online" },
    { triggers: ["perfume", "aftershave", "cologne", "fragrance"], label: "Perfume & Aftershave", keywords: ["the perfume shop", "the fragrance shop", "boots", "superdrug", "sephora", "space nk", "lookfantastic", "allbeauty", "jo malone", "penhaligon", "molton brown", "john lewis", "selfridges", "harvey nichols"], digitalCat: "beauty-health" },
    { triggers: ["makeup", "skincare", "beauty", "cosmetics", "moisturiser", "serum", "shampoo"], label: "Makeup, Skincare & Beauty", keywords: ["boots", "superdrug", "sephora", "space nk", "lookfantastic", "cult beauty", "allbeauty", "charlotte tilbury", "clarins", "clinique", "elemis", "mac cosmetics", "no7", "lush", "the body shop", "rituals", "neal's yard", "liz earle"], digitalCat: "beauty-health" },
    { triggers: ["hair straighteners", "hair dryer", "curler", "airwrap", "toothbrush", "shaver", "razor"], label: "Hair & Personal Electricals", keywords: ["ghd", "dyson", "shark", "boots", "superdrug", "lookfantastic", "currys", "oral-b", "philips", "braun", "argos", "john lewis"], digitalCat: "beauty-health" },
    { triggers: ["watch", "ring", "necklace", "bracelet", "earrings", "jewellery", "jewelry", "smartwatch", "garmin"], label: "Watches & Jewellery", keywords: ["goldsmiths", "beaverbrooks", "h. samuel", "ernest jones", "pandora", "swarovski", "chisholm hunter", "garmin", "abbott lyon", "monica vinader", "missoma", "astrid & miyu", "clogau", "argento", "john lewis"], digitalCat: "fashion-online" },
    { triggers: ["glasses", "sunglasses", "opticians", "contact lenses", "eye test"], label: "Glasses, Sunglasses & Lenses", keywords: ["vision express", "glasses direct", "boots", "ray-ban", "sunglass hut", "oakley", "feel good contacts", "lenstore"], digitalCat: "beauty-health" },
    { triggers: ["suitcase", "luggage", "backpack", "bag", "handbag", "rucksack"], label: "Suitcases, Bags & Luggage", keywords: ["antler", "american tourister", "it luggage", "aerolite", "radley", "osprey london", "aspinal", "michael kors", "kate spade", "tk maxx", "john lewis", "argos", "matalan"], digitalCat: "travel" },
    { triggers: ["pram", "pushchair", "buggy", "car seat", "baby", "maternity", "cot", "nappies"], label: "Baby, Prams & Maternity", keywords: ["maxi-cosi", "ickle bubba", "jojo maman", "natural baby shower", "my 1st years", "scandiborn", "boots", "argos", "john lewis", "next", "matalan", "tu clothing", "seraphine"], digitalCat: "home-gifts" },
    { triggers: ["lego", "toys", "board game", "jellycat", "kids", "craft", "art supplies", "stationery"], label: "Toys, LEGO & Crafts", keywords: ["smyths toys", "the entertainer", "lego", "hamleys", "disney store", "hobbycraft", "ryman", "jellycat", "tonies", "early learning", "argos", "john lewis", "menkind"], digitalCat: "home-gifts" },
    { triggers: ["dog food", "cat food", "pet", "puppy", "kitten", "flea", "dog bed"], label: "Pet Food & Supplies", keywords: ["pets at home", "zooplus", "forthglade", "pooch & mutt", "lily's kitchen", "pet drugs online", "yumove", "tesco", "sainsbury", "asda", "morrisons"], digitalCat: "home-gifts" },
    { triggers: ["flowers", "bouquet", "birthday card", "gift", "present", "chocolate", "hamper", "photo book", "mug"], label: "Flowers, Cards & Gifts", keywords: ["bloom & wild", "interflora", "appleyard flowers", "prestige flowers", "eflorist", "bunches", "moonpig", "funky pigeon", "notonthehighstreet", "card factory", "hotel chocolat", "lindt", "thorntons", "oliver bonas", "photobox", "snapfish", "buyagift", "virgin experience", "red letter days", "etsy"], digitalCat: "home-gifts" },
    { triggers: ["tyres", "tire", "mot", "car service", "brakes", "car battery", "wipers", "oil", "dash cam", "car parts"], label: "Tyres, MOT & Car Parts", keywords: ["kwik fit", "halfords", "ats euromaster", "national tyres", "protyre", "just tyres", "euro car parts", "gsf car parts", "nextbase", "autodoc"], digitalCat: "travel" },
    { triggers: ["fuel", "petrol", "diesel"], label: "Fuel & Petrol Stations", keywords: ["esso"], digitalCat: "travel" },
    { triggers: ["bike", "bicycle", "e-bike", "cycling", "helmet"], label: "Bikes & Cycling", keywords: ["halfords", "evans cycles", "decathlon", "tredz", "go outdoors"], digitalCat: "fashion-online" },
    { triggers: ["protein", "creatine", "vitamins", "supplements", "huel", "pharmacy"], label: "Protein, Vitamins & Health", keywords: ["myprotein", "huel", "bulk", "the protein works", "bodybuilding warehouse", "holland & barrett", "vitabiotics", "healthspan", "boots", "superdrug", "pharmacy2u"], digitalCat: "beauty-health" },
    { triggers: ["coffee", "latte", "cappuccino", "cafe", "tea", "cake", "doughnut", "cookie"], label: "Coffee & Cafes", keywords: ["starbucks", "costa", "caffè nero", "caffe nero", "pret", "tim hortons", "krispy kreme", "millie's cookies", "hotel chocolat", "nespresso"], digitalCat: "food-delivery" },
    { triggers: ["pizza", "takeaway", "delivery", "dinner", "lunch", "burger", "chicken", "sushi", "thai", "italian", "wine"], label: "Food, Takeaway & Restaurants", keywords: ["wagamama", "nando", "pizzaexpress", "pizza hut", "domino", "papa john", "five guys", "kfc", "burger king", "wingstop", "popeyes", "prezzo", "ask italian", "zizzi", "bella italia", "bill's", "pho", "yo! sushi", "wasabi", "deliveroo", "just eat", "uber eats", "hellofresh", "gousto", "laithwaites"], digitalCat: "food-delivery" },
    { triggers: ["pub", "pubs", "pub food", "carvery", "roast", "sunday roast", "beer", "pint", "drinks", "bar", "steakhouse"], label: "Pubs, Carvery & Bars", keywords: ["greene king", "marston", "harvester", "toby carvery", "chef & brewer", "flaming grill", "sizzling", "ember inns", "beefeater", "hungry horse", "farmhouse inns", "belhaven", "heritage pubs", "stonehouse", "all bar one", "o'neill's", "nicholson's", "vintage inns", "miller & carter", "browns", "castle pubs", "brewers fayre", "table table", "cookhouse & pub", "bar + block", "slug & lettuce", "brewdog", "hickory's", "loch fyne", "metropolitan pub", "perfectdraft"], digitalCat: "food-delivery" },
    { triggers: ["groceries", "supermarket", "food shop", "weekly shop"], label: "Supermarkets & Groceries", keywords: ["tesco", "sainsbury", "asda", "marks & spencer", "morrisons", "waitrose", "iceland", "co-op", "farmfoods", "costco", "b&m", "ocado", "abel & cole", "gopuff"], digitalCat: "food-delivery" },
    { triggers: ["cinema", "film", "movie", "bowling", "theme park", "zoo", "tickets", "concert", "theatre", "day out"], label: "Cinema, Tickets & Days Out", keywords: ["odeon", "cineworld", "vue", "picturehouse", "showcase", "the light", "hollywood bowl", "lane7", "alton towers", "thorpe park", "legoland", "chessington", "sea life", "london zoo", "chester zoo", "warwick castle", "go ape", "ticketmaster", "groupon", "wowcher"], digitalCat: "travel" },
    { triggers: ["hotel", "stay", "holiday", "flight", "airport parking", "car hire", "car rental", "train", "ferry", "cruise"], label: "Hotels, Holidays & Travel", keywords: ["premier inn", "travelodge", "hilton", "best western", "malmaison", "booking.com", "airbnb", "hotels.com", "expedia", "tui", "jet2holidays", "easyjet holidays", "british airways", "virgin atlantic", "ryanair", "eurostar", "trainpal", "railcard", "national express", "enterprise", "avis", "europcar", "sixt", "holiday extras", "haven", "butlin", "parkdean", "hoseasons"], digitalCat: "travel" },
  ];

  // Quick one-tap chips shown in the Search Helper when focusing the search box
  const SEARCH_HELPER_PRODUCTS = [
    "Coffee", "Air Fryer", "Running Shoes", "TV & Headphones", "Perfume",
    "MOT & Tyres", "Sofa & Mattress", "Paint & DIY", "Hotels", "Cinema",
    "Flowers & Gifts", "Dog Food", "Laptop", "Pizza", "Pub Food"
  ];
  const SEARCH_HELPER_BRANDS = [
    "Nando's", "Starbucks", "Wagamama", "Tesco", "Halfords", "Kwik Fit", "ASOS", "Dyson"
  ];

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
    activeFilter: "all",
    activeRecommendation: null, // { label, query, keywords, digitalCat }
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
  let hoverPopup;
  let gpsMarker;
  let gpsWatchId = null;

  const el = {
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    smartDropdown: document.getElementById("smart-dropdown"),
    categoryStrip: document.getElementById("category-strip"),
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
    cardChannels: document.getElementById("card-channels"),
    cardOffer: document.getElementById("card-offer"),
    cardDetails: document.getElementById("card-details"),
    cardHowBox: document.getElementById("card-how-box"),
    cardHow: document.getElementById("card-how"),
    cardMeta: document.getElementById("card-meta"),
    cardGmaps: document.getElementById("card-gmaps"),
    cardBlc: document.getElementById("card-blc"),
    cardAppHint: document.getElementById("card-app-hint"),
    cardMyCard: document.getElementById("card-my-card"),
    cardPublicInfo: document.getElementById("card-public-info"),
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

  // Concise deal overview printed directly under each store name on the map!
  function buildShortMapDeal(offer, redemption) {
    const s = String(offer || "").trim();
    const pct = s.match(/(\d+(?:\.\d+)?%)/);
    const gbp = s.match(/(£\d+(?:\.\d+)?)/);
    if (redemption === "shopping-card") {
      return pct ? `${pct[1]} Shopping Card` : "Shopping Card deal";
    }
    if (redemption === "fuel-card") return "Fuel Card savings";
    if (pct) {
      if (/food/i.test(s)) return `${pct[1]} off food`;
      if (/bill|order/i.test(s)) return `${pct[1]} off bill`;
      if (/\bmot\b|servicing|car service/i.test(s)) return `${pct[1]} off MOT/service`;
      if (/sim|airtime|plan/i.test(s)) return `${pct[1]} off plans`;
      if (/membership/i.test(s)) return `${pct[1]} off gym`;
      if (/full price/i.test(s)) return `${pct[1]} off full price`;
      return `${pct[1]} off`;
    }
    if (gbp) {
      if (/servicing|car service/i.test(s)) return `${gbp[1]} off servicing`;
      if (/tyre/i.test(s)) return `${gbp[1]} off tyres`;
      if (/holiday/i.test(s)) return `${gbp[1]} off holidays`;
      return `${gbp[1]} off`;
    }
    if (/cinema/i.test(s)) return "Cinema vouchers";
    if (/hotel/i.test(s)) return "Hotel savings";
    return s.length > 24 ? s.slice(0, 22).trim() + "…" : s;
  }

  function extractSavingBadge(offer, redemption) {
    const text = String(offer || "");
    const pct = text.match(/(\d+(?:\.\d+)?%)/);
    const gbp = text.match(/(£\d+(?:\.\d+)?)/);
    if (redemption === "shopping-card") {
      return { text: pct ? `${pct[1]} CARD` : "SHOPPING CARD", cls: "card-type" };
    }
    if (redemption === "fuel-card") return { text: "FUEL CARD", cls: "voucher-type" };
    if (pct) return { text: `${pct[1]} OFF`, cls: redemption === "voucher" ? "voucher-type" : "" };
    if (gbp) return { text: `${gbp[1]} OFF`, cls: "voucher-type" };
    if (redemption === "voucher") return { text: "VOUCHER", cls: "voucher-type" };
    return { text: "MEMBER DEAL", cls: "" };
  }

  // Match any product or everyday need the user wants to buy -> recommended BLC stores
  function matchProductRecommendation(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    if (q.length < 2) return null;
    for (const rec of PRODUCT_RECOMMENDATIONS) {
      for (const trig of rec.triggers) {
        if (q === trig || q.includes(trig) || (q.length >= 3 && trig.startsWith(q))) {
          return { ...rec, query: rawQuery.trim() };
        }
      }
    }
    return null;
  }

  function brandMatchesKeyword(brandName, kw) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\b)${escaped}($|\\b)`, "i").test(brandName);
  }

  function getRecommendedBrandsFor(rec) {
    if (!rec || !rec.keywords) return [];
    const onMapIds = new Set(getAllPlaces().map((p) => p.brandId));
    return state.allBrands
      .filter((b) => rec.keywords.some((kw) => brandMatchesKeyword(b.name, kw)))
      .sort((a, b) => {
        const ia = rec.keywords.findIndex((kw) => brandMatchesKeyword(a.name, kw));
        const ib = rec.keywords.findIndex((kw) => brandMatchesKeyword(b.name, kw));
        const aMap = onMapIds.has(a.id) ? 0 : 1;
        const bMap = onMapIds.has(b.id) ? 0 : 1;
        if (ia !== ib) return ia - ib;
        if (aMap !== bMap) return aMap - bMap;
        return a.name.localeCompare(b.name);
      });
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
    state.compiledBrands = state.brands.map((b) => ({
      ...b,
      regex: new RegExp(b.osmRegex, "i"),
      websiteRe: b.websiteRegex ? new RegExp(b.websiteRegex, "i") : null,
    }));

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

    hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      className: "deal-hover-popup",
    });

    map.on("load", () => {
      state.mapReady = true;

      map.addSource("blc-places", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterMaxZoom: 13,
        clusterRadius: 42,
      });

      map.addSource("selected-highlight", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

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

      // Atomic two-line on-map label: bold navy Store Name + emerald green Deal Overview underneath
      map.addLayer({
        id: "unclustered-label",
        type: "symbol",
        source: "blc-places",
        minzoom: 13.5,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": [
            "format",
            ["get", "displayName"], {},
            "\n", {},
            ["get", "shortDeal"], { "font-scale": 0.88, "text-color": "#047857" },
          ],
          "text-font": ["Noto Sans Bold"],
          "text-size": 11.5,
          "text-line-height": 1.15,
          "text-max-width": 14,
          "text-offset": [0, 1.1],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: {
          "text-color": "#0b2545",
          "text-halo-color": "#ffffff",
          "text-halo-width": 2.0,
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
          if (place) {
            hoverPopup.remove();
            selectPlace(place, false);
          }
        });

        map.on("mouseenter", layer, (e) => {
          if (state.pickMode) return;
          map.getCanvas().style.cursor = "pointer";
          const feat = e.features && e.features[0];
          if (!feat) return;
          const p = getAllPlaces().find((x) => x.id === feat.properties.id);
          if (!p) return;
          const how = window.BlcExporter.REDEMPTION_LABELS[p.redemption] || "";
          hoverPopup
            .setLngLat([p.lon, p.lat])
            .setHTML(
              `<div class="hover-card-name">${esc(p.displayName)}</div>` +
                `<div class="hover-card-deal">${esc(p.offer)}</div>` +
                `<div class="hover-card-how">${esc(how)} · Click for details</div>`
            )
            .addTo(map);
        });

        map.on("mouseleave", layer, () => {
          if (!state.pickMode) map.getCanvas().style.cursor = "";
          hoverPopup.remove();
        });
      });

      map.on("mouseenter", "clusters", () => {
        if (!state.pickMode) map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "clusters", () => {
        if (!state.pickMode) map.getCanvas().style.cursor = "";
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

    setStatus("warn", "Tap 'My Location' or search a UK postcode / item to buy");
  }

  async function locateMeNow() {
    setStatus("loading", "Finding your live GPS location...");
    try {
      const gps = await requestGps(9000);
      state.userGps = gps;
      placeGpsMarker(gps.lat, gps.lon);
      startLiveGpsWatch();
      saveStorage(LAST_LOC_KEY, gps);
      map.flyTo({ center: [gps.lon, gps.lat], zoom: 14.6, duration: 750 });
    } catch {
      setStatus("error", "Location access blocked — search a postcode or pan the map");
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
    // 1. Check website / contact:website first (pinpoints exact sub-brand e.g. Farmhouse Inns / Stonehouse / Greene King on locally named pubs!)
    const site = (tags.website || tags["contact:website"] || "").trim();
    if (site) {
      let parentMatch = null;
      for (const b of state.compiledBrands) {
        if (b.websiteRe && b.websiteRe.test(site)) {
          if (b.id === "greene-king" || b.id === "marstons") parentMatch = b;
          else return b;
        }
      }
      if (parentMatch) return parentMatch;
    }

    // 2. Check brand, name, then operator (preferring specific sub-brand over parent operator)
    const candidates = [tags.brand, tags.name, tags.operator].filter(Boolean);
    let fallback = null;
    for (const c of candidates) {
      const trimmed = c.trim();
      for (const b of state.compiledBrands) {
        if (b.regex.test(trimmed)) {
          if (b.id === "greene-king" || b.id === "marstons") fallback = fallback || b;
          else return b;
        }
      }
    }
    return fallback;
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
        details: brand.details || "",
        howToUse: brand.howToUse || "",
        channels: brand.channels || [],
        shortDeal: buildShortMapDeal(brand.offer, brand.redemption),
        appUrl: brand.appUrl || brand.blcUrl,
        blcUrl: brand.appUrl || brand.blcUrl,
        publicUrl: brand.publicUrl || "",
        lat,
        lon,
        address,
        openingHours: tags.opening_hours || "",
        phone: tags.phone || tags["contact:phone"] || "",
        website: tags.website || tags["contact:website"] || "",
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
      setStatus("warn", "Zoom in closer to see deals on the map");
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

    setStatus("loading", "Loading Blue Light Card deals here...");
    const pat = state.brands.map((br) => `(${br.osmRegex})`).join("|");
    const webPat = state.brands
      .filter((br) => br.websiteRegex)
      .map((br) => `(${br.websiteRegex})`)
      .join("|");
    const bboxStr = `${fetchBox.s.toFixed(5)},${fetchBox.w.toFixed(5)},${fetchBox.n.toFixed(5)},${fetchBox.e.toFixed(5)}`;
    const webClauses = webPat
      ? `\n  node(${bboxStr})["website"~"${webPat}",i];\n  way(${bboxStr})["website"~"${webPat}",i];`
      : "";
    const query = `[out:json][timeout:25];
(
  node(${bboxStr})["name"~"${pat}",i];
  way(${bboxStr})["name"~"${pat}",i];
  node(${bboxStr})["brand"~"${pat}",i];
  way(${bboxStr})["brand"~"${pat}",i];
  node(${bboxStr})["operator"~"${pat}",i];
  way(${bboxStr})["operator"~"${pat}",i];${webClauses}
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
      shortDeal: buildShortMapDeal(pin.offer, "in-store"),
      blcUrl: "https://www.bluelightcard.co.uk/en/local-offers",
      distanceKm: haversineKm(ref.lat, ref.lon, pin.lat, pin.lon),
    }));
    return [...state.osmPlaces, ...customs];
  }

  function matchesActiveFilters(p) {
    const filt = FILTERS.find((f) => f.id === state.activeFilter) || FILTERS[0];
    if (filt.inStoreOnly && p.redemption !== "in-store") return false;
    if (filt.categories && p.category !== "custom" && !filt.categories.includes(p.category)) {
      return false;
    }
    if (filt.subcategories && p.category !== "custom" && !filt.subcategories.includes(p.subcategory)) {
      return false;
    }
    if (state.activeRecommendation && state.activeRecommendation.keywords) {
      if (
        !state.activeRecommendation.keywords.some(
          (kw) => brandMatchesKeyword(p.brandName, kw) || brandMatchesKeyword(p.displayName, kw)
        )
      ) {
        return false;
      }
    } else if (state.textFilter) {
      const hay = `${p.displayName} ${p.brandName} ${p.offer} ${p.address} ${p.subcategory}`.toLowerCase();
      if (!hay.includes(state.textFilter.toLowerCase())) return false;
    }
    return true;
  }

  function getFilteredMapPlaces() {
    return getAllPlaces().filter(matchesActiveFilters);
  }

  function getVisiblePlaces() {
    const b = state.mapReady ? map.getBounds() : null;
    return getFilteredMapPlaces().filter((p) => !b || b.contains([p.lon, p.lat]));
  }

  function getMatchingOnlineBrands() {
    const filt = FILTERS.find((f) => f.id === state.activeFilter) || FILTERS[0];
    return state.allBrands.filter((b) => {
      if (state.activeRecommendation && state.activeRecommendation.keywords) {
        return state.activeRecommendation.keywords.some((kw) => brandMatchesKeyword(b.name, kw));
      }
      if (state.textFilter) {
        return `${b.name} ${b.offer}`.toLowerCase().includes(state.textFilter.toLowerCase());
      }
      if (filt.digitalCat && filt.digitalCat !== "all") {
        return b.digitalCategory === filt.digitalCat && b.mode === "digital";
      }
      return b.mode === "digital";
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
          shortDeal: p.shortDeal || buildShortMapDeal(p.offer, p.redemption),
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

  function renderCategoryStrip() {
    el.categoryStrip.innerHTML = FILTERS.map((f) => {
      const active = state.activeFilter === f.id;
      return `<button type="button" class="moment-chip ${f.inStoreOnly ? "flash-only" : ""} ${
        active ? "active" : ""
      }" data-filter="${esc(f.id)}">${esc(f.label)}</button>`;
    }).join("");

    el.categoryStrip.querySelectorAll(".moment-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeFilter = btn.dataset.filter;
        state.activeRecommendation = null;
        state.textFilter = "";
        el.searchInput.value = "";
        el.clearSearchBtn.classList.add("hidden");
        renderAll();
      });
    });
  }

  function renderCarousel(inView) {
    const contextLabel = state.activeRecommendation
      ? state.activeRecommendation.label
      : state.textFilter
      ? `"${state.textFilter}"`
      : (FILTERS.find((f) => f.id === state.activeFilter) || FILTERS[0]).label;

    el.trayTitle.textContent = `${inView.length} deal${inView.length === 1 ? "" : "s"} on screen`;
    el.exportPinCount.textContent = String(inView.length);

    const onlineCount = getMatchingOnlineBrands().length;
    el.onlineBridgeText.textContent =
      state.activeRecommendation
        ? `See ${onlineCount} recommended stores for ${state.activeRecommendation.label}`
        : state.activeFilter === "all" && !state.textFilter
        ? `Browse ${onlineCount} online-only deals`
        : `Browse ${onlineCount} online deals`;

    if (state.mapReady && map.getZoom() >= MIN_SCAN_ZOOM) {
      const prefix = contextLabel === "All Deals" ? "Blue Light Card" : contextLabel;
      setStatus("ok", `${inView.length} ${prefix} deal${inView.length === 1 ? "" : "s"} in view`);
    }

    if (!inView.length) {
      el.dealCarousel.innerHTML = `<div class="tile-empty">No nearby stores match <strong>${esc(
        contextLabel
      )}</strong> in this map view. Pan/zoom out slightly, or click <strong>${esc(
        el.onlineBridgeText.textContent
      )}</strong> for online retailers with a Blue Light discount.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    inView.slice(0, 60).forEach((p) => {
      const badge = extractSavingBadge(p.offer, p.redemption);
      const how = window.BlcExporter.REDEMPTION_LABELS[p.redemption] || "";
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
        <div style="font-size:11px;color:var(--ink-soft);margin-top:auto;">${esc(how)}</div>
      `;
      tile.addEventListener("click", () => selectPlace(p, true));
      frag.appendChild(tile);
    });
    el.dealCarousel.innerHTML = "";
    el.dealCarousel.appendChild(frag);
  }

  function buildFallbackAppUrl(name) {
    return `https://www.bluelightcard.co.uk/search?q=${encodeURIComponent(name || "Blue Light Card")}`;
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
    const brandLabel = p.brandName || p.displayName;
    const appLink = p.appUrl || p.blcUrl || buildFallbackAppUrl(brandLabel);
    const isDirectCompany = appLink.includes("/company?cid=");

    el.cardSaving.textContent = badge.text;
    el.cardSaving.className = "saving-pill " + badge.cls;
    el.cardCat.textContent = cat.shortLabel || cat.label;
    el.cardCat.style.background = cat.color;
    el.cardDist.textContent = formatMiles(p.distanceKm);
    el.cardName.textContent = p.displayName;

    // Channel tags + direct BLC app link badge
    const chans = Array.isArray(p.channels) && p.channels.length ? p.channels : [redLabel].filter(Boolean);
    const chipHtml = [
      `<span class="channel-chip direct">${isDirectCompany ? "Direct BLC App Page" : "BLC App Search Link"}</span>`,
      ...chans.map((c) => `<span class="channel-chip">${esc(c)}</span>`),
    ].join("");
    el.cardChannels.innerHTML = chipHtml;

    // Full deal overview + richer description
    el.cardOffer.textContent = p.offer;
    if (p.details && p.details.toLowerCase() !== String(p.offer || "").toLowerCase()) {
      el.cardDetails.textContent = p.details;
      el.cardDetails.classList.remove("hidden");
    } else {
      el.cardDetails.textContent = "";
      el.cardDetails.classList.add("hidden");
    }

    // Step-by-step how to claim
    const howText =
      p.howToUse ||
      (p.redemption === "in-store"
        ? `Show your physical or digital Blue Light Card at the till before paying. Tap Open ${brandLabel} in BLC App to check current terms.`
        : `Tap Open ${brandLabel} in BLC App to view live member discount rates, codes, or Shopping Cards.`);
    el.cardHow.textContent = howText;

    // Branch details (Type, Address, Hours, Phone, Website)
    const metaRows = [];
    if (p.subcategory) metaRows.push(`<div class="card-meta-row"><strong>Type:</strong> <span>${esc(p.subcategory)}</span></div>`);
    if (p.address) metaRows.push(`<div class="card-meta-row"><strong>Address:</strong> <span>${esc(p.address)}</span></div>`);
    if (p.openingHours) metaRows.push(`<div class="card-meta-row"><strong>Hours:</strong> <span>${esc(p.openingHours)}</span></div>`);
    if (p.phone) {
      metaRows.push(
        `<div class="card-meta-row"><strong>Phone:</strong> <a href="tel:${esc(p.phone.replace(/\s+/g, ""))}">${esc(
          p.phone
        )}</a></div>`
      );
    }
    if (p.website && /^https?:\/\//i.test(p.website)) {
      metaRows.push(
        `<div class="card-meta-row"><strong>Store site:</strong> <a href="${esc(
          p.website
        )}" target="_blank" rel="noopener noreferrer">${esc(p.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""))}</a></div>`
      );
    }
    el.cardMeta.innerHTML = metaRows.join("");
    el.cardMeta.classList.toggle("hidden", !metaRows.length);

    // Primary direct app deep link + explanatory hint
    el.cardBlc.href = appLink;
    el.cardBlc.textContent = `Open ${brandLabel} in BLC App →`;
    el.cardAppHint.textContent = isDirectCompany
      ? `Opens the ${brandLabel} offer page directly inside your logged-in Blue Light Card app`
      : `Opens ${brandLabel} search directly inside your logged-in Blue Light Card app`;

    // Secondary buttons: Directions, Show My Digital Card in BLC App, and Public Web Info
    el.cardGmaps.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${p.displayName} ${p.lat.toFixed(6)},${p.lon.toFixed(6)}`
    )}`;
    el.cardMyCard.href = "https://www.bluelightcard.co.uk/your-card";
    if (p.publicUrl) {
      el.cardPublicInfo.href = p.publicUrl;
      el.cardPublicInfo.classList.remove("hidden");
    } else {
      el.cardPublicInfo.classList.add("hidden");
    }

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

  // Guided Search Helper (on focus when empty) + Live Product Recommendation & Store Finder (while typing)
  function renderSmartDropdown(raw) {
    const q = raw.trim();

    if (!q) {
      el.smartDropdown.innerHTML =
        `<div class="search-help-header">
          <strong>What are you looking to buy or visit?</strong><br />
          Type an item (e.g. <em>air fryer, running shoes, sofa, perfume</em>) for Blue Light store recommendations, a brand (<em>Nando's, ASOS</em>), or any UK postcode/town.
        </div>` +
        `<div class="drop-group-title">Popular things to buy (tap for store recommendations)</div>` +
        `<div class="help-chip-grid">${SEARCH_HELPER_PRODUCTS.map(
          (item) => `<button type="button" class="help-chip" data-help-q="${esc(item)}">${esc(item)}</button>`
        ).join("")}</div>` +
        `<div class="drop-group-title">Popular Blue Light Card brands</div>` +
        `<div class="help-chip-grid">${SEARCH_HELPER_BRANDS.map(
          (brand) => `<button type="button" class="help-chip" data-help-q="${esc(brand)}">${esc(brand)}</button>`
        ).join("")}</div>`;
      el.smartDropdown.classList.remove("hidden");

      el.smartDropdown.querySelectorAll(".help-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          el.searchInput.value = btn.dataset.helpQ;
          el.clearSearchBtn.classList.remove("hidden");
          runSearchSubmit(btn.dataset.helpQ);
        });
      });
      return;
    }

    const low = q.toLowerCase();
    const sections = [];

    // 1. Product-to-Store Recommendations ("Where to buy <product> with a BLC discount")
    const rec = matchProductRecommendation(low);
    if (rec) {
      const recBrands = getRecommendedBrandsFor(rec);
      const mapPlacesNow = getAllPlaces().filter((p) =>
        rec.keywords.some((kw) => brandMatchesKeyword(p.brandName, kw) || brandMatchesKeyword(p.displayName, kw))
      );
      const previewNames = recBrands.slice(0, 5).map((b) => b.name).join(", ");
      sections.push(
        `<div class="drop-group-title">Where to buy &ldquo;${esc(q)}&rdquo; with Blue Light Card</div>` +
          `<button type="button" class="drop-item" data-action="rec">
            <span class="drop-item-main">
              <span class="drop-item-title">${esc(rec.label)} &mdash; ${recBrands.length} stores (${mapPlacesNow.length} nearby on map)</span>
              <span class="drop-item-sub">Try: ${esc(previewNames || "Blue Light partners")}</span>
            </span>
            <span class="drop-tag green">Show all</span>
          </button>` +
          recBrands
            .slice(0, 4)
            .map((b) => {
              const nearCount = mapPlacesNow.filter((p) => p.brandId === b.id).length;
              return `<button type="button" class="drop-item" data-action="brand" data-name="${esc(b.name)}" data-mode="${esc(
                b.mode
              )}">
                <span class="drop-item-main">
                  <span class="drop-item-title">${esc(b.name)}</span>
                  <span class="drop-item-sub">${esc(b.offer)}</span>
                </span>
                <span class="drop-tag ${nearCount ? "green" : ""}">${nearCount ? `${nearCount} nearby` : "Online"}</span>
              </button>`;
            })
            .join("")
      );
    }

    // 2. Direct nearby physical matches in current view
    const nearbyHits = getAllPlaces()
      .filter((p) => `${p.displayName} ${p.brandName}`.toLowerCase().includes(low))
      .slice(0, 3);
    if (nearbyHits.length) {
      sections.push(
        `<div class="drop-group-title">Nearby on Map</div>` +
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

    // 3. Direct brand matches across all 629 physical + online BLC brands
    const brandHits = state.allBrands
      .filter((b) => b.name.toLowerCase().includes(low))
      .slice(0, 4);
    if (brandHits.length) {
      sections.push(
        `<div class="drop-group-title">Blue Light Card Brands</div>` +
          brandHits
            .map(
              (b) => `<button type="button" class="drop-item" data-action="brand" data-name="${esc(b.name)}" data-mode="${esc(
                b.mode
              )}">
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

    // 4. Jump to UK town/postcode
    sections.push(
      `<div class="drop-group-title">Move Map to UK Location</div>` +
        `<button type="button" class="drop-item" data-action="location" data-q="${esc(q)}">
          <span class="drop-item-main">
            <span class="drop-item-title">Go to &ldquo;${esc(q)}&rdquo; on the map</span>
            <span class="drop-item-sub">Search UK postcode, town, or street</span>
          </span>
          <span class="drop-tag">Move map</span>
        </button>`
    );

    el.smartDropdown.innerHTML = sections.join("");
    el.smartDropdown.classList.remove("hidden");

    el.smartDropdown.querySelectorAll(".drop-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.action;
        hideDropdown();
        if (act === "rec" && rec) {
          applyRecommendation(rec);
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
            state.activeFilter = "all";
            state.activeRecommendation = null;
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

  function applyRecommendation(rec) {
    if (!rec) return;
    state.activeFilter = "all";
    state.activeRecommendation = rec;
    state.textFilter = "";
    el.searchInput.value = rec.query || rec.label;
    el.clearSearchBtn.classList.remove("hidden");
    renderAll();

    // If no physical stores sell it in the current viewport (e.g. online-heavy product), open recommended online stores!
    if (!getVisiblePlaces().length) {
      state.digitalSearch = rec.query || rec.label;
      state.digitalMode = "all";
      state.digitalCategory = "all";
      el.digitalSearch.value = state.digitalSearch;
      openDrawer("digital");
      renderDigitalDrawer();
    }
  }

  async function jumpToUkQuery(q) {
    setStatus("loading", `Moving map to "${q}"...`);
    const loc = await resolveUkPlace(q);
    if (loc) {
      state.activeRecommendation = null;
      state.textFilter = "";
      el.searchInput.value = loc.label;
      el.clearSearchBtn.classList.remove("hidden");
      map.flyTo({ center: [loc.lon, loc.lat], zoom: 14.3, duration: 750 });
      return true;
    }
    setStatus("warn", `Couldn't find UK place "${q}"`);
    return false;
  }

  async function runSearchSubmit(raw) {
    hideDropdown();
    const q = raw.trim();
    if (!q) {
      state.activeRecommendation = null;
      state.textFilter = "";
      el.clearSearchBtn.classList.add("hidden");
      renderAll();
      return;
    }
    el.searchInput.blur();
    el.clearSearchBtn.classList.remove("hidden");

    // 1. Check product / what-to-buy recommendations first!
    const rec = matchProductRecommendation(q);
    if (rec) {
      applyRecommendation(rec);
      return;
    }

    // 2. Online-only exact brand name
    const exactBrand = state.allBrands.find((b) => b.name.toLowerCase() === q.toLowerCase());
    if (exactBrand && exactBrand.mode === "digital") {
      state.digitalSearch = q;
      el.digitalSearch.value = q;
      openDrawer("digital");
      renderDigitalDrawer();
      return;
    }

    // 3. UK postcode or known city
    const isPostcodeLike = /^[a-z]{1,2}\d/i.test(q) || Boolean(UK_CITY_PRESETS[q.toLowerCase()]);
    if (isPostcodeLike) {
      await jumpToUkQuery(q);
      return;
    }

    // 4. Filter visible map stores, or fall back to UK location / Online brand directory
    state.activeFilter = "all";
    state.activeRecommendation = null;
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
  }

  function renderDigitalDrawer() {
    const nearbyCounts = new Map();
    for (const p of getVisiblePlaces()) {
      nearbyCounts.set(p.brandId, (nearbyCounts.get(p.brandId) || 0) + 1);
    }

    const catEntries = [["all", { label: "All Categories" }], ...Object.entries(state.digitalCategories)];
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
    const rec = q ? matchProductRecommendation(q) : null;
    const filtered = state.allBrands.filter((b) => {
      if (state.digitalMode === "digital" && b.mode !== "digital") return false;
      if (state.digitalMode === "physical" && b.mode === "digital") return false;
      if (state.digitalMode === "favs" && !state.favBrandIds.has(b.id)) return false;
      if (state.digitalCategory !== "all" && b.digitalCategory !== state.digitalCategory) return false;
      if (q) {
        const hay = `${b.name} ${b.offer}`.toLowerCase();
        const direct = hay.includes(q);
        const syn = rec && rec.keywords && rec.keywords.some((kw) => brandMatchesKeyword(b.name, kw));
        if (!direct && !syn) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const fa = state.favBrandIds.has(a.id) ? 0 : 1;
      const fb = state.favBrandIds.has(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      if (rec && rec.keywords) {
        const ia = rec.keywords.findIndex((kw) => brandMatchesKeyword(a.name, kw));
        const ib = rec.keywords.findIndex((kw) => brandMatchesKeyword(b.name, kw));
        const ra = ia === -1 ? 999 : ia;
        const rb = ib === -1 ? 999 : ib;
        if (ra !== rb) return ra - rb;
      }
      const na = nearbyCounts.get(a.id) || 0;
      const nb = nearbyCounts.get(b.id) || 0;
      if (na !== nb) return nb - na;
      return a.name.localeCompare(b.name);
    });

    el.dtabDigitalCount.textContent = String(filtered.length);

    if (!filtered.length) {
      el.digitalList.innerHTML = `<div class="empty-box">No matching Blue Light Card brands found for &ldquo;${esc(
        state.digitalSearch
      )}&rdquo;.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    if (rec) {
      const banner = document.createElement("div");
      banner.style.cssText =
        "padding:10px 12px;border-radius:11px;background:var(--blue-soft);color:var(--navy);font-size:12.5px;font-weight:600;line-height:1.4;";
      banner.textContent = `Recommended Blue Light Card stores for "${state.digitalSearch}" (${rec.label}):`;
      frag.appendChild(banner);
    }

    filtered.slice(0, 200).forEach((b) => {
      const near = nearbyCounts.get(b.id) || 0;
      const isFav = state.favBrandIds.has(b.id);
      const appLink = b.appUrl || b.blcUrl || buildFallbackAppUrl(b.name);
      const isDirect = appLink.includes("/company?cid=");
      const chans = Array.isArray(b.channels) && b.channels.length ? b.channels : [];
      const chipRow = [
        `<span class="channel-chip direct">${isDirect ? "Direct BLC App Page" : "BLC App Search"}</span>`,
        ...chans.map((c) => `<span class="channel-chip">${esc(c)}</span>`),
      ].join("");
      const showDetails = b.details && b.details.toLowerCase() !== String(b.offer || "").toLowerCase();
      const card = document.createElement("article");
      card.className = "list-card";
      card.innerHTML = `
        <div class="list-card-top">
          <div class="list-card-name">${esc(b.name)}</div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mini-pill ${b.mode === "digital" ? "online" : ""}">${
        b.mode === "digital" ? "Online" : near ? `${near} nearby` : "In-store"
      }</span>
            <button type="button" class="fav-star ${isFav ? "on" : ""}" aria-label="Save favourite">&#9733;</button>
          </div>
        </div>
        <div class="channel-row" style="margin:6px 0 4px;">${chipRow}</div>
        <p class="list-card-offer" style="font-weight:600;color:var(--navy);">${esc(b.offer)}</p>
        ${showDetails ? `<p class="list-card-details">${esc(b.details)}</p>` : ""}
        ${b.howToUse ? `<div class="list-card-how"><strong>How to claim:</strong> ${esc(b.howToUse)}</div>` : ""}
        <div class="list-card-actions">
          <a class="action-btn primary" style="padding:7px 11px;font-size:12px;" href="${esc(
            appLink
          )}" target="_blank" rel="noopener noreferrer">Open ${esc(b.name)} in BLC App &rarr;</a>
          ${
            near
              ? `<button type="button" class="action-btn secondary show-map-btn" style="padding:7px 11px;font-size:12px;">Show on map</button>`
              : ""
          }
          ${
            b.publicUrl
              ? `<a class="mini-btn-secondary" href="${esc(
                  b.publicUrl
                )}" target="_blank" rel="noopener noreferrer">Web Info</a>`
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
          state.activeFilter = "all";
          state.activeRecommendation = null;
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
    renderCategoryStrip();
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
    // Open Guided Search Helper immediately when tapping/focusing the search box!
    el.searchInput.addEventListener("focus", () => {
      renderSmartDropdown(el.searchInput.value);
    });

    el.searchInput.addEventListener("input", () => {
      const v = el.searchInput.value;
      el.clearSearchBtn.classList.toggle("hidden", !v.trim());
      renderSmartDropdown(v);
    });

    el.searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        hideDropdown();
        el.searchInput.blur();
      } else if (e.key === "Enter") {
        e.preventDefault();
        hideDropdown();
        runSearchSubmit(el.searchInput.value);
      }
    });

    // Close dropdown when clicking outside search-wrap
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-wrap")) hideDropdown();
    });

    el.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      hideDropdown();
      runSearchSubmit(el.searchInput.value);
    });

    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      state.activeRecommendation = null;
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
      const filt = FILTERS.find((f) => f.id === state.activeFilter) || FILTERS[0];
      if (state.activeRecommendation) {
        state.digitalMode = "all";
        state.digitalCategory = "all";
        state.digitalSearch = state.activeRecommendation.query || state.activeRecommendation.label;
      } else {
        state.digitalMode = "digital";
        state.digitalCategory = filt.digitalCat || "all";
        state.digitalSearch = state.textFilter || "";
      }
      el.digitalSearch.value = state.digitalSearch;
      el.digitalModes.querySelectorAll(".seg-btn").forEach((x) => {
        x.classList.toggle("active", x.dataset.mode === state.digitalMode);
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
      setStatus("ok", "Saved local Blue Light Card deal");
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
      setStatus("ok", `Added ${added} local Blue Light Card deal${added === 1 ? "" : "s"}`);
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
        appUrl: buildFallbackAppUrl(name),
        blcUrl: buildFallbackAppUrl(name),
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
