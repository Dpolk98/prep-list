// ---------- Rendering: Go-Bags ----------
// Bags of 30 L or less, each a get-home bag, a get-out bag, or both.
// Laid out like the Preps pages: Suggestions (the list in go-bag.js, with an
// Add button on each), In This Bag (what's been added, saved per bag), and
// Add an Item for the user's own things. What's in the bag counts toward the
// space and weight meter at the top.
// The bag is tracked on its own: nothing here reads from or adds to the
// inventory on the Preps pages.

// "2.3 L", "0.3 L", "<0.1 L"
const litersText = (n) => (n > 0 && n < 0.1 ? '<0.1' : String(round1(n))) + ' L';
// "4.7 lb", "<0.1 lb"
const poundsText = (n) => (n > 0 && n < 0.1 ? '<0.1' : String(round1(n))) + ' lb';

function useTag(use) {
  const u = GO_BAG_USES[use] || GO_BAG_USES.both;
  return `<span class="use-tag ${use}" title="${u.long}">${u.label}</span>`;
}

// Name, note, and a line of tags, size, and weight, for both lists.
function gearBody(name, note, tag, liters, lb) {
  const meta = tag + [liters, lb].filter(Boolean).map((m) => `<span>${m}</span>`).join('');
  return `
      <div class="gear-body">
        <span class="supply-name">${escapeHtml(name)}</span>
        ${note ? `<span class="supply-note">${escapeHtml(note)}</span>` : ''}
        ${meta ? `<span class="gear-meta">${meta}</span>` : ''}
      </div>`;
}

const gearSpace = (g) => (g.outside ? 'Clips outside' : litersText(g.liters));

// A suggestion: Add, or "In bag" once it's been added (as on the Preps pages).
function suggestionRow({ gear: g, packed }) {
  const action = packed ? '<span class="have">In bag</span>'
    : `<button type="button" class="add-supply" data-gear-add="${escapeHtml(g.name)}" aria-label="Add ${escapeHtml(g.name)} to this bag">Add</button>`;
  return `
    <li class="gear">${gearBody(g.name, g.note, useTag(g.use), gearSpace(g), poundsText(g.lb))}
      ${action}
    </li>`;
}

// A row in In This Bag. Suggested gear comes out with one tap, since Add
// puts it back; the user's own items take a second tap.
function inBagGearRow(g) {
  return `
    <li class="gear">${gearBody(g.name, g.note, useTag(g.use), gearSpace(g), poundsText(g.lb))}
      <button type="button" class="remove-gear" data-gear-remove="${escapeHtml(g.name)}" aria-label="Take ${escapeHtml(g.name)} out of this bag">Remove</button>
    </li>`;
}

// An inventory item from a Preps page whose Location is this bag's name.
// It's changed or taken out on its own page, so the row links there.
function inventoryRow(i) {
  const page = PAGES.find((p) => p.cat === i.category);
  const qty = `${i.quantity ?? ''} ${i.unit || ''}`.trim();
  const tag = `<span class="use-tag gobag-own-tag">${escapeHtml(page?.name || i.category)}</span>`;
  return `
    <li class="gear">${gearBody(i.name, i.notes, tag, escapeHtml(qty), '')}
      ${page ? `<a class="link-btn gobag-inv-link" href="#/${page.slug}" aria-label="Open ${escapeHtml(i.name)} on the ${escapeHtml(page.name)} page">Open</a>` : ''}
    </li>`;
}

function ownItemRow(i) {
  return `
    <li class="gear">${gearBody(i.name, i.note, '<span class="use-tag gobag-own-tag">Your own</span>',
      i.liters ? litersText(i.liters) : '', i.lb ? poundsText(i.lb) : '')}
      <button type="button" class="remove-gear" data-item-remove="${escapeHtml(i.id)}" aria-label="Remove ${escapeHtml(i.name)}">Remove</button>
    </li>`;
}

