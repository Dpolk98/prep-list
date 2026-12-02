// ---------- Quick Tour ----------
// An optional walk-through offered once, right after first-time setup, and
// any time from Settings → Setup. Each step dims the screen around one part
// of the app (the spotlight) and explains it in a small card beside it: where
// the pages are, how to add an item, and how to keep an eye on what you have.
//
// The card is a modal <dialog>, so the page behind it can't be tapped and
// Escape ends the tour. The spotlight is a plain element under it whose huge
// shadow does the dimming. Both move from step to step with the theme's
// motion (app/motion.js), and simply jump when motion is off.
//
// After first-time setup the install pop-up (app/install.js) waits until the
// tour is finished or skipped.

// Words for the Resources step, from whichever pages that group has.
function tourResourceNames() {
  const names = PAGES.filter((p) => p.group === 'resources').map((p) => p.name);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}` : names.join('');
}

// slug: the page the step is on ('' is the Overview). drawer: whether the
// side menu is open. targets: what the spotlight goes around (none: the card
// sits in the middle of a dimmed screen).
const TOUR_STEPS = [
  {
    slug: '', targets: () => [$('menu-btn')],
    title: 'The Menu',
    text: () => 'Every page is in this menu. Tap it any time to get around the app.',
  },
  {
    slug: '', drawer: true, targets: () => [...$('nav-list').children].slice(0, 2),
    title: 'Overview and Savings',
    text: () => 'The Overview shows how ready you are at a glance. Savings keeps track of your emergency cash and investments.',
  },
  {
    slug: '', drawer: true, targets: () => [$('nav-list').querySelector('[data-group="preps"]')],
    title: 'Your Preps',
    text: () => 'One page for each kind of supply: Water, Food, Medical and First Aid, and more. This is where you add and track what you have.',
  },
  {
    slug: '', drawer: true, targets: () => [$('nav-list').querySelector('[data-group="resources"]')],
    title: 'Resources',
    text: () => `${tourResourceNames()}: checklists, packing lists, and how-tos that work even with no connection.`,
  },
  {
    slug: '', drawer: true, targets: () => [$('nav-list').querySelector('a[href="#/settings"]')],
    title: 'Settings',
    text: () => 'Change your household, Prep Duration, Local Hazards, and theme, and back up your data.',
  },
  {
    slug: '', targets: () => [...$('cat-grid').children].slice(0, 2),
    title: 'Your Preps at a Glance',
    text: () => 'Each tile shows what you have in one category, with a badge for anything expired or expiring. Tap a tile to open its page.',
  },
  {
    slug: '', targets: () => [document.querySelector('#view-overview .summary')],
    title: 'Watch Expiration Dates',
    text: () => 'These count your items, and how many expire within 60 days or already have. Tap Expiring or Expired to see exactly which ones.',
  },
  {
    slug: 'food', targets: () => [$('food-panel')],
    title: 'Track Your Progress',
    text: () => 'The Food and Water pages show how your supplies measure up against the goal for your household and Prep Duration.',
  },
  {
    slug: 'food', targets: () => [$('supplies-details').querySelector('summary')],
    title: 'Suggestions',
    text: () => 'Ideas for what to stock, based on your Prep Duration, household, and Local Hazards. Open it, and tap Add on anything you already have to log it.',
  },
  {
    slug: 'food', targets: () => [$('form-title'), $('scan-row')],
    title: 'Add an Item',
    text: () => 'Every prep page has this at the bottom. Enter the name, quantity, expiration date, and where it’s kept. On the Food page you can also scan a barcode to fill in the details.',
  },
  {
    slug: 'food', targets: () => [$('inventory-card').querySelector('.list-head')],
    title: 'Your Inventory',
    text: () => 'Everything you add is listed here, with expired and expiring items flagged. Search, filter, or arrange by location, and use the ⋯ button on an item to use one, edit it, or delete it.',
  },
  {
    slug: '', targets: () => [],
    title: 'You’re All Set',
    text: () => 'Numbers in the menu flag expired and expiring items, so you’ll know when to check. You can take this tour again any time in Settings, under Setup.',
  },
];

let tour = null; // { step, afterSetup } while the tour is open
let tourSpotRect = null; // where the spotlight is now, or null when it's hidden

function tourOn() {
  return Boolean(tour);
}

// ---------- The offer, after first-time setup ----------

let tourOfferChoice = null;

// Called by finishSetup (app/settings.js) on a first run. Shows the offer
// once the setup pop-up has finished closing.
function offerTourAfterSetup() {
  if (lowPowerOn()) { offerInstallAfterSetup(); return; }
  const open = document.querySelector('dialog[open]');
  if (open) { open.addEventListener('close', () => setTimeout(showTourOffer, 0), { once: true }); return; }
  showTourOffer();
}

function showTourOffer() {
  if (document.querySelector('dialog[open]')) { offerInstallAfterSetup(); return; }
  tourOfferChoice = null;
  $('tour-offer-dialog').showModal();
  $('tour-offer-start').focus();
}

$('tour-offer-start').addEventListener('click', () => {
  tourOfferChoice = 'tour';
  $('tour-offer-dialog').close();
});
$('tour-offer-skip').addEventListener('click', () => $('tour-offer-dialog').close());
// Closing it any other way (Escape) counts as No thanks.
$('tour-offer-dialog').addEventListener('close', () => {
  if (tourOfferChoice === 'tour') startTour({ afterSetup: true });
  else offerInstallAfterSetup();
});

// ---------- Running the tour ----------

function startTour({ afterSetup = false } = {}) {
  if (tour || lowPowerOn()) return;
  tour = { step: 0, afterSetup };
  tourSpotRect = null;
  document.body.classList.add('touring');
  showTourStep({ first: true });
}

function endTour() {
  if (!tour) return;
  const { afterSetup } = tour;
  tour = null;
  document.body.classList.remove('touring');
  closeDrawer({ restoreFocus: false });
  hideTourSpot();
  if ($('tour-dialog').open) $('tour-dialog').close();
  if (afterSetup) offerInstallAfterSetup();
}

// Goes to the step's page, opens or closes the menu, then places the
// spotlight and the card.
function showTourStep({ first = false } = {}) {
  const step = TOUR_STEPS[tour.step];
  const place = () => {
    const drawerOpen = $('drawer').classList.contains('open');
    if (step.drawer && !drawerOpen) {
      openDrawer();
      // Both menu groups open for the tour (not saved as the user's choice).
      $('nav-list').querySelectorAll('.nav-group').forEach((d) => setDetailsOpen(d, true));
    }
    if (!step.drawer && drawerOpen) closeDrawer({ restoreFocus: false });
    // Wait for the menu to finish sliding before measuring what's in it.
    const settle = Boolean(step.drawer) !== drawerOpen && motionOn() ? motionTiming().duration + 40 : 0;
    const run = () => { if (tour && TOUR_STEPS[tour.step] === step) placeTourStep(step, first); };
    if (settle) setTimeout(run, settle); else run();
  };
  if (currentPage().slug !== step.slug) goToAfter(`#/${step.slug}`, place);
  else place();
}

