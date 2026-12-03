// Go-Bag: one bag of 30 liters or less that works both as a "get home" bag
// (you're away from home and need to make it back, maybe on foot, over a day
// or two) and a "get out" bag (you need to leave home quickly and get by for
// up to about 72 hours, the Red Cross's evacuation guideline). A 30 L bag
// can't hold 3 days of water, so 72 hours is an absolute maximum, not a
// promise: the page says so.
//
// gear: { name, use, liters, lb, note, outside?, need? }
//   use:       'home' (get home), 'out' (get out), or 'both'
//   need:      how many of it the suggestion calls for (default 1); liters
//              and lb are for all of them
//   liters:    rough space it takes up in the bag
//   lb:        rough weight, in pounds
//   outside:   clipped to the outside, so it doesn't count toward the liters
// Each bag keeps its own items, like the inventory on the Preps pages: a
// name, a type, and a quantity. A type is one of the suggestions below, or
// "something else" in one of the bag's categories (GO_BAG_CATS). Items of a
// suggestion's type count toward it, so the Suggestions list shows what's
// still missing. Items on the Preps pages whose Location is the bag's name
// show in the bag too (see inventoryInBag).
//
// Sizes and weights are typical figures for compact gear, rounded. The core
// list plus every Local Hazard's additions stays well under 30 L, leaving
// room for gaps between things and for personal items.
//
// The user keeps one or more bags, each with a name, a type (Get home, Get
// out, or Both), and where it's kept. A bag shows the gear for its type and
// keeps its own items, so packing one never adds anything to
// another. The recommended bag size follows each bag's list: see goBagSize.

const GO_BAG_LIMIT_L = 30;

// Bag sizes the page recommends from, in liters, smallest first.
const GO_BAG_SIZES_L = [20, 25, 30];
// Share of the bag the list should fill. The rest is for the gaps between
// things and for personal items.
const GO_BAG_FILL = 0.75;

const GO_BAG_USES = {
  both: { label: 'Both', long: 'Useful for getting home and getting out' },
  home: { label: 'Get home', long: 'Mainly for getting home' },
  out: { label: 'Get out', long: 'Mainly for getting out' },
};

// Bag types. Each lists gear tagged for its job plus gear tagged Both; a
// Both bag lists everything.
const GO_BAG_MODES = {
  both: { label: 'Both', blurb: 'One bag for getting home and getting out. Everything on the list.' },
  home: { label: 'Get home', blurb: 'For getting back from work, school, or the road, maybe on foot, over a day or two.' },
  out: { label: 'Get out', blurb: 'For leaving home quickly. Stretched to the limit, it might last 72 hours, but plan to reach shelter or more supplies well before then.' },
};
const goBagMode = (mode) => (GO_BAG_MODES[mode] ? mode : 'both');
const gearFitsMode = (g, mode) => mode === 'both' || g.use === 'both' || g.use === mode;

