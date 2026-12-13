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
let rafId = 0;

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
    ringEl.classList.remove('show');
    return;
  }
  const pad = 5;
  ringEl.style.left = `${Math.round(r.left - pad)}px`;
  ringEl.style.top = `${Math.round(r.top - pad)}px`;
  ringEl.style.width = `${Math.round(r.width + pad * 2)}px`;
  ringEl.style.height = `${Math.round(r.height + pad * 2)}px`;

  // Place "👆 กดตรงนี้!" pill below if target is near the top, otherwise above
  const label = ringEl.firstElementChild as HTMLElement | null;
  if (label) {
    const placeBelow = r.top < 64;
    label.classList.toggle('below', placeBelow);
  }
  ringEl.classList.add('show');
}

function syncLoop(): void {
  if (!activeTarget) {
    rafId = 0;
    return;
  }
  positionRing();
  rafId = requestAnimationFrame(syncLoop);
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
  if (!rafId) {
    rafId = requestAnimationFrame(syncLoop);
  }
}

export function clearTutorialSpotlight(): void {
  if (activeTarget) {
    activeTarget.classList.remove('tut-highlight');
    activeTarget = null;
  }
  if (ringEl) {
    ringEl.classList.remove('show');
  }
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}
