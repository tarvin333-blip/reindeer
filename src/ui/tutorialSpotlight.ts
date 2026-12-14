/**
 * Full-screen dark spotlight filter + glowing red pulsing ring around the exact
 * target element required during mandatory Camp Onboarding & Battle Tutorials.
 *
 * Uses a pointer-events:none cutout ring with a huge 9999px dark box-shadow so:
 *  - Everything outside the target button is dimmed with a dark filter
 *  - The target button itself stays 100% bright, crisp, and directly clickable
 *  - Instruction banners (#campQuestBanner / #tutorialCoach) sit at higher z-index
 */

let activeTarget: HTMLElement | null = null;
let ringEl: HTMLDivElement | null = null;
let syncTimerId = 0;
let lastRectSig = '';

function ensureRingEl(): HTMLDivElement {
  if (!ringEl) {
    ringEl = document.createElement('div');
    ringEl.id = 'tutSpotlightRing';
    ringEl.className = 'tut-spotlight-ring';
    ringEl.innerHTML = '<div class="tut-spotlight-label">👆 กดตรงนี้!</div>';
    document.body.appendChild(ringEl);
  }
  return ringEl;
}

function positionRing(): void {
  if (!activeTarget || !ringEl) return;
  if (!document.body.contains(activeTarget)) {
    clearTutorialSpotlight();
    return;
  }
  const r = activeTarget.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) {
    if (ringEl.classList.contains('show')) ringEl.classList.remove('show');
    lastRectSig = '';
    return;
  }
  const pad = 5;
  const l = Math.round(r.left - pad);
  const t = Math.round(r.top - pad);
  const w = Math.round(r.width + pad * 2);
  const h = Math.round(r.height + pad * 2);
  const sig = `${l},${t},${w},${h}`;

  if (sig !== lastRectSig) {
    lastRectSig = sig;
    ringEl.style.left = `${l}px`;
    ringEl.style.top = `${t}px`;
    ringEl.style.width = `${w}px`;
    ringEl.style.height = `${h}px`;

    // Place "👆 กดตรงนี้!" pill below if target is near the top, and keep within left/right edges
    const label = ringEl.firstElementChild as HTMLElement | null;
    if (label) {
      const placeBelow = r.top < 64;
      label.classList.toggle('below', placeBelow);
      const centerX = r.left + r.width / 2;
      label.classList.toggle('align-right', centerX > window.innerWidth - 76);
      label.classList.toggle('align-left', centerX < 76);
    }
  }
  if (!ringEl.classList.contains('show')) {
    ringEl.classList.add('show');
  }
}

export function setTutorialSpotlight(target: HTMLElement | string | null, opts?: { label?: string; scroll?: boolean }): void {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) {
    clearTutorialSpotlight();
    return;
  }
  if (activeTarget && activeTarget !== el) {
    activeTarget.classList.remove('tut-highlight');
  }
  activeTarget = el;
  lastRectSig = '';
  el.classList.add('tut-highlight');

  const ring = ensureRingEl();
  const label = ring.firstElementChild as HTMLElement | null;
  if (label) {
    label.textContent = opts?.label ?? '👆 กดตรงนี้!';
  }

  if (opts?.scroll !== false) {
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch {
      // ignore scroll errors
    }
  }

  positionRing();
  if (!syncTimerId) {
    syncTimerId = window.setInterval(positionRing, 180);
  }
}

export function clearTutorialSpotlight(): void {
  if (activeTarget) {
    activeTarget.classList.remove('tut-highlight');
    activeTarget = null;
  }
  lastRectSig = '';
  if (ringEl) {
    ringEl.classList.remove('show');
  }
  if (syncTimerId) {
    clearInterval(syncTimerId);
    syncTimerId = 0;
  }
}

/**
 * Tutorial layer arbitration watcher.
 * Keeps exactly ONE instruction layer interactive at a time:
 *  - body.guided-open        → Elder / VN guided dialogue is on top (z120); coach hidden
 *  - body.overlay-modal-open → some modal / prologue / loading screen is open, so the
 *                              spotlight ring + quest banner + battle coach drop below it
 *                              (prevents windows stacking on each other & stealing taps)
 */
let layerWatchId = 0;
function syncTutorialLayers(): void {
  const body = document.body;
  const guided = document.getElementById('guidedTutModal');
  const guidedOpen = !!guided && guided.classList.contains('open');
  let blocking = guidedOpen;
  if (!blocking) {
    const open = document.querySelectorAll<HTMLElement>('.modal-bg.open, .prologue-overlay.open, .loading-screen.show');
    open.forEach(m => {
      if (activeTarget && m.contains(activeTarget)) return;
      blocking = true;
    });
  }
  body.classList.toggle('guided-open', guidedOpen);
  body.classList.toggle('overlay-modal-open', blocking);
}

export function startTutorialLayerWatcher(): void {
  if (layerWatchId) return;
  syncTutorialLayers();
  layerWatchId = window.setInterval(syncTutorialLayers, 120);
}