// Sections the user opened or closed, by id, kept until the app is closed
// (the same as the Suggestions sections).
const goBagOpen = new Map();

// The bag the page shows.
function currentBag() {
  return state.goBag.bags.find((b) => b.id === state.goBag.current) || state.goBag.bags[0];
}

// One bag's list and totals, for the grid and for the page.
function bagTotals(bag, hazards = chosenHazards()) {
  const sections = goBagSections(hazards, bag.packed, bag.type);
  return { sections, t: goBagTotals(sections, bag.items) };
}

const packedStatus = (t) => (t.packedCount === 0 ? 'Not started'
  : t.packedCount === t.count ? 'All packed'
  : `${t.packedCount} of ${t.count} packed`);

function bagSquare(bag, hazards) {
  const { t } = bagTotals(bag, hazards);
  const pct = t.count ? Math.round((t.packedCount / t.count) * 100) : 0;
  const here = bag.id === state.goBag.current;
  return `
    <button type="button" class="gobag-bag ${here ? 'selected' : ''}" data-bag="${escapeHtml(bag.id)}" aria-pressed="${here}">
      <span class="gobag-bag-name">${escapeHtml(bag.name)}</span>
      ${useTag(bag.type)}
      <span class="gobag-bag-where ${bag.location ? '' : 'none'}">${bag.location ? escapeHtml(bag.location) : 'No location yet'}</span>
      <span class="gobag-bag-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
      <span class="gobag-bag-status">${t.count && t.packedCount === t.count ? `<span class="all-packed">${packedStatus(t)}</span>` : packedStatus(t)} · ${round1(bagLiters(bag, t.liters))} L</span>
    </button>`;
}

