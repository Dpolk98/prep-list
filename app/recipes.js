// ---------- Rendering: pantry recipes ----------
// Simple meals from the staples on the What to Buy lists (recipes.js), for
// the chosen tier and the tiers below it. The page opens from a link at the
// bottom of Food and of Quick Reference; its back button returns to
// whichever one opened it. The recipes are bundled with the app (recipes.js),
// so they work with no connection.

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

// The ingredients, steps, and tip.
function recipeBody(r) {
  return `
    <h4>Ingredients</h4>
    <ul class="recipe-ingredients">${r.ingredients.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
    <h4>Steps</h4>
    <ol class="recipe-steps">${r.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
    ${r.tip ? `<p class="recipe-tip"><strong>Tip:</strong> ${escapeHtml(r.tip)}</p>` : ''}`;
}

// "6 Months · Your Tier", then "1 Month · Foundation" for the tiers below.
// Each is a collapsible section; only your tier's starts open, like What to Buy.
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
    <details class="recipe-section"${t.id === tier.id ? ' open' : ''}>
      <summary><h3>${escapeHtml(recipeSectionLabel(t, t.id === tier.id))}</h3><span class="recipe-count">${recipes.length} recipes</span></summary>
      <div class="group-tools recipe-tools"><button type="button" class="link-btn recipe-toggle">Expand all</button></div>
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
    </details>`).join('');
  updateRecipesToggle();
}

// Each tier's section has its own Expand all / Collapse all, for the recipes
// in that tier only. Opening or closing the tier's section is left to its heading.
const sectionCards = (section) => [...section.querySelectorAll('.recipe-card')];

function updateRecipesToggle() {
  for (const section of $('recipes-list').querySelectorAll('.recipe-section')) {
    // With any recipe open the button collapses them all; otherwise it expands.
    section.querySelector('.recipe-toggle').textContent = sectionCards(section).some(isDetailsOpen) ? 'Collapse all' : 'Expand all';
  }
}

$('recipes-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.recipe-toggle');
  if (!btn) return;
  const cards = sectionCards(btn.closest('.recipe-section'));
  const open = !cards.some(isDetailsOpen);
  cards.forEach((d) => setDetailsOpen(d, open));
  updateRecipesToggle();
});
$('recipes-list').addEventListener('toggle', updateRecipesToggle, true);
