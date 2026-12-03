const test = require('node:test');
const assert = require('node:assert/strict');
const { HAZARDS, GO_BAG, GO_BAG_TYPES, GO_BAG_HAZARDS, GO_BAG_LIMIT_L, GO_BAG_SIZES_L, goBagSections, goBagTotals, goBagSize, goBagVolume, bagLiters, normalizeGoBag, goBagItem, inventoryInBag, goBagItemGroups } = require('./load');

// A bag item of a suggestion's type.
const item = (name, quantity = 1) => ({ name, type: name, quantity });

const allGear = () => [...GO_BAG.flatMap((s) => s.gear), ...Object.values(GO_BAG_HAZARDS).flat()];

test('the core list plus every Local Hazard fits well inside 30 L', () => {
  const t = goBagTotals(goBagSections(HAZARDS, []));
  assert.equal(GO_BAG_LIMIT_L, 30);
  // Room left for gaps between things and for personal items.
  assert.ok(t.liters <= GO_BAG_LIMIT_L - 3, `full list is ${t.liters} L`);
});

test('every hazard key is a real hazard, and every gear has a use, size, and weight', () => {
  const ids = new Set(HAZARDS.map((h) => h.id));
  for (const id of Object.keys(GO_BAG_HAZARDS)) assert.ok(ids.has(id), id);
  for (const g of allGear()) {
    assert.ok(['both', 'home', 'out'].includes(g.use), g.name);
    assert.equal(typeof g.liters, 'number', g.name);
    assert.ok(g.lb > 0, g.name);
    assert.ok(g.note, g.name);
  }
});

test('the list covers both jobs', () => {
  const uses = new Set(allGear().map((g) => g.use));
  assert.ok(uses.has('home') && uses.has('out') && uses.has('both'));
});

test('Local Hazards come first, then the core sections', () => {
  const winter = HAZARDS.find((h) => h.id === 'winter');
  const sections = goBagSections([winter], []);
  assert.match(sections[0].label, /Local Hazards$/);
  assert.deepEqual(sections.slice(1).map((s) => s.id), GO_BAG.map((s) => s.id));
});

test('with no hazards chosen, only the core sections show', () => {
  assert.deepEqual(goBagSections([], []).map((s) => s.id), GO_BAG.map((s) => s.id));
});

test('a name shared by two hazards is listed once', () => {
  const names = goBagSections(HAZARDS, []).flatMap((s) => s.entries.map((e) => e.gear.name));
  assert.equal(new Set(names).size, names.length);
});

test('only the first section with something to pack starts open', () => {
  const sections = goBagSections([], []);
  assert.deepEqual(sections.map((s) => s.open), sections.map((_, i) => i === 0));
  const packed = sections[0].entries.map((e) => item(e.gear.name, e.need));
  const next = goBagSections([], packed);
  assert.equal(next[0].open, false);
  assert.equal(next[0].packedCount, next[0].entries.length);
  assert.equal(next[1].open, true);
});

test('totals count what is in the bag, and outside gear takes no space', () => {
  const water = GO_BAG.find((s) => s.id === 'water').gear;
  const bottles = [item(water[0].name, 2)];
  const t = goBagTotals(goBagSections([], bottles), bottles);
  assert.equal(t.packedCount, 1);
  assert.ok(Math.abs(t.packedLiters - water[0].liters) < 1e-9);
  assert.ok(Math.abs(t.packedLb - water[0].lb) < 1e-9);
  const tornado = HAZARDS.find((h) => h.id === 'tornado');
  const helmet = GO_BAG_HAZARDS.tornado.find((g) => g.outside);
  const withHelmet = goBagTotals(goBagSections([tornado], [item(helmet.name)]), [item(helmet.name)]);
  assert.equal(withHelmet.packedLiters, 0);
  assert.equal(withHelmet.packedLb, helmet.lb);
});

test('the bag’s suggestions are its own list, not the Preps pages’', () => {
  for (const g of allGear()) assert.equal(g.cat, undefined, g.name);
  const entry = goBagSections([], []).flatMap((s) => s.entries).find((e) => e.gear.name === 'Whistle');
  assert.equal(entry.have, false);
});

