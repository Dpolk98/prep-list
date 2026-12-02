const test = require('node:test');
const assert = require('node:assert/strict');
const { TIERS, ITEM_TYPES, supplySections, tierAmounts } = require('./load');

const upTo = (id) => TIERS.slice(0, TIERS.findIndex((t) => t.id === id) + 1);

test('tiers run 1 Week, 1 Month, 6 Months, 1 Year, Beyond', () => {
  assert.deepEqual([...TIERS.map((t) => t.name)], ['1 Week', '1 Month', '6 Months', '1 Year', 'Beyond']);
  assert.deepEqual([...TIERS.map((t) => t.id)], ['week', 'month', 'six-months', 'year', 'beyond']);
});

test('each tier lasts longer than the one before it, and only Beyond is open-ended', () => {
  const days = TIERS.map((t) => t.days);
  assert.equal(days.at(-1), null);
  for (let i = 1; i < days.length - 1; i++) assert.ok(days[i] > days[i - 1], `${TIERS[i].name} is longer`);
});

test('6 Months covers 26 weeks, with water capped at 30 days', () => {
  const six = TIERS.find((t) => t.id === 'six-months');
  assert.equal(six.days / 7, 26);
  assert.equal(six.waterGoalDays, 30);
  for (const key of ['title', 'mindset', 'savingsNote']) assert.ok(six[key], key);
  assert.ok(six.supplies.length > 0);
});

test('a suggestion is listed in only one tier', () => {
  const seen = new Map();
  for (const t of TIERS) {
    for (const s of t.supplies) {
      assert.ok(!seen.has(s.name), `${s.name} is in ${seen.get(s.name)} and ${t.name}`);
      seen.set(s.name, t.name);
    }
  }
});

test('every suggestion type exists in its category', () => {
  for (const s of TIERS.flatMap((t) => t.supplies)) {
    for (const type of s.types || []) {
      assert.ok((ITEM_TYPES[s.cat] || []).some((it) => it.id === type), `${s.name}: ${type}`);
    }
  }
});

test('at 1 Year, 6 Months is the nearest foundation', () => {
  const labels = [...supplySections(upTo('year'), [], 'Food', []).map((s) => s.label)];
  assert.deepEqual(labels, ['1 Year · your tier', '6 Months · foundation', '1 Month · foundation', '1 Week · foundation']);
});

test('at 6 Months the sections collapse and the tier comes first', () => {
  const sections = supplySections(upTo('six-months'), [], 'Water', []);
  assert.equal(sections[0].label, '6 Months · your tier');
  assert.ok(sections.every((s) => s.collapsible));
});

const tier = (id) => TIERS.find((t) => t.id === id);
const amount = (list, label) => list.find((a) => a.label === label)?.amount;

test('What to Keep scales water, food and toilet paper with the household', () => {
  const week = tierAmounts(tier('week'), { people: 3 });
  assert.equal(amount(week, 'Water'), '21 gallons');
  assert.equal(amount(week, 'Food'), '42,000 calories');
  assert.equal(amount(week, 'Toilet paper'), '6 rolls');
});

test('What to Keep caps water at 30 days and counts Beyond food as a year', () => {
  const six = tierAmounts(tier('six-months'), { people: 2 });
  assert.equal(amount(six, 'Water'), '60 gallons');
  assert.match(six[0].note, /then filter and purify more/);
  assert.equal(amount(six, 'Food'), '728,000 calories');
  assert.equal(amount(tierAmounts(tier('beyond'), { people: 1 }), 'Food'), '730,000 calories');
});

test('prescriptions and pet food only show when the household needs them', () => {
  assert.equal(amount(tierAmounts(tier('year'), { people: 1 }), 'Prescriptions'), undefined);
  const withBoth = tierAmounts(tier('year'), { people: 1, meds: true, pets: true });
  assert.equal(amount(withBoth, 'Prescriptions'), '90 days');
  assert.equal(amount(withBoth, 'Pet food'), '365 days');
  assert.equal(amount(tierAmounts(tier('month'), { people: 1, meds: true }), 'Prescriptions'), '30 days');
});
