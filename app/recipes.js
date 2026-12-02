// ---------- Rendering: pantry recipes ----------
// Simple meals from the staples on the What to Buy lists (recipes.js), for
// the chosen tier and the tiers below it. The page opens from a link at the
// bottom of Food and of Quick Reference; its back button returns to
// whichever one opened it. The recipes can be downloaded as one standalone
// page, or printed, and both work with no connection.

let recipesFrom = 'food';
try { recipesFrom = sessionStorage.getItem('prep-tracker:recipes-from') || 'food'; } catch { /* not essential */ }

// The link row at the bottom of Food and Quick Reference.
for (const list of document.querySelectorAll('.recipes-link')) {
  list.innerHTML = `
    <li><a href="#/recipes">${icon('utensils')}<span>Pantry Recipes<small>Meals from the staples on your What to Buy lists</small></span>${icon('chevronRight')}</a></li>`;
  list.querySelector('a').addEventListener('click', () => {
    recipesFrom = list.dataset.from;
    try { sessionStorage.setItem('prep-tracker:recipes-from', recipesFrom); } catch { /* not essential */ }
  });
}

const recipeMethod = (r) => (r.cook === 'none' ? 'No cooking' : 'Stove');
const recipeMeta = (r) => `Serves ${r.serves} · ${r.time} · ${recipeMethod(r)}`;

// The ingredients, steps, and tip, shared by the page, the printout and the download.
function recipeBody(r) {
  return `
    <h4>Ingredients</h4>
    <ul class="recipe-ingredients">${r.ingredients.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
    <h4>Steps</h4>
    <ol class="recipe-steps">${r.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
    ${r.tip ? `<p class="recipe-tip"><strong>Tip:</strong> ${escapeHtml(r.tip)}</p>` : ''}`;
}

// "6 Months · Your Tier", then "1 Month · Foundation" for the tiers below.
const recipeSectionLabel = (tier, own) => titleCase(`${tier.name} · ${own ? 'your tier' : 'foundation'}`);

function currentRecipeSections() {
  return recipeSections(includedTiers());
}

// Built again only when the tier changes, so recipes stay open or closed as
// you left them while you move around.
let recipesShownFor = null;

function renderRecipes() {
  const tier = currentTier();
  $('recipes-intro').textContent =
    `Ideas for meals using the food that people usually store at the ${tier.name} tier` +
    `${tier === TIERS[0] ? '. ' : ' and the tiers before it. '}` +
    'Each one is built from things on the What to Buy lists on the Food page.';
  if (recipesShownFor === tier.id) return;
  recipesShownFor = tier.id;

  $('recipes-list').innerHTML = currentRecipeSections().map(({ tier: t, recipes }) => `
    <section class="recipe-section">
      <h3>${escapeHtml(recipeSectionLabel(t, t.id === tier.id))}</h3>
      ${recipes.map((r) => `
        <details class="card ref-card recipe-card" id="recipe-${r.id}">
          <summary>
            <span class="recipe-head">
              <span class="ref-title">${escapeHtml(r.name)}</span>
              <span class="recipe-meta">${escapeHtml(recipeMeta(r))}</span>
            </span>
          </summary>
          <div class="ref-body recipe-body">${recipeBody(r)}</div>
        </details>`).join('')}
    </section>`).join('');
  $('recipes-print-doc').innerHTML = recipesDocument();
  updateRecipesToggle();
}

// Every recipe, open, as plain document markup: the printout and the download.
function recipesDocument() {
  const tier = currentTier();
  return `
    <h1>Pantry Recipes · ${escapeHtml(tier.name)}</h1>
    <p class="rd-sub">From Prep Tracker, ${escapeHtml(printDate())}. Cook on a camp stove, grill, or fire outdoors only, never indoors. During a boil-water notice, use stored or purified water.</p>
    ${currentRecipeSections().map(({ tier: t, recipes }) => `
      <section class="rd-section">
        <h2>${escapeHtml(recipeSectionLabel(t, t.id === tier.id))}</h2>
        ${recipes.map((r) => `
          <article class="rd-recipe">
            <h3>${escapeHtml(r.name)}</h3>
            <p class="rd-meta">${escapeHtml(recipeMeta(r))}</p>
            ${recipeBody(r)}
          </article>`).join('')}
      </section>`).join('')}`;
}

// A standalone page with its own styles: opens in any browser, offline.
function recipesDownloadFile() {
  const tier = currentTier();
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pantry Recipes · ${escapeHtml(tier.name)}</title>
<style>
  body { font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1a1a1a; background: #fff; max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 1.6rem; margin: 0 0 4px; }
  h2 { font-size: 1.2rem; margin: 28px 0 8px; padding-bottom: 4px; border-bottom: 2px solid #1a1a1a; }
  h3 { font-size: 1.05rem; margin: 0; }
  h4 { font-size: .8rem; text-transform: uppercase; letter-spacing: .04em; color: #555; margin: 10px 0 2px; }
  ul, ol { margin: 0; padding-left: 22px; }
  li { margin-bottom: 3px; }
  .rd-sub, .rd-meta { color: #555; font-size: .9rem; margin: 2px 0 0; }
  .rd-recipe { border: 1px solid #ccc; border-radius: 10px; padding: 14px 16px; margin: 12px 0; break-inside: avoid; }
  .recipe-tip { font-size: .9rem; margin: 10px 0 0; }
  @media print { body { padding: 0; font-size: 11pt; } .rd-recipe { border-color: #999; } }
</style>
</head>
<body>
${recipesDocument()}
</body>
</html>
`;
}

$('recipes-download').addEventListener('click', () => {
  const tier = currentTier();
  const blob = new Blob([recipesDownloadFile()], { type: 'text/html' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pantry-recipes-${tier.name.toLowerCase().replace(/\s+/g, '-')}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('recipes-print').addEventListener('click', () => {
  $('recipes-print-doc').innerHTML = recipesDocument();
  window.print();
});

function updateRecipesToggle() {
  const cards = [...$('recipes-list').querySelectorAll('details')];
  // With any recipe open the button collapses them all; otherwise it expands.
  $('recipes-toggle').textContent = cards.some(isDetailsOpen) ? 'Collapse all' : 'Expand all';
}

$('recipes-toggle').addEventListener('click', () => {
  const cards = [...$('recipes-list').querySelectorAll('details')];
  const open = !cards.some(isDetailsOpen);
  cards.forEach((d) => setDetailsOpen(d, open));
  updateRecipesToggle();
});
$('recipes-list').addEventListener('toggle', updateRecipesToggle, true);
