// ---------- Rendering: Go-Bags ----------
// Bags of 30 L or less, each a get-home bag, a get-out bag, or both.
// Laid out like the Preps pages: Suggestions (the list in go-bag.js), Add an
// Item, and the Bag Inventory, grouped by category. Add on a suggestion fills
// in the form, as on the Preps pages. Each item has a type (a suggestion, or
// something else in one of the bag's categories), and items of a suggestion's
// type count toward it. What's in the bag counts toward the space and weight
// meter at the top. Items on the Preps pages whose Location is the bag's name
// show in the Bag Inventory too, with their usual actions menu.

// "2.3 L", "0.3 L", "<0.1 L"
const litersText = (n) => (n > 0 && n < 0.1 ? '<0.1' : String(round1(n))) + ' L';
// "4.7 lb", "<0.1 lb"
const poundsText = (n) => (n > 0 && n < 0.1 ? '<0.1' : String(round1(n))) + ' lb';

function useTag(use) {
  const u = GO_BAG_USES[use] || GO_BAG_USES.both;
  return `<span class="use-tag ${use}" title="${u.long}">${u.label}</span>`;
}

// Name, note, and a line of tags, size, and weight, for the Suggestions.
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

// A suggestion: Add, or "In bag" once the bag holds enough of it (as on the
// Preps pages). One that calls for two shows "1 of 2" until it has both.
function suggestionRow({ gear: g, count, need, have }) {
  const label = escapeHtml(g.name);
  const action = have ? '<span class="have">In bag</span>'
    : `${count ? `<span class="gobag-partial">${round1(count)} of ${need}</span>` : ''}<button type="button" class="add-supply" data-gear-add="${label}" aria-label="Add ${label} to this bag">Add</button>`;
  return `
    <li class="gear">${gearBody(g.name, g.note, useTag(g.use), gearSpace(g), poundsText(g.lb))}
      <span class="gobag-gear-action">${action}</span>
    </li>`;
}

// What an item's type reads as: the suggestion's name, or "Other water".
function bagTypeName(type) {
  const cat = goBagTypeCat(type);
  if (!cat) return type;
  const c = GO_BAG_CATS.find((x) => x.id === cat);
  return cat === 'other' ? 'Other' : `Other ${(c?.name || '').toLowerCase()}`;
}

// One of the bag's own items, laid out like an inventory row on the Preps
// pages, with the same actions menu.
function bagItemRow(i) {
  const open = i.id === openMenuId;
  const q = Number(i.quantity);
  const each = [itemEach(i, 'liters') && litersText(itemEach(i, 'liters') * q), itemEach(i, 'lb') && poundsText(itemEach(i, 'lb') * q)]
    .filter(Boolean).join(', ');
  const estimated = i.liters == null && i.lb == null && each ? ' <span class="est">est.</span>' : '';
  const facts = [
    ['Quantity', escapeHtml(String(q))],
    ['Type', escapeHtml(bagTypeName(i.type))],
    each && ['Size', each + estimated],
    i.note && ['Notes', escapeHtml(i.note)],
  ].filter(Boolean).map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('');
  return `
    <li class="item bag-item${q > 0 ? '' : ' used-up'}" data-id="${escapeHtml(i.id)}">
      <div class="item-head">
        <div class="title">${escapeHtml(i.name)}${q > 0 ? '' : '<span class="badge expired">Used up</span>'}</div>
        <div class="item-menu">
          <button type="button" class="menu-btn" data-bag-act="menu" aria-expanded="${open}"
            aria-controls="menu-${escapeHtml(i.id)}" aria-label="Actions for ${escapeHtml(i.name)}">${icon('dots')}</button>
          <div class="menu" id="menu-${escapeHtml(i.id)}" ${open ? '' : 'hidden'}>
            <button type="button" data-bag-act="dec"><span class="menu-sym" aria-hidden="true">−</span>Use one</button>
            <button type="button" data-bag-act="inc"><span class="menu-sym" aria-hidden="true">+</span>Add one</button>
            <button type="button" data-bag-act="edit">Edit</button>
            <button type="button" data-bag-act="del" class="danger">Delete</button>
          </div>
        </div>
      </div>
      <dl class="facts">${facts}</dl>
    </li>`;
}

