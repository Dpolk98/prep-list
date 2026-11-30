// ---------- Install prompt ----------
// When Prep Tracker is open in a normal browser tab, the Overview shows a
// card that says it can be installed, and how. It never shows in the
// installed app (opened from the home screen, the dock or the app list).
//
// - Chrome, Edge, Samsung Internet and other Chromium browsers fire
//   `beforeinstallprompt`; the card then has an Install button that opens
//   the browser's own install pop-up. If that event never comes (already
//   installed, or the browser decided not to offer it) the card stays hidden.
// - iPhone and iPad have no such event, so the card lists the steps:
//   Share, then Add to Home Screen.
// - Safari on a Mac: File, then Add to Dock.
// - Android browsers without the event (Firefox): the browser menu, Install.
// - Anything else (Firefox on a computer can't install web apps): no card.
//
// "Not now" hides the card for good on this device. The same steps stay in
// Settings → About the App, as long as the app is open in a browser.

const INSTALL_KEY = 'prep-tracker:install';

// The waiting browser install pop-up (Chromium only), or null.
let installEvent = null;

function runningInstalled() {
  if (navigator.standalone === true) return true; // iPhone and iPad
  return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']
    .some((mode) => matchMedia(`(display-mode: ${mode})`).matches);
}

function installDismissed() {
  try { return localStorage.getItem(INSTALL_KEY) === 'dismissed'; } catch { return false; }
}

function isAppleTouch() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPad asking for the desktop site
}

// Which way this browser installs: 'native', 'ios', 'mac', 'android' or null.
function installKind() {
  // Installing needs the offline files, which need http or https.
  if (!/^https?:$/.test(location.protocol) || runningInstalled()) return null;
  if (installEvent) return 'native';
  if (isAppleTouch()) return 'ios';
  if ('onbeforeinstallprompt' in window) return null; // Chromium: wait for the event
  const ua = navigator.userAgent;
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return 'mac';
  if (/Android/.test(ua)) return 'android';
  return null;
}

const INSTALL_SHARE_ICON = '<svg class="install-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2"/></svg>';
const INSTALL_ADD_ICON = '<svg class="install-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';

// The steps for browsers without an Install button. Built from fixed text only.
function installStepsHtml(kind) {
  if (kind === 'ios') {
    // Home-screen apps on iPhone keep their own storage, apart from Safari's.
    const carry = hadSavedData
      ? '<p class="hint">The home-screen app starts empty, because iPhone keeps its data apart from the browser’s. To bring your supplies over, export a backup first in <a href="#/settings/backup">Settings, Backup</a>, then import it in the app.</p>'
      : '';
    return `<ol class="install-steps">
      <li>Tap the <span class="install-nowrap">Share button ${INSTALL_SHARE_ICON}</span> in the browser’s toolbar.</li>
      <li>Scroll down and tap <strong>Add to Home</strong> <span class="install-nowrap"><strong>Screen</strong> ${INSTALL_ADD_ICON}.</span></li>
      <li>Tap <strong>Add</strong>.</li>
    </ol>${carry}`;
  }
  if (kind === 'mac') {
    return '<ol class="install-steps"><li>In the menu bar, choose <strong>File</strong>, then <strong>Add to Dock</strong>.</li></ol>';
  }
  if (kind === 'android') {
    return '<ol class="install-steps"><li>Open the browser’s menu (⋮).</li><li>Tap <strong>Install</strong> or <strong>Add to Home Screen</strong>.</li></ol>';
  }
  return '';
}

function fillInstallBox(prefix, kind) {
  $(`${prefix}-steps`).innerHTML = installStepsHtml(kind);
  $(`${prefix}-steps`).hidden = kind === 'native';
  $(`${prefix}-btn`).hidden = kind !== 'native';
  // Settings has no "Not now", so its button row goes when there's no button.
  if (prefix === 'install-about') $(`${prefix}-btn`).parentElement.hidden = kind !== 'native';
}

// Called from renderOverview() and when the browser's state changes.
// `animate`: the card is appearing or going without a page change.
function renderInstallCard({ animate = false } = {}) {
  const kind = installDismissed() ? null : installKind();
  const card = $('install-card');
  if (kind) fillInstallBox('install-card', kind);
  if (Boolean(kind) === !card.hidden) return;
  if (!animate) card.hidden = !kind;
  else if (kind) showWithMotion(card);
  else hideWithMotion(card);
}

function renderInstallAbout({ animate = false } = {}) {
  const kind = installKind();
  const box = $('install-about');
  if (kind) fillInstallBox('install-about', kind);
  if (Boolean(kind) === !box.hidden) return;
  if (!animate) box.hidden = !kind;
  else animateSize(box.parentElement, () => { box.hidden = !kind; });
}

function refreshInstallPrompts() {
  if (lowPowerOn()) return;
  const page = currentPage();
  if (page === PAGES[0]) renderInstallCard({ animate: true });
  else $('install-card').hidden = true;
  renderInstallAbout({ animate: page.section === 'about' });
}

async function promptInstall() {
  const event = installEvent;
  if (!event) return;
  installEvent = null; // each event can open the pop-up only once
  event.prompt();
  try { await event.userChoice; } catch { /* closed */ }
  // If they said no, Chromium usually fires the event again later.
  refreshInstallPrompts();
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // our card replaces the browser's own mini bar
  installEvent = e;
  refreshInstallPrompts();
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  try { localStorage.setItem(INSTALL_KEY, 'dismissed'); } catch { /* not essential */ }
  refreshInstallPrompts();
});

$('install-card-btn').addEventListener('click', promptInstall);
$('install-about-btn').addEventListener('click', promptInstall);
$('install-later').addEventListener('click', () => {
  try { localStorage.setItem(INSTALL_KEY, 'dismissed'); } catch { /* hides for this visit only */ }
  hideWithMotion($('install-card'));
});