const GO_BAG = [
  {
    id: 'water',
    name: 'Water',
    icon: 'droplet',
    gear: [
      { name: 'Two 1-liter water bottles, filled', need: 2, use: 'both', liters: 2.3, lb: 4.7, note: 'About 4.4 lb of water. Three days’ worth (about 3 gallons) weighs about 25 lb, too much for a 30 L bag' },
      { name: 'Water filter', use: 'out', liters: 0.3, lb: 0.2, note: 'A squeeze or straw filter, so you can refill from streams and taps along the way. Most don’t remove viruses or chemicals' },
      { name: 'Water purification tablets', use: 'out', liters: 0.05, lb: 0.05, note: 'Chlorine dioxide tablets kill viruses that most filters miss. Wait the full time on the package before drinking' },
      { name: 'Collapsible dirty water container', use: 'out', liters: 0.2, lb: 0.15, note: 'A 1 to 2 liter pouch for collecting untreated water to filter. Keep it apart from your clean bottles' },
    ],
  },
  {
    id: 'food',
    name: 'Food',
    icon: 'utensils',
    gear: [
      { name: 'Ready-to-eat food for 3 days', use: 'both', liters: 1.6, lb: 3.3, note: 'Calorie-dense and no cooking needed, like ration bars, nuts, and jerky. Getting home may take only a day’s worth' },
    ],
  },
  {
    id: 'clothing',
    name: 'Clothing and shelter',
    icon: 'tent',
    gear: [
      { name: 'Comfortable walking shoes', use: 'home', liters: 3.5, lb: 2, note: 'If you wear dress shoes or heels to work, a long walk home in them is hard. Or keep a pair at work or in the car' },
      { name: 'Warm layer', use: 'both', liters: 3, lb: 0.8, note: 'A fleece or packable insulated jacket' },
      { name: 'Rain jacket or poncho', use: 'both', liters: 1, lb: 0.6, note: 'Staying dry is a big part of staying warm' },
      { name: 'Two pairs of wool or synthetic socks', need: 2, use: 'both', liters: 0.5, lb: 0.3, note: 'Dry socks help prevent blisters on a long walk' },
      { name: 'Work gloves', use: 'both', liters: 0.4, lb: 0.3, note: 'For debris, broken glass, and rough work' },
    ],
  },
  {
    id: 'medical',
    name: 'First aid and medications',
    icon: 'medkit',
    gear: [
      { name: 'Compact first aid kit', use: 'both', liters: 1, lb: 0.8, note: 'Add blister care, like moleskin or blister bandages' },
      { name: 'A week of medications', use: 'both', liters: 0.2, lb: 0.2, note: 'Prescriptions and pain reliever, plus spare glasses or contacts' },
      { name: 'Two N95 masks', need: 2, use: 'both', liters: 0.2, lb: 0.05, note: 'For dust and smoke' },
    ],
  },
  {
    id: 'light',
    name: 'Light and communication',
    icon: 'flashlight',
    gear: [
      { name: 'Headlamp and spare batteries', use: 'both', liters: 0.3, lb: 0.3, note: 'Keeps your hands free while you walk' },
      { name: 'Compact emergency radio', use: 'out', liters: 0.6, lb: 0.7, note: 'Hand-crank or battery, with NOAA weather bands' },
      { name: 'Whistle', use: 'both', liters: 0.02, lb: 0.02, note: 'Three blasts is a widely recognized call for help' },
    ],
  },
  {
    id: 'navigation',
    name: 'Navigation, documents, and cash',
    icon: 'map',
    gear: [
      { name: 'Paper map with routes marked', use: 'both', liters: 0.1, lb: 0.1, note: 'Mark two routes home from work and two ways out of town. Phones and GPS can fail' },
      { name: 'Copies of IDs and insurance', use: 'out', liters: 0.2, lb: 0.2, note: 'In a zip bag or waterproof pouch' },
      { name: 'Printed contact list', use: 'both', liters: 0.01, lb: 0.01, note: 'Your phone may be dead' },
      { name: 'Cash in small bills', use: 'both', liters: 0.05, lb: 0.05, note: 'Card readers and ATMs often stop working in outages' },
    ],
  },
  {
    id: 'tools',
    name: 'Tools',
    icon: 'wrench',
    gear: [
      { name: 'Multi-tool or knife', use: 'both', liters: 0.15, lb: 0.4, note: 'Check local laws if you carry it to work' },
    ],
  },
  {
    id: 'hygiene',
    name: 'Hygiene',
    icon: 'soap',
    gear: [
      { name: 'Hand sanitizer and wet wipes', use: 'both', liters: 0.4, lb: 0.4, note: 'Travel sizes' },
      { name: 'Menstrual products', use: 'both', liters: 0.2, lb: 0.2, note: 'As needed' },
    ],
  },
];

