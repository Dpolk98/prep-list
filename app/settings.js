// ---------- Rendering: settings ----------

// ---------- Prep Duration slider ----------
// One slider with a stop per tier, used on the Settings page and in setup.
// The stops are evenly spaced (not to scale), each has a tappable label, and
// the chosen tier is described in a card underneath that resizes with the
// theme's animation as you slide.
function tierGoalText(t) {
  return t.days === null
    ? `${money.format(savingsGoal(t))} for ${state.savings.beyondYears} yrs`
    : money.format(savingsGoal(t));
}

function tierDetail(t) {
  return `
    <strong>${escapeHtml(t.name)}</strong>
    <span class="tier-title">${escapeHtml(t.title)}</span>
    <span class="tier-mindset">${escapeHtml(t.mindset)}</span>
    <span class="tier-goal">Savings goal ${tierGoalText(t)}</span>
    ${tierAmountsList(t)}`;
}

// What to keep at this tier for the household: in setup, the household
// being set up; elsewhere, the saved one.
function tierAmountsList(t) {
  const h = setup?.household || state;
  const amounts = tierAmounts(t, { people: h.adults + h.children, meds: h.meds, pets: h.pets }, CALORIES_PER_DAY);
  return `
    <div class="tier-amounts">
      <h3>What to Keep</h3>
      <p class="tier-amounts-for">For ${escapeHtml(householdText(h))}</p>
      <ul>
        ${amounts.map((a) => `
          <li><span class="tier-amount-label">${escapeHtml(a.label)}</span><strong>${escapeHtml(a.amount)}</strong><span class="tier-amount-note">${escapeHtml(a.note)}</span></li>`).join('')}
      </ul>
    </div>`;
}

const tierIndex = (id) => Math.max(0, TIERS.findIndex((t) => t.id === id));

function tierPicker(selectedId = state.tier) {
  const i = tierIndex(selectedId);
  const last = TIERS.length - 1;
  return `
    <input type="range" class="tier-range" min="0" max="${last}" step="1" value="${i}"
      aria-label="Prep Duration" aria-valuetext="${escapeHtml(TIERS[i].name)}">
    <div class="tier-scale" aria-hidden="true" style="--gaps: ${last}">
      ${TIERS.map((t, n) => `<button type="button" tabindex="-1" data-stop="${n}" class="${n === i ? 'selected' : ''}" style="--n: ${n}">${escapeHtml(t.name)}</button>`).join('')}
    </div>
    <div class="tier-option selected tier-detail" aria-live="polite">${tierDetail(TIERS[i])}</div>`;
}

// Moves a picker to tier `n` and redraws its card, animating the change in
// size. Returns the tier's id.
function showTierStop(box, n) {
  const range = box.querySelector('.tier-range');
  if (Number(range.value) !== n) range.value = n;
  range.setAttribute('aria-valuetext', TIERS[n].name);
  box.querySelectorAll('[data-stop]').forEach((b) => b.classList.toggle('selected', Number(b.dataset.stop) === n));
  const detail = box.querySelector('.tier-detail');
  animateSize(detail, () => { detail.innerHTML = tierDetail(TIERS[n]); });
  return TIERS[n].id;
}

// Builds the picker in `box`, or brings an existing one up to date without
// rebuilding it (so a slide in progress isn't interrupted).
function renderTierPicker(box, selectedId) {
  if (!box.querySelector('.tier-range')) { box.innerHTML = tierPicker(selectedId); return; }
  const n = tierIndex(selectedId);
  if (Number(box.querySelector('.tier-range').value) !== n) showTierStop(box, n);
  else box.querySelector('.tier-detail').innerHTML = tierDetail(TIERS[n]);
}

// Calls `pick(id)` whenever the slider moves or a label is tapped.
function onTierPick(box, pick) {
  box.addEventListener('input', (e) => {
    if (e.target.matches('.tier-range')) pick(showTierStop(box, Number(e.target.value)));
  });
  box.addEventListener('click', (e) => {
    const stop = e.target.closest('[data-stop]');
    if (!stop) return;
    const id = showTierStop(box, Number(stop.dataset.stop));
    box.querySelector('.tier-range').focus();
    pick(id);
  });
}

