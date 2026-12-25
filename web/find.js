/* Finding things: which brand, item or place a search means, and which mapped places are really a deal.
   No page code in here, so it can be tested on its own (tests/index.html). */
(function (root) {
  "use strict";

  // Name shown, words people type, brands that sell it.
  const ITEMS = [
    ["Air Fryers & Kitchen Gear", ["air fryer", "airfryer", "kettle", "toaster", "blender", "cookware", "pan", "pots", "kitchen appliance", "slow cooker"],
      ["ninja", "currys", "argos", "ao", "lakeland", "procook", "john lewis", "very", "dunelm", "the range", "sage", "appliances direct"]],
    ["Coffee Machines & Pods", ["coffee machine", "espresso", "coffee pods"],
      ["nespresso", "sage", "currys", "argos", "ao", "john lewis", "lakeland", "very"]],
    ["Vacuums & Floorcare", ["vacuum", "hoover", "cordless vacuum", "carpet cleaner"],
      ["shark", "dyson", "vax", "eufy", "currys", "ao", "argos", "john lewis", "very"]],
    ["Home Appliances", ["washing machine", "fridge", "freezer", "dishwasher", "tumble dryer", "oven", "microwave", "appliance"],
      ["ao", "currys", "beko", "lg", "samsung", "marks electrical", "appliances direct", "john lewis", "argos", "very", "hughes"]],
    ["TVs, Headphones & Audio", ["tv", "television", "oled", "soundbar", "speaker", "headphones", "earbuds", "audio"],
      ["currys", "samsung", "sony", "bose", "jbl", "sonos", "lg", "ao", "argos", "john lewis", "very", "apple", "hughes"]],
    ["Laptops, Tablets & Tech", ["laptop", "macbook", "chromebook", "pc", "computer", "monitor", "tablet", "ipad", "printer", "ink"],
      ["currys", "apple", "dell", "hp", "lenovo", "acer", "samsung", "laptops direct", "ao", "argos", "john lewis", "very", "cartridge people"]],
    ["Phones, SIM Plans & Cases", ["iphone", "phone", "smartphone", "mobile", "sim", "airtime", "phone case"],
      ["ee", "o2", "vodafone", "three", "carphone warehouse", "apple", "samsung", "id mobile", "mobiles.co.uk", "currys", "casetify", "burga", "musicmagpie"]],
    ["Gaming & Consoles", ["playstation", "ps5", "xbox", "nintendo", "gaming", "video game", "controller"],
      ["playstation", "game", "cdkeys", "currys", "argos", "very", "smyths toys", "john lewis"]],
    ["Broadband, VPN & Bills", ["broadband", "wifi", "internet", "vpn", "energy", "gas", "electric"],
      ["virgin media", "ee", "vodafone", "british gas", "nordvpn", "surfshark"]],
    ["Mattresses, Beds & Bedding", ["mattress", "bed", "duvet", "bedding", "pillow"],
      ["simba sleep", "emma", "bensons for beds", "dusk", "dunelm", "john lewis", "wayfair", "very", "argos", "the white company", "noa & nani"]],
    ["Sofas & Furniture", ["sofa", "couch", "furniture", "table", "chair", "wardrobe", "desk", "bookshelf"],
      ["sofa club", "furniture village", "furniture123", "wayfair", "dunelm", "john lewis", "cotswold company", "roseland furniture", "la redoute", "argos", "very", "the range"]],
    ["Decorating, Paint & Home", ["paint", "wallpaper", "decorating", "blinds", "rug", "tiles", "lighting", "lamp", "radiator", "bathroom"],
      ["b&q", "wickes", "brewers", "homebase", "topps tiles", "blinds 2go", "ruggable", "i love wallpaper", "lighting direct", "plumbworld", "best heating", "dunelm", "the range"]],
    ["DIY, Tools & Garden", ["drill", "tools", "diy", "timber", "screws", "shed", "garden", "plants", "lawnmower", "bbq", "pizza oven"],
      ["b&q", "screwfix", "wickes", "homebase", "travis perkins", "ooni", "the range", "gardening express", "thompson & morgan", "j. parker", "aosom", "vonhaus"]],
    ["Trainers & Running Shoes", ["running shoes", "trainers", "sneakers", "football boots", "gym shoes"],
      ["jd sports", "nike", "adidas", "new balance", "hoka", "on running", "asics", "sportsshoes", "sports direct", "decathlon", "schuh", "foot locker", "footasylum", "office", "size?", "offspring", "skechers", "vans", "converse", "reebok", "puma", "asos"]],
    ["Shoes & Boots", ["boots", "shoes", "sandals", "heels", "loafers", "footwear", "crocs", "uggs", "wellies"],
      ["clarks", "schuh", "dr. martens", "timberland", "office", "dune london", "kurt geiger", "pavers", "charles clinkard", "jones bootmaker", "crocs", "ugg", "birkenstock", "fitflop", "kickers", "asos", "next", "john lewis"]],
    ["Coats, Outdoor & Camping", ["coat", "jacket", "waterproof", "fleece", "outdoor", "hiking", "camping", "tent", "sleeping bag", "dryrobe"],
      ["go outdoors", "blacks", "millets", "mountain warehouse", "cotswold outdoor", "the north face", "berghaus", "regatta", "craghoppers", "trespass", "tog24", "decathlon", "dryrobe", "tentbox", "fatface", "seasalt"]],
    ["Suits & Menswear", ["suit", "shirt", "tie", "menswear", "tuxedo", "wedding suit"],
      ["moss", "charles tyrwhitt", "hawes & curtis", "suit direct", "next", "marks & spencer", "ted baker", "paul smith", "burton", "mainline menswear", "flannels", "john lewis"]],
    ["Gymwear & Fitness", ["gymwear", "leggings", "sportswear", "activewear", "tracksuit", "gym"],
      ["gymshark", "gym king", "lululemon", "sweaty betty", "adanola", "tala", "aybl", "jd sports", "nike", "adidas", "under armour", "decathlon", "puregym", "the gym group", "nuffield health", "bannatyne", "peloton"]],
    ["Clothes & Fashion", ["jeans", "dress", "clothes", "clothing", "jumper", "hoodie", "fashion", "lingerie", "pyjamas", "underwear"],
      ["new look", "primark", "next", "zara", "h&m", "river island", "matalan", "tk maxx", "levi", "marks & spencer", "asos", "boohoo", "mango", "superdry", "monsoon", "hobbs", "white stuff", "fatface", "boux avenue", "ann summers", "lounge", "boden", "very"]],
    ["Perfume & Aftershave", ["perfume", "aftershave", "cologne", "fragrance"],
      ["the perfume shop", "the fragrance shop", "boots", "superdrug", "sephora", "space nk", "lookfantastic", "allbeauty", "jo malone", "penhaligon", "molton brown", "john lewis", "selfridges", "harvey nichols"]],
    ["Makeup, Skincare & Beauty", ["makeup", "skincare", "beauty", "cosmetics", "moisturiser", "serum", "shampoo"],
      ["boots", "superdrug", "sephora", "space nk", "lookfantastic", "cult beauty", "allbeauty", "charlotte tilbury", "clarins", "clinique", "elemis", "mac cosmetics", "no7", "lush", "the body shop", "rituals", "neal's yard", "liz earle"]],
    ["Hair & Personal Electricals", ["hair straighteners", "hair dryer", "curler", "airwrap", "toothbrush", "shaver", "razor"],
      ["ghd", "dyson", "shark", "boots", "superdrug", "lookfantastic", "currys", "oral-b", "philips", "braun", "argos", "john lewis"]],
    ["Watches & Jewellery", ["watch", "ring", "necklace", "bracelet", "earrings", "jewellery", "jewelry", "smartwatch", "garmin"],
      ["goldsmiths", "beaverbrooks", "h. samuel", "ernest jones", "pandora", "swarovski", "chisholm hunter", "garmin", "abbott lyon", "monica vinader", "missoma", "astrid & miyu", "clogau", "argento", "john lewis"]],
    ["Glasses, Sunglasses & Lenses", ["glasses", "sunglasses", "opticians", "contact lenses", "eye test"],
      ["vision express", "glasses direct", "boots", "ray-ban", "sunglass hut", "oakley", "feel good contacts", "lenstore"]],
    ["Suitcases, Bags & Luggage", ["suitcase", "luggage", "backpack", "bag", "handbag", "rucksack"],
      ["antler", "american tourister", "it luggage", "aerolite", "radley", "osprey london", "aspinal", "michael kors", "kate spade", "tk maxx", "john lewis", "argos", "matalan"]],
    ["Baby, Prams & Maternity", ["pram", "pushchair", "buggy", "car seat", "baby", "maternity", "cot", "nappies"],
      ["maxi-cosi", "ickle bubba", "jojo maman", "natural baby shower", "my 1st years", "scandiborn", "boots", "argos", "john lewis", "next", "matalan", "tu clothing", "seraphine"]],
    ["Toys, LEGO & Crafts", ["lego", "toys", "board game", "jellycat", "kids", "craft", "art supplies", "stationery"],
      ["smyths toys", "the entertainer", "lego", "hamleys", "disney store", "hobbycraft", "ryman", "jellycat", "tonies", "early learning", "argos", "john lewis", "menkind"]],
    ["Pet Food & Supplies", ["dog food", "cat food", "pet", "puppy", "kitten", "flea", "dog bed"],
      ["pets at home", "zooplus", "forthglade", "pooch & mutt", "lily's kitchen", "pet drugs online", "yumove", "tesco", "sainsbury", "asda", "morrisons"]],
    ["Flowers, Cards & Gifts", ["flowers", "bouquet", "birthday card", "gift", "present", "chocolate", "hamper", "photo book", "mug"],
      ["bloom & wild", "interflora", "appleyard flowers", "prestige flowers", "eflorist", "bunches", "moonpig", "funky pigeon", "notonthehighstreet", "card factory", "hotel chocolat", "lindt", "thorntons", "oliver bonas", "photobox", "snapfish", "buyagift", "virgin experience", "red letter days", "etsy"]],
    ["Tyres, MOT & Car Parts", ["tyres", "tire", "mot", "car service", "brakes", "car battery", "wipers", "oil", "dash cam", "car parts"],
      ["kwik fit", "halfords", "ats euromaster", "national tyres", "protyre", "just tyres", "euro car parts", "gsf car parts", "nextbase", "autodoc"]],
    ["Fuel & Petrol Stations", ["fuel", "petrol", "diesel"],
      ["esso"]],
    ["Bikes & Cycling", ["bike", "bicycle", "e-bike", "cycling", "helmet"],
      ["halfords", "evans cycles", "decathlon", "tredz", "go outdoors"]],
    ["Protein, Vitamins & Health", ["protein", "creatine", "vitamins", "supplements", "huel", "pharmacy"],
      ["myprotein", "huel", "bulk", "the protein works", "bodybuilding warehouse", "holland & barrett", "vitabiotics", "healthspan", "boots", "superdrug", "pharmacy2u"]],
    ["Coffee & Cafes", ["coffee", "latte", "cappuccino", "cafe", "tea", "cake", "doughnut", "cookie"],
      ["starbucks", "costa", "caffè nero", "caffe nero", "pret", "tim hortons", "krispy kreme", "millie's cookies", "hotel chocolat", "nespresso"]],
    ["Food, Takeaway & Restaurants", ["pizza", "takeaway", "delivery", "dinner", "lunch", "burger", "chicken", "sushi", "thai", "italian", "wine"],
      ["wagamama", "nando", "pizzaexpress", "pizza hut", "domino", "papa john", "five guys", "kfc", "burger king", "wingstop", "popeyes", "prezzo", "ask italian", "zizzi", "bella italia", "bill's", "pho", "yo! sushi", "wasabi", "deliveroo", "just eat", "uber eats", "hellofresh", "gousto", "laithwaites"]],
    ["Pubs, Carvery & Bars", ["pub", "pubs", "pub food", "carvery", "roast", "sunday roast", "beer", "pint", "drinks", "bar", "steakhouse"],
      ["greene king", "marston", "harvester", "toby carvery", "chef & brewer", "flaming grill", "sizzling", "ember inns", "beefeater", "hungry horse", "farmhouse inns", "belhaven", "heritage pubs", "stonehouse", "all bar one", "o'neill's", "nicholson's", "vintage inns", "miller & carter", "browns", "castle pubs", "brewers fayre", "table table", "cookhouse & pub", "bar + block", "slug & lettuce", "brewdog", "hickory's", "loch fyne", "metropolitan pub", "perfectdraft"]],
    ["Supermarkets & Groceries", ["groceries", "supermarket", "food shop", "weekly shop"],
      ["tesco", "sainsbury", "asda", "marks & spencer", "morrisons", "waitrose", "iceland", "co-op", "farmfoods", "costco", "b&m", "ocado", "abel & cole", "gopuff"]],
    ["Cinema", ["cinema", "film", "movie"], ["odeon", "cineworld", "vue", "picturehouse", "showcase", "the light"]],
    ["Bowling & Activities", ["bowling", "crazy golf", "tree top", "activities"], ["hollywood bowl", "lane7", "go ape", "gravity", "f1 arcade"]],
    ["Zoos & Aquariums", ["zoo", "safari", "aquarium", "animals"],
      ["yorkshire wildlife park", "chester zoo", "knowsley", "twycross zoo", "london zoo", "whipsnade zoo", "marwell zoo", "hertfordshire zoo", "west midlands safari", "sea life"]],
    ["Theme Parks & Days Out", ["theme park", "day out", "days out", "castle", "rollercoaster", "attraction"],
      ["alton towers", "thorpe park", "legoland", "chessington", "drayton manor", "warwick castle", "kew gardens", "yorkshire wildlife park", "chester zoo", "sea life"]],
    ["Tickets", ["ticket", "concert", "theatre", "gig"], ["ticketmaster", "groupon", "wowcher"]],
    ["Hotels", ["hotel", "stay", "overnight"], ["premier inn", "travelodge", "hilton", "best western", "malmaison", "booking.com", "airbnb", "hotels.com", "expedia"]],
    ["Holiday Parks", ["holiday park", "caravan", "lodge"], ["haven", "butlin", "parkdean", "hoseasons"]],
    ["Holidays & Flights", ["holiday", "flight", "airport parking", "ferry", "cruise"], ["tui", "jet2holidays", "easyjet holidays", "british airways", "virgin atlantic", "expedia", "holiday extras", "haven", "butlin", "parkdean", "hoseasons"]],
    ["Car Hire", ["car hire", "car rental", "van hire", "hire car"], ["enterprise", "avis", "europcar", "sixt"]],
    ["Trains & Coaches", ["train", "coach", "railcard"], ["trainpal", "railcard", "national express", "eurostar"]],
  ];

  // Short names people use that aren't the start of the brand's name.
  const ALIASES = { "m and s": "marks and spencer", ms: "marks and spencer", mands: "marks and spencer", tgis: "tgi fridays", fridays: "tgi fridays",
    nero: "caffe nero", toby: "toby carvery", hsamuel: "h samuel", handm: "h and m", hm: "h and m", bandq: "b and q", bq: "b and q", bandm: "b and m", bm: "b and m", maccies: "mcdonalds" };

  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/&/g, " and ").replace(/['\u2019.!?]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  const bare = (s) => norm(s).replace(/^the /, "");
  const single = (w) => (w.length > 3 && !/ss$/.test(w) ? w.replace(/s$/, "") : w);
  const words = (s) => norm(s).split(" ").filter(Boolean).map(single);

  function exactBrand(q, deals) {
    const n = bare(ALIASES[norm(q)] || q);
    return n ? deals.find((d) => bare(d.name) === n) || null : null;
  }

  // Brands with a word starting with each word typed. Names that start with it come first.
  function brandsLike(q, deals) {
    const n = norm(ALIASES[norm(q)] || q);
    if (!n) return [];
    const parts = n.split(" ");
    return deals
      .map((d) => {
        const name = norm(d.name), ws = name.split(" ");
        if (!parts.every((p) => ws.some((w) => w.startsWith(p)))) return null;
        const start = bare(d.name).startsWith(bare(n)) ? 0 : 1;
        return { d, s: start * 10 + (d.where === "none" ? 5 : d.where === "online" ? 2 : 0) + name.length / 100 };
      })
      .filter(Boolean).sort((a, b) => a.s - b.s).map((x) => x.d);
  }

  // An item only counts when every one of its words was typed, so Cottingham is never a cot.
  function itemFor(q) {
    const typed = new Set(words(q));
    let best = null;
    for (const [label, triggers, keys] of ITEMS) {
      for (const t of triggers) {
        const need = words(t);
        if (need.every((w) => typed.has(w)) && (!best || need.length > best.size)) best = { label, keys, size: need.length, whole: need.length === typed.size };
      }
    }
    return best;
  }

  // While typing: items whose name starts with what's there so far.
  function itemsLike(q) {
    const n = norm(q), out = [];
    if (n.length < 3) return out;
    for (const [label, triggers, keys] of ITEMS) {
      const hit = triggers.find((t) => norm(t).startsWith(n)) || (itemFor(q) && itemFor(q).label === label ? q : null);
      if (hit) out.push({ label, keys, text: hit });
    }
    return out.sort((a, b) => a.text.length - b.text.length);
  }

  function dealsForItem(item, deals) {
    const keys = item.keys.map(bare);
    const rank = (d) => { const ws = " " + bare(d.name) + " "; return keys.findIndex((k) => ws.includes(" " + k + " ") || bare(d.name) === k || (k.length > 4 && ws.startsWith(" " + k))); };
    return deals.map((d) => [rank(d), d]).filter(([r, d]) => r >= 0 && d.where !== "none").sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }

  const postcode = (q) => {
    const c = q.replace(/\s+/g, "").toUpperCase();
    if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(c)) return { code: c, kind: "postcodes" };
    if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(c)) return { code: c, kind: "outcodes" };
    return null;
  };

  // Does a place on the map suit this kind of brand? Keeps out car parks, cash machines and namesakes.
  const NEVER = /^(parking|parking_space|atm|toilets|post_office|post_box|charging_station|vending_machine|recycling|parcel_locker|car_wash|bicycle_parking|bank|taxi|loading_dock|waste_disposal|school|place_of_worship)$/;
  const NOT_THE_PLACE = /car park|entrance|^sea ?life adventure/i;
  function suits(deal, t) {
    const a = t.amenity || "", shop = t.shop && !/^(vacant|no)$/.test(t.shop) ? t.shop : "";
    if (NEVER.test(a) || t.highway || t.public_transport || t.railway || t.route || t.waterway) return false;
    const eat = /^(restaurant|fast_food|cafe|pub|bar|ice_cream|food_court|biergarten)$/.test(a);
    const sub = deal.sub || "";
    if (sub === "Fuel") return a === "fuel";
    if (a === "fuel") return false;
    if (sub === "Cinemas") return a === "cinema";
    if (sub === "Hotels & Stays") return Boolean(t.tourism);
    if (sub === "Gyms & Fitness") return Boolean(t.leisure || a === "gym");
    if (sub === "Pubs & Carvery") return eat || /^(hotel|guest_house)$/.test(t.tourism || "");
    if (deal.cat === "food") return eat || Boolean(shop);
    if (/^Days Out/.test(sub)) return !NOT_THE_PLACE.test(t.name || "") && (/^(attraction|theme_park|zoo|aquarium|museum|gallery)$/.test(t.tourism || "") || /^(bowling_alley|sports_centre|amusement_arcade|trampoline_park|high_ropes_course|garden|water_park)$/.test(t.leisure || ""));
    if (deal.cat === "leisure") return Boolean(t.tourism || t.leisure || t.attraction || a);
    if (sub === "Travel") return Boolean(shop || t.office || a === "car_rental");
    if (deal.mine) return Boolean(shop || a || t.leisure || t.tourism || t.craft || t.office);
    return Boolean(shop || a === "pharmacy" || a === "car_rental" || t.craft);
  }

  // Which brand a place belongs to. Its website or brand beats its name; an operator only counts for pubs.
  function brandOf(t, finders) {
    const site = t.website || t["contact:website"] || "";
    let parent = null;
    const take = (f) => { if (/^(greene-king|marstons)$/.test(f.deal.id)) { parent = parent || f.deal; return null; } return f.deal; };
    if (site) for (const f of finders) if (f.web && f.web.test(site) && suits(f.deal, t)) { const d = take(f); if (d) return d; }
    for (const k of ["brand", "name", "operator"]) {
      const v = (t[k] || "").trim();
      if (!v) continue;
      for (const f of finders) {
        if (k === "operator" && f.deal.sub !== "Pubs & Carvery") continue;
        if (f.osm.test(v) && suits(f.deal, t)) { const d = take(f); if (d) return d; }
      }
    }
    return parent;
  }

  // "Mo-Fr 09:00-17:30; PH off" as people say it.
  function hours(s) {
    if (!s || s.length > 160) return "";
    if (s.trim() === "24/7") return "Open all hours";
    const D = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun", PH: "Bank holidays" };
    return s.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, (m) => D[m]).replace(/\boff\b/g, "closed").replace(/\s*;\s*/g, ", ").replace(/,(?=\S)/g, ", ");
  }

  root.Find = { ITEMS, norm, exactBrand, brandsLike, itemFor, itemsLike, dealsForItem, postcode, suits, brandOf, hours };
})(window);
