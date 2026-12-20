import { applyControl } from './touchControls';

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
  applyControl('swap');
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