// One checkbox per hazard, used on the Settings page and in onboarding.
function hazardOptions(chosen = state.hazards) {
  return HAZARDS.map((h) => `
    <label class="hazard-option">
      <input type="checkbox" value="${h.id}" ${chosen.includes(h.id) ? 'checked' : ''}>
      ${icon(h.icon)}<span>${escapeHtml(titleCase(h.name))}</span>
    </label>`).join('');
}

// ---------- Household ----------
// Adults and children with − and + buttons, then a checkbox each for
// special medications and pets. Used on Settings and in onboarding; `get`
// and `set` read and change the answers each one is working on.
const HOUSEHOLD_COUNTS = [
  { key: 'adults', name: 'Adults', note: '18 and over', min: 1, one: 'adult', many: 'adults' },
  { key: 'children', name: 'Children', note: 'Under 18', min: 0, one: 'child', many: 'children' },
];
// `children: true` marks a box that only shows when there are children.
const HOUSEHOLD_CHECKS = [
  { key: 'infants', icon: 'babyBottle', name: 'One or more of the children is an infant', note: 'Shows baby supplies, like formula and bottles.', children: true },
  { key: 'meds', icon: 'pill', name: 'Someone needs prescription or special medications', note: 'Shows prescription suggestions, like extra refills.' },
  { key: 'pets', icon: 'paw', name: 'We have pets', note: 'Shows pet food and supply suggestions.' },
];

function householdForm(h) {
  return `
    <div class="household-counts">
      ${HOUSEHOLD_COUNTS.map((c) => `
        <div class="count-row">
          <span class="count-label"><strong>${c.name}</strong><span>${c.note}</span></span>
          <button type="button" class="step-btn" data-step="${c.key}" data-by="-1" aria-label="One fewer ${c.one}" ${h[c.key] <= c.min ? 'disabled' : ''}>−</button>
          <input type="number" data-count="${c.key}" min="${c.min}" max="${HOUSEHOLD_MAX}" step="1" inputmode="numeric" pattern="[0-9]*" value="${h[c.key]}" aria-label="${c.name}">
          <button type="button" class="step-btn" data-step="${c.key}" data-by="1" aria-label="One more ${c.one}" ${h[c.key] >= HOUSEHOLD_MAX ? 'disabled' : ''}>+</button>
        </div>`).join('')}
    </div>
    <div class="household-checks">
      ${HOUSEHOLD_CHECKS.map((c) => `
        <label class="hazard-option household-check" data-check-row="${c.key}" ${c.children && !(h.children > 0) ? 'hidden' : ''}>
          <input type="checkbox" data-check="${c.key}" ${h[c.key] ? 'checked' : ''}>
          ${icon(c.icon)}<span><span class="check-name">${c.name}</span><span class="check-note">${c.note}</span></span>
        </label>`).join('')}
    </div>`;
}

function bindHouseholdForm(box, get, set) {
  const update = (key, value) => {
    const c = HOUSEHOLD_COUNTS.find((x) => x.key === key);
    const n = clampCount(value, c.min);
    box.querySelector(`[data-count="${key}"]`).value = n;
    box.querySelector(`[data-step="${key}"][data-by="-1"]`).disabled = n <= c.min;
    box.querySelector(`[data-step="${key}"][data-by="1"]`).disabled = n >= HOUSEHOLD_MAX;
    if (n !== get()[key]) set({ [key]: n });
    // The infant box pops in once there are children, and out with none.
    if (key === 'children') {
      for (const c of HOUSEHOLD_CHECKS.filter((x) => x.children)) {
        const row = box.querySelector(`[data-check-row="${c.key}"]`);
        if (row.hidden !== !(n > 0)) animateSize(row, () => { row.hidden = !(n > 0); });
      }
    }
  };
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-step]');
    if (btn) update(btn.dataset.step, get()[btn.dataset.step] + Number(btn.dataset.by));
  });
  box.addEventListener('change', (e) => {
    const { count, check } = e.target.dataset;
    if (count) update(count, e.target.value);
    if (check) set({ [check]: e.target.checked });
  });
  // Enter or Done only closes the keyboard.
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.count) { e.preventDefault(); e.target.blur(); }
  });
}