function tourTargets(step) {
  return step.targets().filter((el) => el && el.isConnected && el.getClientRects().length);
}

// The box around all of a step's targets, a little bigger, in the viewport.
function tourRect(targets) {
  if (!targets.length) return null;
  const rects = targets.map((el) => el.getBoundingClientRect());
  const pad = 6;
  const left = Math.max(4, Math.min(...rects.map((r) => r.left)) - pad);
  const top = Math.max(4, Math.min(...rects.map((r) => r.top)) - pad);
  const right = Math.min(innerWidth - 4, Math.max(...rects.map((r) => r.right)) + pad);
  const bottom = Math.min(innerHeight - 4, Math.max(...rects.map((r) => r.bottom)) + pad);
  return { left, top, width: right - left, height: bottom - top };
}

// Scrolls a target on the page (not in the menu) to just under the header.
function scrollTourTargets(targets) {
  if (!targets.length || targets.some((el) => $('drawer').contains(el))) {
    targets[0]?.scrollIntoView({ block: 'nearest' });
    return;
  }
  const top = Math.min(...targets.map((el) => el.getBoundingClientRect().top));
  const bottom = Math.max(...targets.map((el) => el.getBoundingClientRect().bottom));
  const header = $('menu-btn').closest('.top').getBoundingClientRect().bottom;
  const room = innerHeight * 0.55; // the card goes in the rest
  if (top >= header + 8 && bottom <= header + 8 + room) return;
  window.scrollTo({ top: Math.max(0, scrollY + top - header - 12), behavior: 'instant' });
}