test('a suggestion that calls for two is only in the bag with two', () => {
  const name = 'Two 1-liter water bottles, filled';
  const entry = (list) => goBagSections([], list).flatMap((s) => s.entries).find((e) => e.gear.name === name);
  assert.equal(entry([item(name, 1)]).have, false);
  assert.equal(entry([item(name, 1)]).count, 1);
  assert.equal(entry([item(name, 1), { name: 'My old Nalgene', type: name, quantity: 1 }]).have, true);
  // Used up (quantity 0) counts for nothing, as on the Preps pages.
  assert.equal(entry([item(name, 0)]).count, 0);
  // Half the bottles: half their space is still in the plan.
  const full = goBagTotals(goBagSections([], []), []);
  const half = goBagTotals(goBagSections([], [item(name, 1)]), [item(name, 1)]);
  assert.ok(Math.abs(half.liters - full.liters) < 1e-9);
  assert.ok(Math.abs(half.packedLiters - 2.3 / 2) < 1e-9);
});

test('items count toward a suggestion by type, or by the same name', () => {
  const have = (list, name, inv = []) => goBagSections([], list, 'both', inv).flatMap((s) => s.entries).find((e) => e.gear.name === name).have;
  assert.equal(have([{ name: 'Leatherman', type: 'Multi-tool or knife', quantity: 1 }], 'Multi-tool or knife'), true);
  assert.equal(have([{ name: 'whistle', type: 'cat:light', quantity: 1 }], 'Whistle'), true);
  assert.equal(have([{ name: 'Flashlight', type: 'cat:light', quantity: 1 }], 'Headlamp and spare batteries'), false);
  // Preps items kept in the bag count by name.
  assert.equal(have([], 'Whistle', [{ name: 'Whistle', category: 'Other', quantity: 1 }]), true);
});

