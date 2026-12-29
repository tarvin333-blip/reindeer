/**
 * Big-screen scaling (PATCH 61): the game is a 430px-wide phone column. On a high-resolution
 * monitor (1080p and up at 100% OS scaling) that column was tiny and the text unreadable, so
 * #app is CSS-zoomed to fill the window height (design height ~900px). Touch devices (phones,
 * tablets) stay at zoom 1, except small windows (split screen), which shrink (PATCH 325). Overlays appended to <body> are not zoomed; they
 * position from getBoundingClientRect, which already returns the zoomed (visual) rect.
 */
const DESIGN_H = 900;

function applyScale(): void {
  const app = document.getElementById('app');
  if (!app) return;
  const vw = window.innerWidth;
  const visual = window.visualViewport;
  const vh = Math.floor(Math.min(window.innerHeight, visual?.height ?? window.innerHeight));
  const root = document.documentElement.style;
  root.setProperty('--visible-height', vh + 'px');
  root.setProperty('--visible-top', Math.max(0, Math.floor(visual?.offsetTop ?? 0)) + 'px');
  // Mouse/trackpad screens only: phones and tablets (touch, no hover) always stay at 1
  const desktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let z = desktop ? vh / DESIGN_H : 1;
  z = Math.min(z, (vw - 16) / 436); // never wider than the window
  z = Math.round(Math.max(1, Math.min(3, z)) * 100) / 100;
  if (z < 1.08) z = 1;
  // PATCH 325: a split screen or floating window on a phone: shrink the whole game so nothing is cut or overlaps.
  // Not while a keyboard is up (it makes the window short for a moment).
  const typing = document.activeElement instanceof HTMLInputElement;
  if (!desktop && !typing && (vw < 320 || vh < 520)) z = Math.round(Math.max(0.55, Math.min(1, vw / 360, vh / 640)) * 100) / 100;
  document.documentElement.style.setProperty('--app-zoom', String(z));
  document.body.classList.toggle('app-zoomed', z !== 1);
}

export function initDesktopScale(): void {
  applyScale();
  window.addEventListener('resize', applyScale);
  window.visualViewport?.addEventListener('resize', applyScale);
  window.visualViewport?.addEventListener('scroll', applyScale);
  window.addEventListener('pageshow', applyScale);
}