// What each Local Hazard (hazards.js) adds to the bag. A name shared by two
// chosen hazards is listed once.
const GO_BAG_HAZARDS = {
  winter: [
    { name: 'Warm hat and insulated gloves', use: 'both', liters: 0.8, lb: 0.4, note: 'Cold hands make zippers, phones, and first aid hard to manage' },
    { name: 'Thermal base layer', use: 'both', liters: 1, lb: 0.6, note: 'Wool or synthetic. Cotton stays cold once it’s wet' },
    { name: 'Hand warmers', use: 'both', liters: 0.3, lb: 0.4, note: 'Air-activated packs that last for hours' },
  ],
  heat: [
    { name: 'An extra liter of water', use: 'both', liters: 1.1, lb: 2.3, note: 'You need more water in high heat. Drink before you feel thirsty' },
    { name: 'Electrolyte packets', use: 'both', liters: 0.1, lb: 0.1, note: 'Replace the salts lost in sweat' },
    { name: 'Sunscreen', use: 'both', liters: 0.1, lb: 0.2, note: 'Travel size' },
    { name: 'Wide-brim sun hat', use: 'both', liters: 0.6, lb: 0.2, note: 'Packable, for walking in full sun' },
    { name: 'Instant cold packs', use: 'both', liters: 0.4, lb: 0.6, note: 'Squeeze to activate, for cooling someone down quickly. No water or freezer needed' },
  ],
  hurricane: [
    { name: 'Dry bags or a pack liner', use: 'both', liters: 0.3, lb: 0.2, note: 'Keeps clothes, documents, and electronics dry in heavy rain' },
    { name: 'Insect repellent', use: 'out', liters: 0.1, lb: 0.2, note: 'Standing water after a storm can bring more mosquitoes' },
  ],
  tornado: [
    { name: 'Bike or sports helmet', use: 'both', liters: 0, lb: 0.7, outside: true, note: 'Clip it to the outside of the bag. Helps protect against head injuries from debris' },
  ],
  flood: [
    { name: 'Dry bags or a pack liner', use: 'both', liters: 0.3, lb: 0.2, note: 'Keeps clothes, documents, and electronics dry in heavy rain' },
    { name: 'Waterproof phone pouch', use: 'both', liters: 0.05, lb: 0.05, note: 'Lets you use your phone in rain or around water' },
    { name: 'Waterproof gloves', use: 'out', liters: 0.3, lb: 0.2, note: 'Floodwater can carry sewage and sharp debris' },
  ],
  wildfire: [
    { name: 'Extra N95 masks', use: 'both', liters: 0.3, lb: 0.1, note: 'Cloth and surgical masks don’t filter smoke' },
    { name: 'Sealed goggles', use: 'both', liters: 0.4, lb: 0.2, note: 'Keep smoke and ash out of your eyes' },
    { name: 'Eye drops', use: 'both', liters: 0.05, lb: 0.05, note: 'For eyes irritated by smoke' },
  ],
  earthquake: [
    { name: 'Extra N95 masks', use: 'both', liters: 0.3, lb: 0.1, note: 'Dust from damaged buildings can be harmful to breathe' },
    { name: 'Glow sticks', use: 'both', liters: 0.1, lb: 0.1, note: 'Safe light where there may be a gas leak, since they make no spark' },
  ],
};

// Space a piece of gear takes up inside the bag.
const gearLiters = (g) => (g.outside ? 0 : g.liters || 0);

// The bag's categories, for grouping its items and for the Type list: the
// core sections of GO_BAG, then Other.
const GO_BAG_CATS = [
  ...GO_BAG.map((s) => ({ id: s.id, name: s.name, icon: s.icon })),
  { id: 'other', name: 'Other', icon: 'package' },
];
// A type that isn't a suggestion: "cat:water" is "Something else for water".
const GO_BAG_OTHER = 'cat:other';
const goBagCatType = (id) => `cat:${id}`;
const goBagTypeCat = (type) => (typeof type === 'string' && type.startsWith('cat:') ? type.slice(4) : null);

