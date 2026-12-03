const test = require('node:test');
const assert = require('node:assert/strict');
const { HAZARDS, GO_BAG, GO_BAG_HAZARDS, GO_BAG_LIMIT_L, GO_BAG_SIZES_L, goBagSections, goBagTotals, goBagSize, goBagVolume, bagLiters, normalizeGoBag, goBagItem, inventoryInBag } = require('./load');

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
  const packed = sections[0].entries.map((e) => e.gear.name);
  const next = goBagSections([], packed);
  assert.equal(next[0].open, false);
  assert.equal(next[0].packedCount, next[0].entries.length);
  assert.equal(next[1].open, true);
});

test('packed totals count only packed gear, and outside gear takes no space', () => {
  const water = GO_BAG.find((s) => s.id === 'water').gear;
  const t = goBagTotals(goBagSections([], [water[0].name]));
  assert.equal(t.packedCount, 1);
  assert.equal(t.packedLiters, water[0].liters);
  assert.equal(t.packedLb, water[0].lb);
  const tornado = HAZARDS.find((h) => h.id === 'tornado');
  const helmet = GO_BAG_HAZARDS.tornado.find((g) => g.outside);
  const withHelmet = goBagTotals(goBagSections([tornado], [helmet.name]));
  assert.equal(withHelmet.packedLiters, 0);
  assert.equal(withHelmet.packedLb, helmet.lb);
});

test('the bag is separate from the inventory', () => {
  for (const g of allGear()) assert.equal(g.cat, undefined, g.name);
  const entry = goBagSections([], []).flatMap((s) => s.entries).find((e) => e.gear.name === 'Whistle');
  assert.equal(entry.packed, false);
  assert.equal('have' in entry, false);
});

test('saved data always has at least one bag, with only names still on the list', () => {
  assert.equal(JSON.stringify(normalizeGoBag(undefined)),
    '{"bags":[{"id":"bag-1","name":"My go-bag","type":"both","location":"","volume":null,"packed":[],"items":[]}],"current":"bag-1","asked":false}');
  const g = normalizeGoBag({ bags: [{ id: 'a', name: '  Work  ', type: 'home', location: 'Desk', packed: ['Whistle', 'Whistle', 'Gone', 3] }] });
  assert.equal(JSON.stringify(g.bags[0]), '{"id":"a","name":"Work","type":"home","location":"Desk","volume":null,"packed":["Whistle"],"items":[]}');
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

test('each bag keeps its own packed list', () => {
  const g = normalizeGoBag({ bags: [
    { id: 'w', name: 'Work', type: 'home', packed: ['Whistle'] },
    { id: 'h', name: 'Hall closet', type: 'out', packed: ['Water filter', 'Gone'] },
    { id: 'c', name: 'Car', type: 'out' },
  ], current: 'h' });
  assert.equal(g.current, 'h');
  const counts = g.bags.map((b) => goBagTotals(goBagSections([], b.packed, b.type)).packedCount);
  assert.deepEqual(counts, [1, 1, 0]);
});

test('a single packed list from before named bags becomes one Both bag', () => {
  const g = normalizeGoBag({ packed: ['Whistle', 'Hand warmers'] });
  assert.equal(g.bags.length, 1);
  assert.equal(g.bags[0].type, 'both');
  assert.equal(JSON.stringify(g.bags[0].packed), '["Whistle","Hand warmers"]');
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

test('a bag’s own items are kept, cleaned, and count toward its totals', () => {
  const g = normalizeGoBag({ bags: [{ id: 'a', packed: ['Whistle'], items: [
    { id: 'i1', name: '  Spare glasses ', liters: '0.4', lb: 0.2, note: 'Old pair' },
    { id: 'i1', name: 'Deck of cards', liters: '', lb: -1 },
    { name: '   ' },
    null,
    'junk',
  ] }] });
  const items = g.bags[0].items;
  assert.equal(JSON.stringify(items), JSON.stringify([
    { id: 'i1', name: 'Spare glasses', liters: 0.4, lb: 0.2, note: 'Old pair' },
    { id: 'item-2', name: 'Deck of cards', liters: null, lb: null, note: '' },
  ]));
  const sections = goBagSections([], ['Whistle']);
  const base = goBagTotals(sections);
  const t = goBagTotals(sections, items);
  assert.equal(t.count, base.count);
  assert.equal(t.packedCount, base.packedCount);
  assert.equal(t.ownCount, 2);
  assert.ok(Math.abs(t.liters - base.liters - 0.4) < 1e-9);
  assert.ok(Math.abs(t.packedLiters - base.packedLiters - 0.4) < 1e-9);
  assert.ok(Math.abs(t.packedLb - base.packedLb - 0.2) < 1e-9);
  assert.equal(goBagItem({ name: 'x'.repeat(99), liters: 500 }, 'z').name.length, 60);
  assert.equal(goBagItem({ name: 'Rope', liters: 500 }, 'z').liters, null);
});

test('saved data from before own items gets an empty list', () => {
  const g = normalizeGoBag({ bags: [{ id: 'a', packed: ['Whistle'] }] });
  assert.deepEqual([...g.bags[0].items], []);
  assert.deepEqual([...g.bags[0].packed], ['Whistle']);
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