// The Type list for Add an Item: the general types the bag's Suggestions
// call for (Water, Socks, Light…), each under the section that suggests it,
// plus "Other …" for each core category, so a type always sorts the item
// into one of the bag's categories. `keep` is a type to list even if the bag
// no longer suggests it (an item being edited).
function bagTypeOptions(sections, keep) {
  const opt = (value) => `<option value="${escapeHtml(value)}">${escapeHtml(bagTypeName(value))}</option>`;
  const typeAt = goBagTypeSections(sections);
  const listed = new Set(typeAt.keys());
  const groups = sections.map((s) => {
    const types = [...typeAt].filter(([, id]) => id === s.id).map(([t]) => t).sort((x, y) => x.localeCompare(y));
    if (!s.hazard) listed.add(goBagCatType(s.id));
    const other = s.hazard ? '' : opt(goBagCatType(s.id));
    if (!types.length && !other) return '';
    return `<optgroup label="${escapeHtml(titleCase(s.label))}">${types.map(opt).join('')}${other}</optgroup>`;
  });
  const rest = GO_BAG_CATS.map((c) => goBagCatType(c.id)).filter((t) => !listed.has(t));
  if (keep && !listed.has(keep) && !rest.includes(keep)) rest.push(keep);
  return `<option value="" disabled>Choose a type</option>${groups.join('')}<optgroup label="Other">${rest.map(opt).join('')}</optgroup>`;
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
  const inventory = inventoryInBag(state.items, bag);
  const sections = goBagSections(hazards, bag.items, bag.type, inventory);
  return { sections, inventory, t: goBagTotals(sections, bag.items) };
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
  const { sections, inventory, t } = bagTotals(bag, hazards);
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
  const inBag = t.itemCount + inventory.length;
  $('gobag-weight').innerHTML = inBag
    ? `About <strong>${poundsText(t.packedLb)}</strong> packed so far, in ${plural(inBag, 'item')}. ${t.packedCount} of ${plural(t.count, 'suggestion')} covered.`
    : `Nothing packed yet. Tap Add on a suggestion below, or add an item, as things go in the bag.`;
  const which = mode === 'both' ? 'The full list' : `The ${GO_BAG_MODES[mode].label} list`;
  const plus = t.itemCount ? ', with what’s already in the bag,' : '';
  $('gobag-plan').innerHTML = left >= 0
    ? `${which}${state.hazards.length ? ` for your Local Hazards` : ''}${plus} comes to about <strong>${litersText(t.liters)}</strong> and <strong>${poundsText(t.lb)}</strong>, marked on the bar, so ${own ? `your <strong>${round1(limit)} L bag</strong> has room for it` : `a <strong>${limit} L bag</strong> is enough`}. That leaves about ${litersText(left)} for the gaps between things and for personal items.`
    : `${which}${plus} comes to about <strong>${litersText(t.liters)}</strong>, which is over ${own ? `your ${round1(limit)} L bag` : `the ${limit} L limit`}. Wear the bulkiest layer, keep walking shoes at work or in the car, or leave out what you’re least likely to need.`;
  $('gobag-plan').classList.toggle('warn-text', left < 0);

  // Suggestions, in collapsible sections.
  const toPack = t.count - t.packedCount;
  $('gobag-suggest-count').textContent = toPack ? `${toPack} to pack` : 'All in bag';
  const hazardTip = state.hazards.length ? '' :
    '<p class="hint hazard-tip">Choose your Local Hazards, such as winter storms or wildfire, on the <a href="#/settings/hazards">Local Hazards</a> page in Settings to add what they call for.</p>';
  $('gobag-list').innerHTML = sections.map((s) => {
    const open = goBagOpen.has(s.id) ? goBagOpen.get(s.id) : s.open;
    const left = s.entries.length - s.packedCount;
    const status = left ? `${left} to pack` : '<span class="all-packed">All in bag</span>';
    return `
      <details class="supply-section gobag-section" data-section="${s.id}"${open ? ' open' : ''}>
        <summary>
          <span class="supply-section-label">${escapeHtml(titleCase(s.label))}</span>
          <span class="supply-section-count">${status}${s.liters ? ` · ${litersText(s.liters)}` : ''}</span>
        </summary>
        <ul class="supplies gear-list">${s.entries.map(suggestionRow).join('')}</ul>
      </details>`;
  }).join('') + hazardTip;

  // Add an Item: its Type list follows the bag's Suggestions.
  const typeSel = $('gobag-item-type');
  const chosen = typeSel.value;
  typeSel.innerHTML = bagTypeOptions(sections, chosen);
  typeSel.value = chosen;
  if (!typeSel.value) typeSel.selectedIndex = 0;
  updateBagEstimate();

  // Bag Inventory: the bag's items and the Preps items kept in it, grouped
  // by category like the inventory on the Preps pages.
  const groups = goBagItemGroups(sections, bag.items, inventory);
  $('gobag-items-count').textContent = inBag ? plural(inBag, 'item') : '';
  $('gobag-groups').innerHTML = groups.map((g) => {
    const key = `inv-${g.id}`;
    const open = goBagOpen.has(key) ? goBagOpen.get(key) : true;
    return `
      <details class="item-group gobag-group" data-section="${escapeHtml(key)}"${open ? ' open' : ''}>
        <summary>
          <span class="group-icon">${icon(g.icon || 'package')}</span>
          <span class="group-title"><span class="group-name">${escapeHtml(titleCase(g.name))}</span></span>
          <span class="group-count">${plural(g.entries.length, 'item')}</span>
        </summary>
        <ul class="items">${g.entries.map((e) => (e.prep ? itemRow(e.item, { inBag: true }) : bagItemRow(e.item))).join('')}</ul>
      </details>`;
  }).join('');
  $('gobag-items-empty').hidden = Boolean(inBag);
  $('gobag-group-tools').hidden = !inBag;
  $('gobag-inv-hint').innerHTML = `Items on your Preps pages show here too when their Location is <strong>${escapeHtml(bag.name)}</strong>, exactly as the bag is named.`;
  renderGoBagGroupsToggle();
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

// "Expand all" or "Collapse all" for the Bag Inventory groups.
function renderGoBagGroupsToggle() {
  const anyOpen = [...$('gobag-groups').querySelectorAll('.gobag-group')].some(isDetailsOpen);
  $('gobag-groups-toggle').textContent = anyOpen ? 'Collapse all' : 'Expand all';
  $('gobag-groups-toggle').dataset.open = String(!anyOpen);
}

$('gobag-groups-toggle').addEventListener('click', () => {
  const open = $('gobag-groups-toggle').dataset.open === 'true';
  for (const d of $('gobag-groups').querySelectorAll('.gobag-group')) {
    setDetailsOpen(d, open);
    goBagOpen.set(d.dataset.section, open);
  }
  renderGoBagGroupsToggle();
});

$('gobag-groups').addEventListener('toggle', (e) => {
  const group = e.target.closest?.('.gobag-group');
  if (group !== e.target) return;
  goBagOpen.set(group.dataset.section, group.open);
  renderGoBagGroupsToggle();
}, true);

// Redraws the page after something goes into or comes out of the bag. The
// Bag Inventory grows or shrinks with the theme's animation, and every
// section and group stays open or closed as it was.
function rerenderBag() {
  for (const d of document.querySelectorAll('#gobag-list .gobag-section, #gobag-groups .gobag-group')) {
    goBagOpen.set(d.dataset.section, isDetailsOpen(d));
  }
  saveState();
  animateSize($('gobag-items-wrap'), renderGoBag);
}

// ---------- Add an Item / Edit Item ----------
let editingBagItemId = null;

// The size and weight boxes show the suggestion's estimate for one of it.
function updateBagEstimate() {
  const probe = { name: $('gobag-item-name').value, type: $('gobag-item-type').value, liters: null, lb: null };
  const l = itemEach(probe, 'liters');
  const lb = itemEach(probe, 'lb');
  $('gobag-item-liters').placeholder = l ? `est. ${round1(l) || '<0.1'}` : 'e.g. 0.5';
  $('gobag-item-lb').placeholder = lb ? `est. ${round1(lb) || '<0.1'}` : 'e.g. 0.3';
}

function resetBagForm() {
  editingBagItemId = null;
  $('gobag-item-form').reset();
  $('gobag-item-quantity').value = 1;
  $('gobag-item-type').selectedIndex = 0;
  $('gobag-form-title').textContent = 'Add an Item';
  $('gobag-item-submit').textContent = 'Add item';
  $('gobag-item-cancel').hidden = true;
  updateBagEstimate();
}

function fillBagForm(values) {
  $('gobag-item-name').value = values.name || '';
  $('gobag-item-type').innerHTML = bagTypeOptions(bagTotals(currentBag()).sections, values.type);
  $('gobag-item-type').value = values.type || '';
  $('gobag-item-quantity').value = values.quantity ?? 1;
  $('gobag-item-liters').value = values.liters ?? '';
  $('gobag-item-lb').value = values.lb ?? '';
  $('gobag-item-note').value = values.note || '';
  updateBagEstimate();
  $('gobag-form-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('gobag-item-quantity').focus({ preventScroll: true });
  $('gobag-item-quantity').select();
}

// Add on a suggestion fills in the form with its type (as the name too),
// and how many are still needed, as on the Preps pages.
$('gobag-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-gear-add]');
  if (!btn) return;
  const name = btn.dataset.gearAdd;
  const entry = bagTotals(currentBag()).sections.flatMap((s) => s.entries).find((x) => x.gear.name === name);
  const type = entry?.gear.type || GO_BAG_GEAR.get(name)?.gear.type;
  resetBagForm();
  fillBagForm({ name: type || name, type, quantity: entry ? Math.max(1, entry.need - entry.count) : 1 });
});