function renderGoBag() {
  const hazards = chosenHazards();
  const bag = currentBag();
  const mode = bag.type;
  const { sections, t } = bagTotals(bag, hazards);
  const limit = bagLiters(bag, t.liters);
  const own = bag.volume != null; // the user entered the bag's volume

  // Your bags: a square for each bag, then one for adding another.
  const n = state.goBag.bags.length;
  $('gobag-bags-count').textContent = n === 1 ? '1 bag' : `${n} bags`;
  $('gobag-grid').innerHTML = state.goBag.bags.map((b) => bagSquare(b, hazards)).join('') + `
    <button type="button" class="gobag-bag gobag-add" id="gobag-add">
      <span class="gobag-add-plus" aria-hidden="true">+</span>
      <span class="gobag-bag-name">Add a bag</span>
    </button>`;

  // The bag being packed.
  $('gobag-current-name').textContent = bag.name;
  $('gobag-current-meta').innerHTML = `${useTag(mode)}<span>${bag.location ? escapeHtml(bag.location) : 'No location yet'}</span>`;
  $('gobag-mode-blurb').textContent = GO_BAG_MODES[mode].blurb;
  $('gobag-size-label').textContent = `of space packed in ${own ? 'your' : 'a'} ${round1(limit)} L bag, estimated`;

  // Space and weight meter.
  $('gobag-liters').textContent = round1(t.packedLiters);
  $('gobag-limit').textContent = ` / ${round1(limit)} L`;
  $('gobag-bar').style.width = `${Math.min(100, Math.round((t.packedLiters / limit) * 100))}%`;
  $('gobag-bar').classList.toggle('over', t.packedLiters > limit);
  $('gobag-plan-mark').style.left = `${Math.min(100, (t.liters / limit) * 100)}%`;
  const left = limit - t.liters;
  const invCount = inventoryInBag(state.items, bag).length;
  const extras = [t.ownCount && `${plural(t.ownCount, 'item')} of your own`, invCount && `${invCount} from your Preps pages`].filter(Boolean);
  const ownText = extras.length ? `, plus ${extras.join(' and ')}` : '';
  $('gobag-weight').innerHTML = t.packedCount || t.ownCount || invCount
    ? `About <strong>${poundsText(t.packedLb)}</strong> packed so far: ${t.packedCount} of ${plural(t.count, 'suggestion')}${ownText}.`
    : `Nothing packed yet. Tap Add on a suggestion below as it goes in the bag.`;
  const which = mode === 'both' ? 'The full list' : `The ${GO_BAG_MODES[mode].label} list`;
  const plus = t.ownCount ? ', plus your own items,' : '';
  $('gobag-plan').innerHTML = left >= 0
    ? `${which}${state.hazards.length ? ` for your Local Hazards` : ''}${plus} comes to about <strong>${litersText(t.liters)}</strong> and <strong>${poundsText(t.lb)}</strong>, marked on the bar, so ${own ? `your <strong>${round1(limit)} L bag</strong> has room for it` : `a <strong>${limit} L bag</strong> is enough`}. That leaves about ${litersText(left)} for the gaps between things and for personal items.`
    : `${which}${plus} comes to about <strong>${litersText(t.liters)}</strong>, which is over ${own ? `your ${round1(limit)} L bag` : `the ${limit} L limit`}. Wear the bulkiest layer, keep walking shoes at work or in the car, or leave out what you’re least likely to need.`;
  $('gobag-plan').classList.toggle('warn-text', left < 0);

  // Suggestions, in collapsible sections.
  const toPack = t.count - t.packedCount;
  $('gobag-suggest-count').textContent = toPack ? `${toPack} to pack` : 'All packed';
  const hazardTip = state.hazards.length ? '' :
    '<p class="hint hazard-tip">Choose your Local Hazards, such as winter storms or wildfire, on the <a href="#/settings/hazards">Local Hazards</a> page in Settings to add what they call for.</p>';
  $('gobag-list').innerHTML = sections.map((s) => {
    const open = goBagOpen.has(s.id) ? goBagOpen.get(s.id) : s.open;
    const left = s.entries.length - s.packedCount;
    const status = left ? `${left} to pack` : '<span class="all-packed">All packed</span>';
    return `
      <details class="supply-section gobag-section" data-section="${s.id}"${open ? ' open' : ''}>
        <summary>
          <span class="supply-section-label">${escapeHtml(titleCase(s.label))}</span>
          <span class="supply-section-count">${status}${s.liters ? ` · ${litersText(s.liters)}` : ''}</span>
        </summary>
        <ul class="supplies gear-list">${s.entries.map(suggestionRow).join('')}</ul>
      </details>`;
  }).join('') + hazardTip;

  // In This Bag: suggested gear in list order, then the user's own items.
  const packedGear = sections.flatMap((s) => s.entries.filter((e) => e.packed).map((e) => e.gear));
  // Then anything on the Preps pages whose Location is this bag's name.
  const inventory = inventoryInBag(state.items, bag);
  const inBag = packedGear.length + bag.items.length + inventory.length;
  $('gobag-items-count').textContent = inBag ? plural(inBag, 'item') : '';
  $('gobag-items').innerHTML = packedGear.map(inBagGearRow).join('') + bag.items.map(ownItemRow).join('')
    + inventory.map(inventoryRow).join('');
  $('gobag-inv-hint').innerHTML = `To add something from your Preps pages, set its Location to <strong>${escapeHtml(bag.name)}</strong>, exactly as the bag is named. Change its Location there to take it out.`;
  $('gobag-items').hidden = !inBag;
  $('gobag-items-empty').hidden = Boolean(inBag);
  renderGoBagToggle();
}

// "Expand all" or "Collapse all", as on the inventory lists.
function renderGoBagToggle() {
  const all = [...$('gobag-list').querySelectorAll('.gobag-section')];
  // With any section open the button collapses them all; otherwise it expands.
  const anyOpen = all.some(isDetailsOpen);
  $('gobag-toggle-all').textContent = anyOpen ? 'Collapse all' : 'Expand all';
  $('gobag-toggle-all').dataset.open = String(!anyOpen);
}