// Settings saves each change straight away. The form already shows the
// change (and may be animating the infant box in or out), so this render
// leaves it alone. Checking focus isn't enough: on iPhone, tapping a
// button doesn't focus it, so the form was rebuilt mid-animation.
let householdFromForm = false;
bindHouseholdForm($('settings-household'), () => state, (change) => {
  Object.assign(state, change);
  state.people = state.adults + state.children;
  saveState();
  householdFromForm = true;
  try { render(); } finally { householdFromForm = false; }
});

// ---------- Themes ----------
// How the app looks, kept per device (in this browser only, not in backups).
// The page's <head> applies the saved theme before anything is drawn, so
// there's no flash of the default look. `status` colours the phone's status
// bar in light and dark mode.
const THEME_KEY = 'prep-tracker:theme';
const THEMES = [
  { id: 'default', name: 'Default', note: 'Calm greens on a warm, plain background.', status: ['#f6f5f1', '#141715'] },
  { id: 'aero', name: 'Aero Glass', note: 'Glossy, see-through panels over a bright sky, like desktops of the late 2000s.', status: ['#bfe3fa', '#0b2233'] },
  { id: 'contrast', name: 'High Contrast', note: 'Black and white, bigger text, and heavy outlines. Easiest to read in bright sun.', status: ['#ffffff', '#000000'] },
  { id: 'night', name: 'Night Red', note: 'Dim red on black, which is gentler on your night vision in the dark.', status: ['#000000', '#000000'] },
  { id: 'field', name: 'Field Manual', note: 'Bold, plain type on grid paper, like a field notebook.', status: ['#4b5320', '#363c1a'] },
  { id: 'terminal', name: 'Terminal', note: 'Glowing green type on a black screen, like an old computer.', status: ['#020a04', '#020a04'] },
  { id: 'paper', name: 'Paper', note: 'Handwritten headings on lined notebook paper.', status: ['#f3eee2', '#1b1a1f'] },
  { id: 'pastel', name: 'Pastel', note: 'Soft colors and rounded shapes.', status: ['#f6f1fa', '#1f1b30'] },
];

function currentTheme() {
  let id = null;
  try { id = localStorage.getItem(THEME_KEY); } catch { /* no storage */ }
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

function setTheme(id) {
  try {
    if (id === THEMES[0].id) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, id);
  } catch { /* stays for this visit only */ }
  if (id === THEMES[0].id) delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  render();
}

function themeOptions() {
  const chosen = currentTheme().id;
  return THEMES.map((t) => `
    <button type="button" class="theme-option ${t.id === chosen ? 'selected' : ''}" data-theme-id="${t.id}" aria-pressed="${t.id === chosen}">
      <span class="theme-swatch theme-swatch-${t.id}" aria-hidden="true"><span></span><span></span><span></span></span>
      <strong>${escapeHtml(t.name)}</strong>
      <span class="theme-note">${escapeHtml(t.note)}</span>
    </button>`).join('');
}

$('settings-themes').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-theme-id]');
  if (!btn || btn.dataset.themeId === currentTheme().id) return;
  setTheme(btn.dataset.themeId);
  $('settings-themes').querySelector(`[data-theme-id="${btn.dataset.themeId}"]`)?.focus();
});

// ---------- Settings list and pages ----------

function settingsMenu() {
  const groups = [...new Set(SETTINGS_PAGES.map((p) => p.group))];
  return groups.map((g) => `
    <ul class="card settings-list">
      ${SETTINGS_PAGES.filter((p) => p.group === g && settingsPageShown(p)).map((p) => `
        <li><a href="#/${p.slug}">${icon(p.icon)}<span>${escapeHtml(p.name)}</span>${icon('chevronRight')}</a></li>`).join('')}
    </ul>`).join('');
}

// Contact the Developer stays out of the list until it has a key to send with.
function settingsPageShown(p) {
  return p.section !== 'contact' || contactReady();
}