// Typing a type's or a suggestion's name picks that type, if none is chosen yet.
$('gobag-item-name').addEventListener('input', () => {
  const sel = $('gobag-item-type');
  if (sel.value) return;
  const type = itemType({ name: $('gobag-item-name').value });
  if (type && [...sel.options].some((o) => o.value === type)) { sel.value = type; updateBagEstimate(); }
});
$('gobag-item-type').addEventListener('change', updateBagEstimate);

$('gobag-item-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const bag = currentBag();
  const item = goBagItem({
    name: $('gobag-item-name').value,
    type: $('gobag-item-type').value,
    quantity: $('gobag-item-quantity').value,
    liters: $('gobag-item-liters').value,
    lb: $('gobag-item-lb').value,
    note: $('gobag-item-note').value,
  }, editingBagItemId || newId());
  if (!item) return;
  const at = bag.items.findIndex((i) => i.id === item.id);
  if (at >= 0) bag.items[at] = item; else bag.items.push(item);
  resetBagForm();
  rerenderBag();
});

$('gobag-item-cancel').addEventListener('click', () => resetBagForm());

// The actions menu on the bag's own items: Use one, Add one, Edit, Delete.
// Preps items in the bag use the Preps pages' own handler (onItemAction).
$('gobag-groups').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-bag-act]');
  if (!btn) return;
  const id = btn.closest('.bag-item').dataset.id;
  const bag = currentBag();
  const item = bag.items.find((i) => i.id === id);
  if (!item) return;
  const act = btn.dataset.bagAct;
  if (act === 'menu') {
    const wasOpen = openMenuId === id;
    closeItemMenu();
    if (!wasOpen) {
      openMenuId = id;
      btn.setAttribute('aria-expanded', 'true');
      const menu = btn.nextElementSibling;
      showWithMotion(menu);
      menu.querySelector('button').focus();
    }
    return;
  }
  if (act !== 'inc' && act !== 'dec') closeItemMenu();
  switch (act) {
    case 'inc': item.quantity = (Number(item.quantity) || 0) + 1; break;
    case 'dec': item.quantity = Math.max(0, (Number(item.quantity) || 0) - 1); break;
    case 'edit':
      editingBagItemId = item.id;
      $('gobag-form-title').textContent = 'Edit Item';
      $('gobag-item-submit').textContent = 'Save';
      $('gobag-item-cancel').hidden = false;
      fillBagForm(item);
      return;
    case 'del':
      if (!confirm(`Delete "${item.name}"?`)) return;
      bag.items = bag.items.filter((i) => i.id !== id);
      if (editingBagItemId === id) resetBagForm();
      rerenderBag();
      return;
  }
  saveState();
  renderGoBag();
  document.querySelector(`#gobag-groups .bag-item[data-id="${CSS.escape(id)}"] [data-bag-act="${act}"]`)?.focus();
});

// Show a bag's list, keeping the grid where it was.
function showBag(id) {
  if (id === state.goBag.current) return;
  state.goBag.current = id;
  goBagOpen.clear(); // a different list, so its sections start fresh
  resetBagForm();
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
    // Changing the type keeps every item: one whose type the new bag type
    // doesn't suggest moves to its category, and back if the type is changed back.
    if (bag.type !== type) goBagOpen.clear();
    Object.assign(bag, { name, type, location, volume });
  } else {
    const id = newId();
    state.goBag.bags.push({ id, name, type, location, volume, items: [] });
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