$('gobag-toggle-all').addEventListener('click', () => {
  const open = $('gobag-toggle-all').dataset.open === 'true';
  for (const d of $('gobag-list').querySelectorAll('.gobag-section')) {
    setDetailsOpen(d, open);
    goBagOpen.set(d.dataset.section, open);
  }
  renderGoBagToggle();
});

$('gobag-list').addEventListener('toggle', (e) => {
  const section = e.target.closest?.('.gobag-section');
  if (section !== e.target) return;
  goBagOpen.set(section.dataset.section, section.open);
  renderGoBagToggle();
}, true);

// Redraws the page after something goes into or comes out of the bag. In
// This Bag grows or shrinks with the theme's animation, and each Suggestions
// section stays open or closed as it was.
function rerenderBag() {
  for (const d of $('gobag-list').querySelectorAll('.gobag-section')) goBagOpen.set(d.dataset.section, isDetailsOpen(d));
  saveState();
  animateSize($('gobag-items-wrap'), renderGoBag);
}

// Add on a suggestion puts it in the bag.
$('gobag-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-gear-add]');
  if (!btn) return;
  const name = btn.dataset.gearAdd;
  const bag = currentBag();
  if (!bag.packed.includes(name)) bag.packed.push(name);
  rerenderBag();
});

$('gobag-items').addEventListener('click', (e) => {
  const bag = currentBag();
  const gear = e.target.closest('[data-gear-remove]');
  if (gear) {
    bag.packed = bag.packed.filter((n) => n !== gear.dataset.gearRemove);
    rerenderBag();
    return;
  }
  const own = e.target.closest('[data-item-remove]');
  if (!own) return;
  // The user's own item takes a second tap, since it would have to be typed again.
  if (!own.classList.contains('confirm')) {
    own.classList.add('confirm');
    own.textContent = 'Tap again';
    return;
  }
  bag.items = bag.items.filter((i) => i.id !== own.dataset.itemRemove);
  rerenderBag();
});

// Add an Item: the user's own things, saved with the bag shown.
$('gobag-item-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const item = goBagItem({
    name: $('gobag-item-name').value,
    liters: $('gobag-item-liters').value,
    lb: $('gobag-item-lb').value,
    note: $('gobag-item-note').value,
  }, newId());
  if (!item) return;
  currentBag().items.push(item);
  $('gobag-item-form').reset();
  rerenderBag();
});

// Show a bag's list, keeping the grid where it was.
function showBag(id) {
  if (id === state.goBag.current) return;
  state.goBag.current = id;
  goBagOpen.clear(); // a different list, so its sections start fresh
  saveState();
  renderGoBag();
  $('gobag-grid').querySelector(`[data-bag="${CSS.escape(id)}"]`)?.focus();
}

$('gobag-grid').addEventListener('click', (e) => {
  if (e.target.closest('#gobag-add')) return openBagDialog();
  const btn = e.target.closest('[data-bag]');
  if (btn) showBag(btn.dataset.bag);
});

$('gobag-edit').addEventListener('click', () => openBagDialog(currentBag()));

// ---------- Add or edit a bag ----------
let editingBagId = null;

function openBagDialog(bag = null) {
  editingBagId = bag?.id || null;
  $('gobag-bag-title').textContent = bag ? 'Edit Bag' : 'Add a Bag';
  $('gobag-bag-save').textContent = bag ? 'Save' : 'Add';
  // A bag can be deleted as long as another one is left.
  $('gobag-bag-delete').hidden = !bag || state.goBag.bags.length < 2;
  $('gobag-bag-delete').textContent = 'Delete bag';
  delete $('gobag-bag-delete').dataset.confirm;
  $('gobag-bag-name').value = bag?.name || '';
  $('gobag-bag-location').value = bag?.location || '';
  $('gobag-bag-volume').value = bag?.volume ?? '';
  const type = bag?.type || 'both';
  $('gobag-bag-type').innerHTML = Object.entries(GO_BAG_MODES).map(([id, m]) => `
    <label class="tier-option gobag-type-option">
      <input type="radio" name="gobag-type" value="${id}" ${id === type ? 'checked' : ''}>
      <strong>${titleCase(m.label)}</strong>
      <span class="tier-title">${m.blurb}</span>
    </label>`).join('');
  $('gobag-bag-dialog').showModal();
  $('gobag-bag-name').focus();
}

