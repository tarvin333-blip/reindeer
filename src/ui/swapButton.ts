/**
 * SWAP button (PATCH 94, user): a floating button at the bottom-left of the board that flips the two
 * blocks of the current pair. Size + opacity are set in Settings (localStorage SWAP_KEY). It uses its own
 * pointerdown, so it works with a SECOND finger while the first finger is still aiming on the board
 * (the board only drops on the pointerup of the finger that started on it, battleController.ts).
 * PC keyboard: ← → / Numpad 4 6 aim, ↑ / Numpad 8 swap, ↓ / Numpad 2 / Space / Enter drop.
 */
const SWAP_KEY = 'xmas_swap_btn_v1';
export type SwapSize = 'S' | 'M' | 'L';
export interface SwapPrefs { size: SwapSize; op: number; on: boolean }
const SIZES: Record<SwapSize, number> = { S: 48, M: 60, L: 76 };
const OPS = [40, 70, 100];

export function getSwapPrefs(): SwapPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(SWAP_KEY) || '{}');
    return { size: p.size in SIZES ? p.size : 'M', op: OPS.includes(p.op) ? p.op : 70, on: p.on !== false };
  } catch {
    return { size: 'M', op: 70, on: true };
  }
}
function setSwapPrefs(p: SwapPrefs): void {
  try { localStorage.setItem(SWAP_KEY, JSON.stringify(p)); } catch { /* ignore */ }
  applySwapPrefs();
}
export function cycleSwapSize(): void {
  const p = getSwapPrefs();
  p.size = p.size === 'S' ? 'M' : p.size === 'M' ? 'L' : 'S';
  setSwapPrefs(p);
}
export function cycleSwapOpacity(): void {
  const p = getSwapPrefs();
  p.op = OPS[(OPS.indexOf(p.op) + 1) % OPS.length];
  setSwapPrefs(p);
}
export function toggleSwapButton(): void {
  const p = getSwapPrefs();
  p.on = !p.on;
  setSwapPrefs(p);
}
export function applySwapPrefs(): void {
  const b = document.getElementById('swapFab');
  if (!b) return;
  const p = getSwapPrefs();
  b.style.setProperty('--swap-size', `${SIZES[p.size]}px`);
  b.style.setProperty('--swap-op', `${p.op / 100}`);
  b.style.display = p.on ? '' : 'none';
}

let readyShown: boolean | null = null;
/** Called every battle frame: dims the button while there is no pair to swap (DOM touched only on change). */
export function updateSwapFab(ready: boolean): void {
  if (ready === readyShown) return;
  readyShown = ready;
  document.getElementById('swapFab')?.classList.toggle('ready', ready);
}

export interface SwapInputHooks {
  swap: () => boolean;
  aim: (dir: -1 | 1) => void;
  drop: () => void;
  active: () => boolean;
}

export function initSwapButton(h: SwapInputHooks): void {
  const b = document.getElementById('swapFab');
  applySwapPrefs();
  b?.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!h.active()) return;
    if (h.swap()) {
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
    }
  });
  b?.addEventListener('pointerup', e => e.stopPropagation());
  b?.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if (!h.active()) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'Numpad4' || k === 'KeyA') { h.aim(-1); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'Numpad6' || k === 'KeyD') { h.aim(1); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'Numpad8' || k === 'KeyW') { if (!e.repeat) h.swap(); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'Numpad2' || k === 'KeyS' || k === 'Space' || k === 'Enter' || k === 'NumpadEnter') {
      if (!e.repeat) h.drop();
      e.preventDefault();
    }
  });
}
