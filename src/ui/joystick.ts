/** Wilds joystick: drag from the base; the vector's length (0..1) is the walking speed. */
export const joy = { x: 0, y: 0 };
const DEAD = 0.18;
const FULL = 0.65;
let pointer: number | null = null;
let base: HTMLElement | null = null;

export function resetJoystick(): void {
  pointer = null;
  joy.x = joy.y = 0;
  const knob = base?.firstElementChild as HTMLElement | null;
  if (knob) knob.style.transform = '';
}

function aim(e: PointerEvent): void {
  const r = base!.getBoundingClientRect();
  const reach = r.width / 2 || 1;
  const dx = (e.clientX - r.left - reach) / reach;
  const dy = (e.clientY - r.top - reach) / reach;
  const len = Math.hypot(dx, dy) || 1;
  const push = Math.min(1, len);
  const speed = push < DEAD ? 0 : Math.min(1, push / FULL);
  joy.x = (dx / len) * speed;
  joy.y = (dy / len) * speed;
  const knob = base!.firstElementChild as HTMLElement;
  // the knob travels in whole 2px steps; offsetWidth ignores the desktop zoom, like CSS px
  const travel = base!.offsetWidth * 0.28;
  const step = (v: number) => Math.round((v * push * travel) / 2) * 2;
  knob.style.transform = `translate(${step(dx / len)}px, ${step(dy / len)}px)`;
}

export function initJoystick(): void {
  base = document.getElementById('exJoy');
  if (!base) return;
  base.addEventListener('pointerdown', e => {
    if (pointer !== null) return;
    e.preventDefault();
    pointer = e.pointerId;
    base!.setPointerCapture(e.pointerId);
    aim(e);
  });
  base.addEventListener('pointermove', e => { if (e.pointerId === pointer) aim(e); });
  const release = (e: PointerEvent) => { if (e.pointerId === pointer) resetJoystick(); };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', resetJoystick);
  base.addEventListener('contextmenu', e => e.preventDefault());
}