// The list of titles on Settings itself, or one setting's page.
function renderSettings(page) {
  const section = page.parent === 'settings' ? page.section : null;
  $('settings-menu').hidden = Boolean(section);
  if (!section) $('settings-menu').innerHTML = settingsMenu();
  $('view-settings').querySelectorAll('[data-settings]').forEach((el) => { el.hidden = el.dataset.settings !== section; });

  if (section === 'household' && !householdFromForm && !$('settings-household').contains(document.activeElement)) {
    $('settings-household').innerHTML = householdForm(state);
  }
  if (section === 'tier') renderTierPicker($('settings-tiers'), state.tier);
  if (section === 'hazards') $('settings-hazards').innerHTML = hazardOptions();
  if (section === 'theme') $('settings-themes').innerHTML = themeOptions();
  if (section === 'savings') renderSavingsSettings();

  if (section === 'backup') {
    const info = backupInfo();
    $('backup-last').textContent = info.last
      ? `Last backup exported from this device: ${formatLongDate(info.last)} (${daysAgo(info.last)}).${info.changedSince ? ` You’ve made ${changesSinceText(info)} since then.` : ''}`
      : 'No backup exported from this device yet.';
  }
}

onTierPick($('settings-tiers'), (id) => {
  if (id === state.tier) return;
  state.tier = id;
  saveState();
  render();
});

// The age and income pickers on the Savings goal settings page, and the goal they give.
function renderSavingsSettings() {
  $('settings-age').innerHTML = rangeOptions(AGE_RANGES, state.savings.ageRange);
  $('settings-income').innerHTML = rangeOptions(INCOME_BRACKETS, state.savings.incomeBracket);
  renderInvestLevel();
  const age = ageRange();
  const bracket = incomeBracket();
  $('settings-invest-goal').textContent = age && bracket
    ? `Your investment goal: ${money.format(investGoal())} (about ${age.multiple}× a yearly income of ${money.format(bracket.income)}${investLevel() === INVEST_LEVEL.suggested ? '' : `, at ${investLevel()}%`}).`
    : 'Choose both to see your investment goal.';
}

// The goal level slider: its value, the % beside it, and the reset button.
function renderInvestLevel() {
  const level = investLevel();
  if (document.activeElement !== $('settings-level')) $('settings-level').value = level;
  $('settings-level-value').textContent = `${level}%`;
  $('settings-level-reset').hidden = level === INVEST_LEVEL.suggested;
}

$('settings-level').addEventListener('input', (e) => {
  state.savings.investLevel = Number(e.target.value) || INVEST_LEVEL.suggested;
  saveState();
  animateSize($('settings-level-reset'), renderSavingsSettings);
});

$('settings-level-reset').addEventListener('click', () => {
  state.savings.investLevel = INVEST_LEVEL.suggested;
  saveState();
  animateSize($('settings-level-reset'), renderSavingsSettings);
  $('settings-level').focus();
});

for (const [id, key] of [['settings-age', 'ageRange'], ['settings-income', 'incomeBracket']]) {
  $(id).addEventListener('change', (e) => {
    state.savings[key] = Number(e.target.value) || 0;
    saveState();
    renderSavingsSettings();
  });
}

// ---------- Tier picker ----------

// ---------- First-use setup ----------
// Four short questions, answered once: your prep duration, who's
// in your household, your Local Hazards, and age and income ranges for the
// investment goal. Nothing is saved until Finish, so if
// the app is closed partway through, setup simply starts again next time.

let setup = null; // { step, tier, household, hazards, ageRange, incomeBracket } while setup is open
const SETUP_STEPS = [
  {
    title: 'How Long Are You Preparing For?',
    hint: 'Slide to choose. Each tier builds on the ones before it. You can change this any time in Settings.',
  },
  {
    title: 'Who Are You Preparing For?',
    hint: 'Count everyone in your household, including yourself. It sets how much water and food you’ll need.',
  },
  {
    title: 'Local Hazards',
    hint: 'Choose any that apply where you live. Each one adds a few suggestions to the What to Buy lists. It’s fine to leave these blank, and you can change them any time in Settings.',
  },
  {
    title: 'Your Savings Goal',
    hint: 'Your age and income ranges suggest a goal for your investments. Your answers stay on this device and are never shared. You can skip this, and change it any time in Settings.',
  },
];

// `again` is a run from Settings: it starts from the current answers and
// can be cancelled, which leaves everything as it was.
function openSetup() {
  setup = {
    step: 1, tier: state.tier || TIERS[0].id, hazards: [...state.hazards], again: Boolean(state.tier),
    // A first run starts with both boxes clear; a run from Settings starts
    // from your current answers.
    household: state.tier
      ? { adults: state.adults, children: state.children, infants: state.infants, meds: state.meds, pets: state.pets }
      : { adults: state.adults, children: state.children, infants: false, meds: false, pets: false },
    ageRange: Number(state.savings.ageRange) || 0, incomeBracket: Number(state.savings.incomeBracket) || 0,
  };
  renderSetup();
  $('setup-dialog').showModal();
  focusSetup();
}