test('bag items group by the Suggestions section of their type, then category, then Other', () => {
  const winter = HAZARDS.find((h) => h.id === 'winter');
  const sections = goBagSections([winter], []);
  const groups = goBagItemGroups(sections, [
    item('Hand warmers'),
    item('Whistle'),
    { name: 'Spare charger', type: 'cat:light', quantity: 1 },
    { name: 'Deck of cards', type: 'cat:other', quantity: 1 },
  ], [{ name: 'Granola bars', category: 'Food', quantity: 6 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(groups.map((g) => [g.id, g.entries.map((e) => e.item.name)]))), [
    ['hazard-winter', ['Hand warmers']],
    ['food', ['Granola bars']],
    ['light', ['Whistle', 'Spare charger']],
    ['other', ['Deck of cards']],
  ]);
  assert.equal(groups[1].entries[0].prep, true);
  // Without the hazard, its gear goes to Other.
  assert.equal(goBagItemGroups(goBagSections([], []), [item('Hand warmers')])[0].id, 'other');
});

test('saved data always has at least one bag, with only names still on the list', () => {
  assert.equal(JSON.stringify(normalizeGoBag(undefined)),
    '{"bags":[{"id":"bag-1","name":"My go-bag","type":"both","location":"","volume":null,"items":[]}],"current":"bag-1","asked":false}');
  const g = normalizeGoBag({ bags: [{ id: 'a', name: '  Work  ', type: 'home', location: 'Desk', packed: ['Whistle', 'Whistle', 'Gone', 3] }] });
  assert.equal(JSON.stringify(g.bags[0]), '{"id":"a","name":"Work","type":"home","location":"Desk","volume":null,"items":[{"id":"packed-1","name":"Whistle","type":"Whistle","quantity":1,"liters":null,"lb":null,"note":""}]}');
  assert.equal(normalizeGoBag({ asked: true }).asked, true);
  assert.equal(normalizeGoBag({ asked: 'yes' }).asked, false);
});

test('each bag type shows its own gear plus gear for both jobs', () => {
  const names = (mode) => goBagSections(HAZARDS, [], mode).flatMap((s) => s.entries.map((e) => e.gear));
  for (const g of names('home')) assert.notEqual(g.use, 'out', g.name);
  for (const g of names('out')) assert.notEqual(g.use, 'home', g.name);
  assert.equal(names('both').length, new Set(allGear().map((g) => g.name)).size);
  assert.ok(names('out').some((g) => g.name === 'Water filter'));
  assert.ok(!names('home').some((g) => g.name === 'Water filter'));
  // Unknown modes fall back to the full list.
  assert.equal(names('nope').length, names('both').length);
});

test('the bag size follows the list, and never goes past 30 L', () => {
  assert.equal(goBagSize(0), GO_BAG_SIZES_L[0]);
  assert.equal(goBagSize(15), 20);
  assert.equal(goBagSize(15.1), 25);
  assert.equal(goBagSize(22.5), 30);
  assert.equal(goBagSize(40), GO_BAG_LIMIT_L);
  for (const mode of ['home', 'out', 'both']) {
    const size = goBagSize(goBagTotals(goBagSections(HAZARDS, [], mode)).liters);
    assert.ok(size <= GO_BAG_LIMIT_L, mode);
  }
  // A Get out bag without hazards is smaller than the full list's bag with every hazard.
  assert.ok(goBagSize(goBagTotals(goBagSections([], [], 'out')).liters) < goBagSize(goBagTotals(goBagSections(HAZARDS, [], 'both')).liters));
});

test('each bag keeps its own items', () => {
  const g = normalizeGoBag({ bags: [
    { id: 'w', name: 'Work', type: 'home', packed: ['Whistle'] },
    { id: 'h', name: 'Hall closet', type: 'out', packed: ['Water filter', 'Gone'] },
    { id: 'c', name: 'Car', type: 'out' },
  ], current: 'h' });
  assert.equal(g.current, 'h');
  const counts = g.bags.map((b) => goBagTotals(goBagSections([], b.items, b.type)).packedCount);
  assert.deepEqual(counts, [1, 1, 0]);
});

test('a single packed list from before named bags becomes one Both bag', () => {
  const g = normalizeGoBag({ packed: ['Whistle', 'Hand warmers'] });
  assert.equal(g.bags.length, 1);
  assert.equal(g.bags[0].type, 'both');
  assert.deepEqual([...g.bags[0].items.map((i) => i.type)], ['Whistle', 'Hand warmers']);
});

test('bags get unique ids, names, and types, and a missing current bag falls back to the first', () => {
  const g = normalizeGoBag({ bags: [{ id: 'x', type: 'sideways' }, { id: 'x', name: '' }, null], current: 'gone' });
  assert.equal(g.bags.length, 2);
  assert.notEqual(g.bags[0].id, g.bags[1].id);
  assert.equal(g.bags[0].type, 'both');
  assert.equal(g.bags[1].name, 'My go-bag');
  assert.equal(g.current, g.bags[0].id);
  assert.ok(normalizeGoBag({ bags: [{ name: 'x'.repeat(99) }] }).bags[0].name.length <= 40);
});

test('a bag’s own volume replaces the recommended size; blank keeps it', () => {
  assert.equal(goBagVolume(''), null);
  assert.equal(goBagVolume(undefined), null);
  assert.equal(goBagVolume('25'), 25);
  assert.equal(goBagVolume(22.46), 22.5);
  assert.equal(goBagVolume(0), null);
  assert.equal(goBagVolume(500), null);
  assert.equal(goBagVolume('abc'), null);
  assert.equal(bagLiters({ volume: null }, 15.1), goBagSize(15.1));
  assert.equal(bagLiters({ volume: 40 }, 15.1), 40);
  assert.equal(normalizeGoBag({ bags: [{ id: 'a', volume: 28 }] }).bags[0].volume, 28);
  assert.equal(normalizeGoBag({ bags: [{ id: 'a', volume: -3 }] }).bags[0].volume, null);
});

test('a bag’s own items are kept and cleaned, with a type and quantity', () => {
  const g = normalizeGoBag({ bags: [{ id: 'a', packed: ['Whistle'], items: [
    { id: 'i1', name: '  Spare glasses ', liters: '0.4', lb: 0.2, note: 'Old pair' },
    { id: 'i1', name: 'Deck of cards', liters: '', lb: -1, type: 'nonsense', quantity: '3' },
    { name: 'Leatherman', type: 'Multi-tool or knife', quantity: -2 },
    { name: '   ' },
    null,
    'junk',
  ] }] });
  assert.equal(JSON.stringify(g.bags[0].items), JSON.stringify([
    { id: 'i1', name: 'Spare glasses', type: 'cat:other', quantity: 1, liters: 0.4, lb: 0.2, note: 'Old pair' },
    { id: 'item-2', name: 'Deck of cards', type: 'cat:other', quantity: 3, liters: null, lb: null, note: '' },
    { id: 'item-3', name: 'Leatherman', type: 'Knife or multi-tool', quantity: 1, liters: null, lb: null, note: '' },
    { id: 'packed-1', name: 'Whistle', type: 'Whistle', quantity: 1, liters: null, lb: null, note: '' },
  ]));
  // An item's own size and weight are for one of it.
  const own = g.bags[0].items.slice(0, 1);
  const t = goBagTotals(goBagSections([], own), own);
  assert.ok(Math.abs(t.packedLiters - 0.4) < 1e-9);
  assert.equal(t.itemCount, 1);
  assert.equal(goBagItem({ name: 'x'.repeat(99), liters: 500 }, 'z').name.length, 60);
  assert.equal(goBagItem({ name: 'Rope', liters: 500 }, 'z').liters, null);
  // A name that is a suggestion gets that type.
  assert.equal(goBagItem({ name: 'Whistle' }, 'z').type, 'Whistle');
  assert.equal(goBagItem({ name: 'water' }, 'z').type, 'Water');
  assert.equal(goBagItem({ name: 'x', type: 'Two 1-liter water bottles, filled' }, 'z').type, 'Water');
});

test('a packed suggestion already saved as an item isn’t added twice', () => {
  const g = normalizeGoBag({ bags: [{ id: 'a', packed: ['Whistle'], items: [{ id: 'w', name: 'My whistle', type: 'Whistle', quantity: 1 }] }] });
  assert.equal(g.bags[0].items.length, 1);
});

test('saved data from before items becomes items, with the quantity each suggestion calls for', () => {
  const g = normalizeGoBag({ bags: [{ id: 'a', packed: ['Whistle', 'Two N95 masks'] }] });
  assert.deepEqual([...g.bags[0].items.map((i) => `${i.type} x${i.quantity}`)], ['Whistle x1', 'Masks x2']);
  assert.equal('packed' in g.bags[0], false);
  assert.equal(goBagTotals(goBagSections([], g.bags[0].items), g.bags[0].items).packedCount, 2);
});

test('inventory items show in a bag only when their location is exactly its name', () => {
  const items = [
    { id: 1, name: 'Granola bars', location: 'Work bag' },
    { id: 2, name: 'Batteries', location: '  Work bag ' },
    { id: 3, name: 'Rice', location: 'work bag' },
    { id: 4, name: 'Beans', location: 'Work bag shelf' },
    { id: 5, name: 'Water' },
  ];
  assert.deepEqual([...inventoryInBag(items, { name: 'Work bag' }).map((i) => i.id)], [1, 2]);
  assert.equal(inventoryInBag(items, { name: '' }).length, 0);
  assert.equal(inventoryInBag(undefined, { name: 'Work bag' }).length, 0);
});

test('types are short and general, and every suggestion has one', () => {
  for (const g of allGear()) {
    assert.ok(GO_BAG_TYPES.has(g.type), g.name);
    assert.ok(g.type.length <= 22, g.type);
  }
  assert.equal(GO_BAG_TYPES.get('Water').cat, 'water');
  // Types only a Local Hazard suggests have no core category.
  assert.equal(GO_BAG_TYPES.get('Hand warmers').cat, null);
  // Masks are suggested in First aid and by wildfire and earthquake.
  assert.equal(GO_BAG_TYPES.get('Masks').cat, 'medical');
});

test('one type fills every suggestion of that type, core sections first', () => {
  const heat = HAZARDS.find((h) => h.id === 'heat');
  const water = (q) => goBagSections([heat], [{ name: 'Water', type: 'Water', quantity: q }])
    .flatMap((s) => s.entries).filter((e) => e.gear.type === 'Water').map((e) => `${e.count}/${e.need}`);
  // The extra liter for heat is listed first, but the bottles fill first.
  assert.deepEqual([...water(1)], ['0/1', '1/2']);
  assert.deepEqual([...water(2)], ['0/1', '2/2']);
  assert.deepEqual([...water(3)], ['1/1', '2/2']);
  // Extra goes to the first suggestion of the type.
  assert.deepEqual([...water(5)], ['1/1', '4/2']);
});
