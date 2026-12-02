const test = require('node:test');
const assert = require('node:assert/strict');
const { RECIPES, TIERS, recipeSections } = require('./load');

const upTo = (id) => TIERS.slice(0, TIERS.findIndex((t) => t.id === id) + 1);

test('every tier has recipes, and each recipe names a real tier', () => {
  const ids = TIERS.map((t) => t.id);
  for (const r of RECIPES) assert.ok(ids.includes(r.tier), `${r.name}: ${r.tier}`);
  for (const t of TIERS) assert.ok(RECIPES.some((r) => r.tier === t.id), `${t.name} has recipes`);
});

test('recipes have unique ids and everything the page shows', () => {
  const seen = new Set();
  for (const r of RECIPES) {
    assert.ok(!seen.has(r.id), `${r.id} is unique`);
    seen.add(r.id);
    assert.ok(r.name && r.time && r.serves > 0, r.id);
    assert.ok(['none', 'stove'].includes(r.cook), r.id);
    assert.ok(r.ingredients.length > 0 && r.steps.length > 0, r.id);
  }
});

test('1 Week recipes need no cooking, since that tier has no stove', () => {
  for (const r of RECIPES.filter((x) => x.tier === 'week')) assert.equal(r.cook, 'none', r.name);
});

test('a tier shows its own recipes first, then the tiers below it, and nothing above', () => {
  const sections = recipeSections(upTo('six-months'));
  assert.deepEqual([...sections.map((s) => s.tier.id)], ['six-months', 'month', 'week']);
  assert.equal(sections.flatMap((s) => s.recipes).length, RECIPES.filter((r) => ['week', 'month', 'six-months'].includes(r.tier)).length);
  assert.deepEqual([...recipeSections(upTo('week')).map((s) => s.tier.id)], ['week']);
  assert.equal(recipeSections(TIERS).flatMap((s) => s.recipes).length, RECIPES.length);
});
