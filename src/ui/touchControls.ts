import { drawPixelIcon } from '../graphics/pixelPrimitives';

// Settings are per device. Positions span the space left after subtracting the
// button diameter, so a corner stays a corner when the board changes size.
type Action = 'attack' | 'swap' | 'joy';
type Layout = { size: number; op: number; x: number; y: number; on: boolean };
const keys = { attack: 'xmas_attack_btn_v1', swap: 'xmas_swap_btn_v1', joy: 'xmas_joy_btn_v1' };
const ids = { attack: 'exAttack', swap: 'swapFab', joy: 'exJoy' };
const sizes = (action: Action): [number, number] => action === 'joy' ? [80, 160] : [48, 96];
const defaults = (action: Action): Layout => action === 'attack'
  ? { size: 72, op: 90, x: 1, y: 1, on: true }
  : action === 'joy' ? { size: 112, op: 70, x: 0, y: 1, on: true }
  : { size: 60, op: 70, x: 0, y: 1, on: true };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function read(action: Action): Layout {
  const p = defaults(action);
  try {
    const saved = JSON.parse(localStorage.getItem(keys[action]) || '{}');
    const size = ({ S: 48, M: 60, L: 76 } as Record<string, number>)[saved.size] ?? saved.size;
    if (Number.isFinite(size)) p.size = clamp(size, ...sizes(action));
    if (Number.isFinite(saved.op)) p.op = clamp(saved.op, 20, 100);
    if (Number.isFinite(saved.x)) p.x = clamp(saved.x, 0, 1);
    if (Number.isFinite(saved.y)) p.y = clamp(saved.y, 0, 1);
    if (action !== 'attack') p.on = saved.on !== false;
  } catch { /* Storage unavailable or malformed. */ }
  return p;
}

function place(el: HTMLElement, p: Layout) {
  const offset = (t: number) => `calc(${t * 100}% + ${4 - (p.size + 8) * t}px)`;
  el.style.left = offset(p.x);
  el.style.top = offset(p.y);
  el.style.setProperty('--swap-size', p.size + 'px');
  el.style.setProperty('--swap-op', String(p.op / 100));
}

/** How the hero walks in the Wilds: tap the ground, the joystick, or both. The joystick's own ON/OFF is the same setting. */
export type WalkMode = 'tap' | 'stick' | 'both';
const walkKey = 'xmas_walk_v1';
export function walkMode(): WalkMode {
  if (!read('joy').on) return 'tap';
  try { return localStorage.getItem(walkKey) === 'stick' ? 'stick' : 'both'; } catch { return 'both'; }
}
export function setWalkMode(m: WalkMode): void {
  const p = { ...read('joy'), on: m !== 'tap' };
  try { localStorage.setItem(keys.joy, JSON.stringify(p)); localStorage.setItem(walkKey, m === 'stick' ? 'stick' : 'both'); } catch { /* session only */ }
  applyControl('joy', p);
}

export function applyControl(action: Action, p = read(action)) {
  const button = document.getElementById(ids[action]);
  if (!button) return;
  place(button, p);
  button.style.display = p.on ? '' : 'none';
}

export function editControl(body: HTMLElement, action: Action) {
  const p = read(action);
  const attack = action === 'attack';
  const button = document.getElementById(ids[action])!;
  body.innerHTML = `
    <div class="control-tabs">
      <button class="px-btn ${attack ? 'btn-berry' : ''}" data-action="attack">ATTACK</button>
      <button class="px-btn ${action === 'joy' ? 'btn-sage' : ''}" data-action="joy">JOYSTICK</button>
      <button class="px-btn ${action === 'swap' ? 'btn-gold' : ''}" data-action="swap">SWAP</button>
    </div>
    <div class="control-caption">${action === 'swap' ? 'Puzzle board' : 'Wilds'} · Drag the button or tap a spot</div>
    <div class="control-pad"></div>
    <label class="control-slider">Size<input type="range" min="${sizes(action)[0]}" max="${sizes(action)[1]}" step="2" value="${p.size}"><output></output></label>
    <label class="control-slider">Opacity<input type="range" min="20" max="100" step="5" value="${p.op}"><output></output></label>
    <div class="control-tabs">
      ${attack ? '' : '<button class="px-btn" data-toggle></button>'}
      <button class="px-btn" data-reset>RESET</button>
      <button class="px-btn btn-sage" onclick="setSettingsTab('settings')">DONE</button>
    </div>`;
  body.scrollTop = 0;
  const pad = body.querySelector<HTMLElement>('.control-pad')!;
  const preview = document.createElement('div');
  preview.className = 'swap-fab ready ' + (attack ? 'attack-fab' : action === 'joy' ? 'joy-fab' : '');
  preview.innerHTML = button.innerHTML;
  if (attack) drawPixelIcon(preview.querySelector('canvas'), 'sword');
  pad.append(preview);
  const [size, opacity] = body.querySelectorAll('input');
  const [px, percent] = body.querySelectorAll('output');
  const toggle = body.querySelector<HTMLButtonElement>('[data-toggle]');
  function refresh(save = true) {
    place(preview, p);
    px.value = p.size + 'px';
    percent.value = p.op + '%';
    for (const el of [size, opacity]) el.style.setProperty('--v', (el.valueAsNumber - +el.min) / (+el.max - +el.min) * 100 + '%');
    if (toggle) toggle.textContent = (action === 'joy' ? 'JOYSTICK ' : 'SWAP ') + (p.on ? 'ON' : 'OFF');
    if (!save) return;
    try { localStorage.setItem(keys[action], JSON.stringify(p)); } catch { /* session only */ }
    applyControl(action, p);
  }
  refresh(false);
  size.oninput = () => { p.size = size.valueAsNumber; refresh(); };
  opacity.oninput = () => { p.op = opacity.valueAsNumber; refresh(); };
  if (toggle) toggle.onclick = () => { p.on = !p.on; refresh(); };
  body.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = () => {
    Object.assign(p, defaults(action));
    size.value = String(p.size);
    opacity.value = String(p.op);
    refresh();
  };
  body.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b => {
    b.onclick = () => editControl(body, b.dataset.action as Action);
  });
  function move(e: PointerEvent) {
    if (!pad.hasPointerCapture(e.pointerId)) return;
    const r = pad.getBoundingClientRect();
    const relative = (v: number, extent: number) =>
      clamp((v - p.size / 2 - 4) / Math.max(1, extent - p.size - 8), 0, 1);
    p.x = relative((e.clientX - r.left) * pad.clientWidth / r.width, pad.clientWidth);
    p.y = relative((e.clientY - r.top) * pad.clientHeight / r.height, pad.clientHeight);
    place(preview, p);
  }
  pad.onpointerdown = e => {
    if (!e.isPrimary) return;
    pad.setPointerCapture(e.pointerId);
    move(e);
  };
  pad.onpointermove = move;
  pad.onlostpointercapture = () => refresh();
}