// Every suggestion by name: the core list and every hazard's additions.
const GO_BAG_GEAR = new Map(
  [...GO_BAG.flatMap((s) => s.gear.map((g) => [g.name, { gear: g, cat: s.id }])),
   ...Object.values(GO_BAG_HAZARDS).flat().map((g) => [g.name, { gear: g, cat: null }])]
    .reverse(), // the first listing of a name wins
);

const gearNeed = (g) => g.need || 1;

// Inventory items from the Preps pages that are kept in a bag sort into the
// bag's categories by their own category.
const GO_BAG_PREP_CATS = {
  Water: 'water', Food: 'food', 'Medical and First Aid': 'medical', 'Toiletries and Hygiene': 'hygiene',
  'Light and Power': 'light', Documents: 'navigation', Other: 'other',
};

// Which suggestion an item counts toward, if any: the one named by its type,
// or else one with the same name (commas ignored, "&" read as "and").
function itemGear(item, names) {
  if (typeof item.type === 'string' && names.has(item.type)) return item.type;
  const key = goBagNameKey(item.name);
  return [...names].find((n) => goBagNameKey(n) === key) || null;
}
const goBagNameKey = (s) => String(s ?? '').replaceAll(' & ', ' and ').replace(/,/g, '').trim().toLowerCase();

// The Go-Bag list, split into sections: your Local Hazards first (like the
// Suggestions lists), then the core sections. A name is only listed once.
//
// `hazards` are the chosen hazards (hazards.js), `items` the bag's own items,
// `mode` which list to show (GO_BAG_MODES), and `inventory` the Preps items
// kept in this bag (see inventoryInBag).
//
// Each entry carries `count`, how many of it the bag holds (the quantities of
// items that count toward it, as on the Preps pages), and `have`, true once
// that reaches what the suggestion calls for (`need`).
//
// Every section collapses. Only the first section that still has something
// to pack starts open, so the list reads like a to-do list.
function goBagSections(hazards, items = [], mode = 'both', inventory = []) {
  const fits = (g) => gearFitsMode(g, goBagMode(mode));
  const groups = [
    ...hazards
      .filter((h) => GO_BAG_HAZARDS[h.id]?.length)
      .map((h) => ({ id: `hazard-${h.id}`, label: `${h.name} · Local Hazards`, icon: h.icon, gear: GO_BAG_HAZARDS[h.id], hazard: true })),
    ...GO_BAG.map((s) => ({ id: s.id, label: s.name, icon: s.icon, gear: s.gear, hazard: false })),
  ];
  const seen = new Set();
  const listed = [];
  for (const { gear, ...section } of groups) {
    const list = gear.filter((g) => fits(g) && !seen.has(g.name));
    list.forEach((g) => seen.add(g.name));
    if (list.length) listed.push({ ...section, list });
  }
  const counts = new Map();
  for (const i of [...items, ...inventory]) {
    const n = Number(i.quantity);
    if (!(n > 0)) continue;
    const name = itemGear(i, seen);
    if (name) counts.set(name, (counts.get(name) || 0) + n);
  }
  const sections = listed.map(({ list, ...section }) => {
    const entries = list.map((g) => {
      const count = counts.get(g.name) || 0;
      return { gear: g, count, need: gearNeed(g), have: count >= gearNeed(g) };
    });
    return {
      ...section,
      entries,
      packedCount: entries.filter((e) => e.have).length,
      liters: entries.reduce((n, e) => n + gearLiters(e.gear), 0),
      open: false,
    };
  });
  const first = sections.find((s) => s.packedCount < s.entries.length);
  if (first) first.open = true;
  return sections;
}

// Space and weight of one of an item: what the user entered, or else the
// estimate for one of the suggestion it counts toward.
function itemEach(item, key) {
  if (item[key] != null) return item[key];
  const found = GO_BAG_GEAR.get(itemGear(item, new Set(GO_BAG_GEAR.keys())));
  if (!found) return 0;
  const total = key === 'liters' ? gearLiters(found.gear) : found.gear.lb || 0;
  return total / gearNeed(found.gear);
}

