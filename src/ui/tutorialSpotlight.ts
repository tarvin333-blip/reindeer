/**
 * Full-screen dark spotlight filter + glowing red ring around the exact
 * target element required during mandatory Camp Onboarding & Battle Tutorials.
 *
 * Uses 4 lightweight dark backdrop strips (top/bottom/left/right) around the
 * target rect instead of a 9999px box-shadow, so 60fps canvases behind it
 * (like Camp Village & Battle) NEVER trigger giant shadow repaints!
 */

let activeTarget: HTMLElement | null = null;
let ringEl: HTMLDivElement | null = null;
let shades: [HTMLDivElement, HTMLDivElement, HTMLDivElement, HTMLDivElement] | null = null;
let syncTimerId = 0;
let lastRectSig = '';

function ensureElements(): HTMLDivElement {
  if (!shades) {
    const mk = (): HTMLDivElement => {
      const d = document.createElement('div');
      d.className = 'tut-shade-strip';
      document.body.appendChild(d);
      return d;
    };
    shades = [mk(), mk(), mk(), mk()];
  }
  if (!ringEl) {
    ringEl = document.createElement('div');
    ringEl.id = 'tutSpotlightRing';
    ringEl.className = 'tut-spotlight-ring';
    ringEl.innerHTML = '<div class="tut-spotlight-label">👆 TAP HERE!</div>';
    document.body.appendChild(ringEl);
  }
  return ringEl;
}

function setShadesVisible(show: boolean): void {
  if (!shades) return;
  for (const s of shades) {
    s.classList.toggle('show', show);
  }
}

function positionRing(): void {
  if (!activeTarget || !ringEl) return;
  if (!document.body.contains(activeTarget)) {
    clearTutorialSpotlight();
    return;
  }
  const r = activeTarget.getBoundingClientRect();
  // never point at something the player cannot press (PATCH 307, a ring off its button trapped a player)
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const off = cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight;
  let covered = false;
  if (!off && activeTarget.matches('button, [onclick]') && getComputedStyle(activeTarget).pointerEvents !== 'none') {
    const hit = document.elementFromPoint(cx, cy);
    covered = !!hit && !activeTarget.contains(hit);
  }
  if (r.width <= 0 || r.height <= 0 || off || covered) {
    if (ringEl.classList.contains('show')) ringEl.classList.remove('show');
    setShadesVisible(false);
    lastRectSig = '';
    return;
  }
  const pad = 5;
  const l = Math.max(0, Math.round(r.left - pad));
  const t = Math.max(0, Math.round(r.top - pad));
  const w = Math.round(r.width + pad * 2);
  const h = Math.round(r.height + pad * 2);
  const sig = `${l},${t},${w},${h}`;

  if (sig !== lastRectSig) {
    lastRectSig = sig;
    ringEl.style.left = `${l}px`;
    ringEl.style.top = `${t}px`;
    ringEl.style.width = `${w}px`;
    ringEl.style.height = `${h}px`;

    if (shades) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const right = Math.min(vw, l + w);
      const bottom = Math.min(vh, t + h);
      // Top strip
      shades[0].style.cssText = `left:0;top:0;width:${vw}px;height:${t}px;`;
      // Bottom strip
      shades[1].style.cssText = `left:0;top:${bottom}px;width:${vw}px;height:${Math.max(0, vh - bottom)}px;`;
      // Left strip
      shades[2].style.cssText = `left:0;top:${t}px;width:${l}px;height:${Math.max(0, bottom - t)}px;`;
      // Right strip
      shades[3].style.cssText = `left:${right}px;top:${t}px;width:${Math.max(0, vw - right)}px;height:${Math.max(0, bottom - t)}px;`;
    }

    // Place "👆 TAP HERE!" pill below if target is near the top, and keep within left/right edges
    const label = ringEl.firstElementChild as HTMLElement | null;
    if (label) {
      const placeBelow = r.top < 64;
      label.classList.toggle('below', placeBelow);
      const centerX = r.left + r.width / 2, half = label.getBoundingClientRect().width / 2 + 6;
      label.classList.toggle('align-right', centerX > window.innerWidth - half);
      label.classList.toggle('align-left', centerX < half);
    }
  }
  if (!ringEl.classList.contains('show')) {
    ringEl.classList.add('show');
  }
  setShadesVisible(true);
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

  const ring = ensureElements();
  const label = ring.firstElementChild as HTMLElement | null;
  if (label) {
    label.textContent = opts?.label ?? '👆 TAP HERE!';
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
    syncTimerId = window.setInterval(positionRing, 220);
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
  setShadesVisible(false);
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
  layerWatchId = window.setInterval(syncTutorialLayers, 180);
}