function renderSetup() {
  const { step } = setup;
  const info = SETUP_STEPS[step - 1];
  $('setup-step').textContent = `Step ${step} of ${SETUP_STEPS.length}`;
  [...$('setup-progress').children].forEach((bar, i) => {
    bar.classList.toggle('done', i < step - 1);
    bar.classList.toggle('current', i === step - 1);
  });
  $('setup-title').textContent = info.title;
  $('setup-hint').textContent = info.hint;
  $('setup-tier').hidden = step !== 1;
  $('setup-household').hidden = step !== 2;
  $('setup-hazards').hidden = step !== 3;
  $('setup-savings').hidden = step !== 4;
  if (step === 1) $('setup-tier').innerHTML = tierPicker(setup.tier);
  if (step === 2) $('setup-household').innerHTML = householdForm(setup.household);
  if (step === 3) $('setup-hazards').innerHTML = hazardOptions(setup.hazards);
  if (step === 4) {
    $('setup-age').innerHTML = rangeOptions(AGE_RANGES, setup.ageRange);
    $('setup-income').innerHTML = rangeOptions(INCOME_BRACKETS, setup.incomeBracket);
  }
  $('setup-back').hidden = step === 1 && !setup.again;
  $('setup-back').textContent = step === 1 ? 'Cancel' : 'Back';
  $('setup-next').textContent = step === SETUP_STEPS.length ? 'Finish' : 'Continue';
}

// Focus lands on what's useful for each step, without bringing up a
// phone's keyboard: the Prep Duration slider, then the adults + button,
// then the first hazard.
function focusSetup() {
  const target = setup.step === 1 ? $('setup-tier').querySelector('.tier-range')
    : setup.step === 2 ? $('setup-household').querySelector('[data-by="1"]')
    : setup.step === 3 ? $('setup-hazards').querySelector('input')
    : $('setup-age');
  target?.focus();
}

// What's been entered on the current step.
function readSetupStep() {
  if (setup.step === 2) {
    const box = $('setup-household');
    for (const c of HOUSEHOLD_COUNTS) setup.household[c.key] = clampCount(box.querySelector(`[data-count="${c.key}"]`).value, c.min);
  }
  if (setup.step === 3) {
    const checked = [...$('setup-hazards').querySelectorAll('input:checked')].map((el) => el.value);
    setup.hazards = HAZARDS.map((h) => h.id).filter((id) => checked.includes(id));
  }
  if (setup.step === 4) {
    setup.ageRange = Number($('setup-age').value) || 0;
    setup.incomeBracket = Number($('setup-income').value) || 0;
  }
}

function goToSetupStep(step) {
  readSetupStep();
  setup.step = step;
  animateSize($('setup-dialog'), renderSetup);
  focusSetup();
}

function finishSetup() {
  readSetupStep();
  const firstTime = !setup.again;
  state.tier = setup.tier || TIERS[0].id;
  Object.assign(state, setup.household);
  state.people = state.adults + state.children;
  state.hazards = setup.hazards;
  state.savings.ageRange = setup.ageRange;
  state.savings.incomeBracket = setup.incomeBracket;
  setup = null;
  saveState();
  $('setup-dialog').close();
  render();
  if (firstTime) offerInstallAfterSetup();
}

onTierPick($('setup-tier'), (id) => { setup.tier = id; });
$('setup-next').addEventListener('click', () => {
  if (setup.step < SETUP_STEPS.length) goToSetupStep(setup.step + 1);
  else finishSetup();
});
$('setup-back').addEventListener('click', () => {
  if (setup.step > 1) goToSetupStep(setup.step - 1);
  else cancelSetup();
});

function cancelSetup() {
  setup = null;
  $('setup-dialog').close();
  $('setup-again').focus();
}

$('setup-again').addEventListener('click', openSetup);
bindHouseholdForm($('setup-household'), () => setup.household, (change) => Object.assign(setup.household, change));
// First-use setup needs its answers, so Escape doesn't close it; a run
// from Settings can be cancelled with Escape.
$('setup-dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  if (setup?.again) cancelSetup();
});