// Totals for the whole plan and for what's in the bag so far. The plan is
// what's in the bag plus what the suggestions still call for. `count` and
// `packedCount` count suggestions; `itemCount` counts the bag's own items.
function goBagTotals(sections, items = []) {
  const entries = sections.flatMap((s) => s.entries);
  const missing = (e, f) => f(e.gear) * Math.max(0, 1 - e.count / e.need);
  const inBag = items.filter((i) => Number(i.quantity) > 0);
  const packedLiters = inBag.reduce((n, i) => n + itemEach(i, 'liters') * Number(i.quantity), 0);
  const packedLb = inBag.reduce((n, i) => n + itemEach(i, 'lb') * Number(i.quantity), 0);
  return {
    count: entries.length,
    packedCount: entries.filter((e) => e.have).length,
    itemCount: items.length,
    liters: packedLiters + entries.reduce((n, e) => n + missing(e, gearLiters), 0),
    lb: packedLb + entries.reduce((n, e) => n + missing(e, (g) => g.lb || 0), 0),
    packedLiters,
    packedLb,
  };
}

// The bag's items (and Preps items kept in it) sorted into groups for the
// Bag Inventory list: the Suggestions section their type is listed in, or
// the category they belong to, or Other. Groups come in Suggestions order,
// then any other categories, then Other.
function goBagItemGroups(sections, items = [], inventory = []) {
  const names = new Set(sections.flatMap((s) => s.entries.map((e) => e.gear.name)));
  const sectionOf = new Map(sections.flatMap((s) => s.entries.map((e) => [e.gear.name, s.id])));
  const groups = new Map();
  const order = [...sections.map((s) => ({ id: s.id, name: s.label, icon: s.icon })),
    ...GO_BAG_CATS.filter((c) => !sections.some((s) => s.id === c.id))];
  const put = (id, entry) => {
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(entry);
  };
  for (const item of items) {
    const gear = itemGear(item, names);
    const cat = goBagTypeCat(item.type) || GO_BAG_GEAR.get(item.type)?.cat;
    put(gear ? sectionOf.get(gear) : GO_BAG_CATS.some((c) => c.id === cat) ? cat : 'other', { item });
  }
  for (const item of inventory) {
    const gear = itemGear(item, names);
    put(gear ? sectionOf.get(gear) : GO_BAG_PREP_CATS[item.category] || 'other', { item, prep: true });
  }
  return order.filter((g) => groups.has(g.id)).map((g) => ({ ...g, entries: groups.get(g.id) }));
}

// Inventory items from the Preps pages that are kept in a bag: those whose
// Location is exactly the bag's name (ignoring spaces at either end). The
// bag only lists them; it never changes the inventory.
function inventoryInBag(items, bag) {
  const name = (bag?.name || '').trim();
  if (!name || !Array.isArray(items)) return [];
  return items.filter((i) => typeof i?.location === 'string' && i.location.trim() === name);
}

// The recommended bag size for a list of this many liters: the smallest of
// GO_BAG_SIZES_L that the list fills to GO_BAG_FILL or less. A list too big
// for that still gets the largest size, and the page warns if it's over.
function goBagSize(liters) {
  return GO_BAG_SIZES_L.find((size) => liters <= size * GO_BAG_FILL) ?? GO_BAG_LIMIT_L;
}

// The volume the user entered for a bag, in liters, or null when it was left
// blank (the bag then uses goBagSize). Rounded to one decimal place.
const GO_BAG_VOLUME_MIN = 1;
const GO_BAG_VOLUME_MAX = 150;
function goBagVolume(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Math.round(Number(v) * 10) / 10;
  return Number.isFinite(n) && n >= GO_BAG_VOLUME_MIN && n <= GO_BAG_VOLUME_MAX ? n : null;
}

// A bag's size: the volume the user entered, or the recommended size.
function bagLiters(bag, listLiters) {
  return bag?.volume ?? goBagSize(listLiters);
}