$('gobag-bag-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('gobag-bag-name').value.trim().slice(0, GO_BAG_NAME_MAX);
  if (!name) return;
  const type = goBagMode($('gobag-bag-form').elements['gobag-type'].value);
  const location = $('gobag-bag-location').value.trim().slice(0, GO_BAG_LOCATION_MAX);
  // A blank or out-of-range volume uses the recommended size.
  const volume = goBagVolume($('gobag-bag-volume').value);
  const bag = editingBagId && state.goBag.bags.find((b) => b.id === editingBagId);
  if (bag) {
    // Changing the type keeps everything packed: gear the new type doesn't
    // list is hidden, and comes back if the type is changed back.
    if (bag.type !== type) goBagOpen.clear();
    Object.assign(bag, { name, type, location, volume });
  } else {
    const id = newId();
    state.goBag.bags.push({ id, name, type, location, volume, packed: [], items: [] });
    state.goBag.current = id;
    goBagOpen.clear();
  }
  saveState();
  $('gobag-bag-dialog').close();
  renderGoBag();
});

// The keyboard's Enter (or Done) key just closes the keyboard, so the
// popup only saves from its Add or Save button.
$('gobag-bag-form').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  e.preventDefault();
  e.target.blur();
});

$('gobag-bag-cancel').addEventListener('click', () => $('gobag-bag-dialog').close());

// Deleting takes a second tap, since everything listed in the bag goes with it.
$('gobag-bag-delete').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!btn.dataset.confirm) {
    btn.dataset.confirm = '1';
    btn.textContent = 'Tap again to delete';
    return;
  }
  state.goBag.bags = state.goBag.bags.filter((b) => b.id !== editingBagId);
  if (state.goBag.current === editingBagId) state.goBag.current = state.goBag.bags[0].id;
  goBagOpen.clear();
  saveState();
  $('gobag-bag-dialog').close();
  renderGoBag();
});

// ---------- First visit: "Do you already have a bag set up?" ----------
// Asked once (saved as state.goBag.asked, so it's part of backups). "Not yet"
// opens the Choosing a bag section as a popup; it also stays at the bottom of
// the page. Waits while another popup, such as first-use setup, is open.
function askAboutBagIfNeeded() {
  if (state.goBag.asked || !state.tier) return;
  if (document.querySelector('dialog[open]')) return;
  $('gobag-ask-dialog').showModal();
}

// Any way of closing it, Escape included, counts as answered.
$('gobag-ask-dialog').addEventListener('close', () => {
  if (state.goBag.asked) return;
  state.goBag.asked = true;
  saveState();
});

$('gobag-ask-yes').addEventListener('click', () => $('gobag-ask-dialog').close());

$('gobag-ask-no').addEventListener('click', () => {
  $('gobag-ask-dialog').close();
  openChooseBag();
});

// The popup shows a copy of the section at the bottom of the page.
function openChooseBag() {
  const body = $('gobag-choose-dialog-body');
  body.replaceChildren(...[...$('gobag-choose-body').children].map((el) => el.cloneNode(true)));
  $('gobag-choose-dialog').showModal();
  // Start at the top, even on a phone where the button is below the fold.
  $('gobag-choose-done').focus({ preventScroll: true });
  $('gobag-choose-dialog').scrollTop = 0;
}

$('gobag-choose-done').addEventListener('click', () => $('gobag-choose-dialog').close());