function fillTourCard(step) {
  $('tour-count').textContent = `${tour.step + 1} of ${TOUR_STEPS.length}`;
  $('tour-title').textContent = step.title;
  $('tour-text').textContent = step.text();
  $('tour-back').hidden = tour.step === 0;
  const last = tour.step === TOUR_STEPS.length - 1;
  $('tour-next').textContent = last ? 'Finish' : 'Next';
  $('tour-skip').hidden = last;
}

// Where the card goes: under the spotlight if it fits, else above it, else
// along the bottom of the screen. With no spotlight, in the middle.
function tourCardPosition(rect, card) {
  const gap = 12;
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  const left = Math.max(8, (innerWidth - width) / 2);
  if (!rect) return { left, top: Math.max(8, (innerHeight - height) / 2) };
  if (rect.top + rect.height + gap + height <= innerHeight - 8) return { left, top: rect.top + rect.height + gap };
  if (rect.top - gap - height >= 8) return { left, top: rect.top - gap - height };
  return { left, top: Math.max(8, innerHeight - height - 16) };
}

function placeTourStep(step, first = false, { animate = true } = {}) {
  const card = $('tour-dialog');
  const targets = tourTargets(step);
  scrollTourTargets(targets);
  const rect = tourRect(targets);

  const before = card.open ? card.getBoundingClientRect() : null;
  stopMotion(card);
  fillTourCard(step);
  if (!card.open) card.showModal();
  const pos = tourCardPosition(rect, card);
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;
  moveTourSpot(rect, animate);
  if (before && animate && !first) moveTourCard(card, before);
  $('tour-title').focus();
}

// Slides and resizes the card from where it was.
function moveTourCard(card, before) {
  if (!motionOn()) return;
  const after = card.getBoundingClientRect();
  const dx = before.left - after.left;
  const dy = before.top - after.top;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(before.height - after.height) < 1) return;
  const t = motionTiming();
  card.style.overflow = 'hidden';
  const anim = card.animate({
    transform: [`translate(${dx}px, ${dy}px)`, 'none'],
    height: [`${before.height}px`, `${after.height}px`],
  }, { duration: t.duration, easing: t.easing });
  playMotion(card, [anim], () => card.style.removeProperty('overflow'));
}

function spotFrame(rect) {
  // No target: a dot in the middle, so the whole screen is dimmed.
  const r = rect || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
}

function moveTourSpot(rect, animate) {
  const spot = $('tour-spot');
  const from = tourSpotRect;
  const shownBefore = !spot.hidden;
  tourSpotRect = rect;
  stopMotion(spot);
  const to = spotFrame(rect);
  Object.assign(spot.style, to);
  spot.classList.toggle('no-target', !rect);
  if (!shownBefore) { showWithMotion(spot, 'fade'); return; }
  if (!animate || !motionOn()) return;
  const start = spotFrame(from);
  const t = motionTiming();
  const frames = {};
  for (const k of Object.keys(to)) frames[k] = [start[k], to[k]];
  playMotion(spot, [spot.animate(frames, { duration: t.duration, easing: t.easing })], () => {});
}

function hideTourSpot() {
  tourSpotRect = null;
  hideWithMotion($('tour-spot'), 'fade');
}

function goToTourStep(n) {
  if (!tour) return;
  if (n >= TOUR_STEPS.length) { finishTour(); return; }
  tour.step = Math.max(0, n);
  showTourStep();
}

function finishTour() {
  endTour();
  if (currentPage().slug !== '') location.hash = '#/';
}

$('tour-next').addEventListener('click', () => goToTourStep(tour.step + 1));
$('tour-back').addEventListener('click', () => goToTourStep(tour.step - 1));
$('tour-skip').addEventListener('click', endTour);
// Escape (or anything else that closes the card) ends the tour.
$('tour-dialog').addEventListener('close', endTour);
$('tour-again').addEventListener('click', () => startTour());

// A turned phone or resized window: put everything back in place.
window.addEventListener('resize', () => {
  if (!tour || !$('tour-dialog').open) return;
  placeTourStep(TOUR_STEPS[tour.step], false, { animate: false });
});