// One of a bag's own items, as entered on the page: a name, a type (a
// suggestion's name, or goBagCatType), a quantity, and optionally the size
// in liters and weight in pounds of one of it, and a note. A blank or
// out-of-range size or weight is null, and the suggestion's estimate is used.
const GO_BAG_ITEM_NAME_MAX = 60;
const GO_BAG_ITEM_NOTE_MAX = 120;
const GO_BAG_ITEM_MAX = 100; // liters or pounds
function goBagAmount(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Math.round(Number(v) * 10) / 10;
  return Number.isFinite(n) && n > 0 && n <= GO_BAG_ITEM_MAX ? n : null;
}
function goBagItem(i, id) {
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const name = text(i?.name, GO_BAG_ITEM_NAME_MAX);
  if (!name) return null;
  const type = typeof i.type === 'string' && (GO_BAG_GEAR.has(i.type) || GO_BAG_CATS.some((c) => goBagCatType(c.id) === i.type))
    ? i.type : (GO_BAG_GEAR.has(name) ? name : GO_BAG_OTHER);
  const q = Number(i.quantity ?? 1);
  const quantity = Number.isFinite(q) && q >= 0 ? Math.min(Math.round(q * 100) / 100, 9999) : 1;
  return { id, name, type, quantity, liters: goBagAmount(i.liters), lb: goBagAmount(i.lb), note: text(i.note, GO_BAG_ITEM_NOTE_MAX) };
}

// Saved Go-Bag data:
//   bags:    [{ id, name, type, location, volume, items }], in the order
//            added. type is a GO_BAG_MODES key; volume is liters the user
//            entered, or null for the recommended size; items are what's
//            in the bag (goBagItem).
//            There's always at least one bag.
//   current: the id of the bag the page shows.
//   asked:   the "Do you already have a bag?" popup has been answered.
// Older data had one `packed` list, which becomes a single Both bag, and
// later bags kept a `packed` list of suggestion names: each name still on
// the list becomes an item of that type, with the quantity it calls for.
const GO_BAG_NAME_MAX = 40;
const GO_BAG_LOCATION_MAX = 60;
const GO_BAG_DEFAULT_NAME = 'My go-bag';

function normalizeGoBag(data) {
  const names = new Set([...GO_BAG.flatMap((s) => s.gear), ...Object.values(GO_BAG_HAZARDS).flat()].map((g) => g.name));
  const clean = (list) => (Array.isArray(list) ? [...new Set(list.filter((n) => names.has(n)))] : []);
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const ids = new Set();
  const items = (list) => {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    return list.map((i) => {
      let id = text(i?.id, 80);
      for (let n = seen.size + 1; !id || seen.has(id); n++) id = `item-${n}`;
      const item = goBagItem(i, id);
      if (item) seen.add(id);
      return item;
    }).filter(Boolean);
  };
  const bag = (b) => {
    let id = text(b.id, 80);
    for (let n = ids.size + 1; !id || ids.has(id); n++) id = `bag-${n}`;
    ids.add(id);
    return {
      id,
      name: text(b.name, GO_BAG_NAME_MAX) || GO_BAG_DEFAULT_NAME,
      type: goBagMode(b.type),
      location: text(b.location, GO_BAG_LOCATION_MAX),
      volume: goBagVolume(b.volume),
      items: [
        ...items(b.items),
        ...clean(b.packed).filter((n) => !(b.items || []).some((i) => i?.type === n))
          .map((n, k) => goBagItem({ name: n, type: n, quantity: gearNeed(GO_BAG_GEAR.get(n).gear) }, `packed-${k + 1}`)),
      ],
    };
  };
  const bags = Array.isArray(data?.bags)
    ? data.bags.filter((b) => b && typeof b === 'object').map(bag)
    : [];
  if (!bags.length) bags.push(bag({ type: 'both', packed: data?.packed }));
  const current = bags.some((b) => b.id === data?.current) ? data.current : bags[0].id;
  return { bags, current, asked: data?.asked === true };
}
