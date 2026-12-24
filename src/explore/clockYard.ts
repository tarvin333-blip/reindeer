/**
 * Clockwork Yard (PATCH 253). Conveyor belts carry everything that stands on them; every time the yard clock strikes
 * they all turn round. Some chests sit on the hub of a turning arm: watch the gap, step in behind the arm, open it.
 */
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const T = 16;

/** Tiles; `x`/`y` = the first tile, `len` along the run, always two tiles wide. */
export interface Belt { x: number; y: number; len: number; across: boolean; way: 1 | -1 }
export interface Arm extends Point { chest: number; turn: 1 | -1; phase: number; /** clock at which it stopped for good (chest open) */ rest?: number }
export interface Yard { belts: Belt[]; on: Uint8Array; arms: Arm[]; /** seconds on the yard clock */ clock: number; /** px the slats have travelled */ roll: number; dizzy: number; struck: boolean }

export const STRIKE_EVERY = 11, WARN = 2, BELT_SPEED = 48;
export const ARM_RX = 38, ARM_RY = 28, ARM_SPEED = 1.55, ARM_HURT = 0.05;

const lcg = (seed: number): (() => number) => {
  let s = (seed ^ 0x93c1) >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};
export function makeYard(kind: Uint8Array, dist: Int16Array, cols: number, seed: number, busy: Point[], chests: (Point & { id: number })[], trail: Uint8Array): Yard {
  const rnd = lcg(seed), rows = kind.length / cols, on = new Uint8Array(kind.length), belts: Belt[] = [], arms: Arm[] = [];
  // ── chests on a hub: far from each other and from everything else
  const list = chests.map(c => ({ c, order: rnd() })).sort((a, b) => a.order - b.order).map(o => o.c);
  for (const c of list) {
    const tx = c.x >> 4, ty = c.y >> 4;
    if (arms.length >= 5 || ty < 30 || ty > rows - 6 || tx < 5 || tx > cols - 6) continue;
    if (arms.some(a => Math.hypot(a.x - c.x, a.y - c.y) < 150) || busy.some(p => (p.x !== c.x || p.y !== c.y) && Math.hypot(p.x - c.x, (p.y - c.y) * 1.2) < 72)) continue;
    let solid = 0, bad = false;
    for (let v = -2; v <= 2; v++) for (let u = -3; u <= 3; u++) {
      const i = (ty + v) * cols + tx + u;
      if (kind[i] === 1) solid++; else if (kind[i]) bad = true;
      if (trail[i]) bad = true;
    }
    if (bad || solid > 12) continue;
    for (let v = -2; v <= 2; v++) for (let u = -3; u <= 3; u++) kind[(ty + v) * cols + tx + u] = 0;
    arms.push({ x: c.x, y: c.y, chest: c.id, turn: rnd() < 0.5 ? 1 : -1, phase: rnd() * Math.PI });
  }
  // ── belts: the longest free lanes first
  const taken = new Uint8Array(kind.length);
  const block = (x: number, y: number, rx: number, ry: number): void => {
    for (let v = -ry; v <= ry; v++) for (let u = -rx; u <= rx; u++) if (x + u >= 0 && x + u < cols && y + v >= 0 && y + v < rows) taken[(y + v) * cols + x + u] = 1;
  };
  for (const p of busy) block(p.x >> 4, p.y >> 4, 2, 2);
  for (const a of arms) block(a.x >> 4, a.y >> 4, 4, 3);
  const ok = (x: number, y: number): boolean => {
    const i = y * cols + x;
    return x > 1 && x < cols - 2 && y > 28 && y < rows - 9 && !kind[i] && dist[i] >= 0 && !trail[i] && !taken[i];
  };
  for (let n = 0; n < 9; n++) {
    let best: (Belt & { score: number }) | undefined;
    for (let y = 29; y < rows - 9; y++) for (let x = 2; x < cols - 3; x++) for (const across of [false, true]) {
      let len = 0;
      while (len < 15 && (across ? ok(x + len, y) && ok(x + len, y + 1) : ok(x, y + len) && ok(x + 1, y + len))) len++;
      if (len < 6) continue;
      const score = len + (across ? -3 : 0) + rnd() * 5;
      if (!best || score > best.score) best = { x, y, len, across, way: rnd() < 0.5 ? 1 : -1, score };
    }
    if (!best) break;
    const { x, y, len, across, way } = best;
    belts.push({ x, y, len, across, way });
    for (let k = 0; k < len; k++) for (let s = 0; s < 2; s++) on[across ? (y + s) * cols + x + k : (y + k) * cols + x + s] = belts.length;
    // leave air round a belt so two never touch
    for (let k = -3; k < len + 3; k++) for (let s = -4; s < 6; s++) { const X = across ? x + k : x + s, Y = across ? y + s : y + k; if (X >= 0 && Y >= 0 && X < cols && Y < rows) taken[Y * cols + X] = 1; }
  }
  return { belts, on, arms, clock: 0, roll: 0, dizzy: 0, struck: false };
}

/** Speed of the belts along their first direction: they brake, stand and pull away the other way round. */
export function beltSpeed(clock: number): number {
  const p = clock % STRIKE_EVERY, way = Math.floor(clock / STRIKE_EVERY) % 2 ? -1 : 1;
  const k = p < 0.5 ? p / 0.5 : p > STRIKE_EVERY - 0.35 ? (STRIKE_EVERY - p) / 0.35 : 1;
  return way * BELT_SPEED * k * k * (3 - 2 * k);
}
export const beltWarns = (clock: number): boolean => clock % STRIKE_EVERY > STRIKE_EVERY - WARN;
export function beltPush(y: Yard, cols: number, x: number, py: number): Point | null {
  const n = y.on[(py >> 4) * cols + (x >> 4)];
  if (!n) return null;
  const b = y.belts[n - 1], v = beltSpeed(y.clock) * b.way;
  return b.across ? { x: v, y: 0 } : { x: 0, y: v };
}
export const armAngle = (a: Arm, clock: number): number => a.phase + a.turn * clock * ARM_SPEED;
/** True while the arm touches somebody standing at x, y. */
export function armHits(a: Arm, clock: number, x: number, y: number): boolean {
  const dx = x - a.x, dy = (y - a.y) * ARM_RX / ARM_RY, r = Math.hypot(dx, dy), th = armAngle(a, clock);
  if (r > ARM_RX + 2 || r < 9) return false;
  return Math.abs(-dx * Math.sin(th) + dy * Math.cos(th)) < 6;
}

// ───────────────────────── drawing ─────────────────────────
const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const STEP = 12;
const slats = new Map<string, HTMLCanvasElement>();
/** A strip of brass slats with an arrow on every second one; one pattern longer than the longest belt. */
function strip(across: boolean, way: number): HTMLCanvasElement {
  const key = String(across) + way;
  let cv = slats.get(key);
  if (cv) return cv;
  const L = 15 * T + STEP * 2;
  cv = across ? canvas(L, 26) : canvas(26, L);
  const c = cv.getContext('2d')!;
  for (let k = 0; k < L; k++) for (let s = 0; s < 26; s++) {
    const p = k % STEP, m = Math.abs(s - 12.5);
    // chevron pointing along the way the belt runs
    const q = way > 0 ? p : STEP - 1 - p, arrow = m < 7.5 && Math.abs(q - (8 - m * 0.75)) < 1.4;
    const col = p === 0 ? '#1a1418' : p === 1 ? '#8d8078' : p === STEP - 1 ? '#3a3034' : arrow ? '#ffc65a' : s < 2 || s > 23 ? '#443a3c' : (s * 7 + Math.floor(k / STEP) * 13) % 23 === 0 ? '#75686a' : '#5b4f52';
    c.fillStyle = col;
    if (across) c.fillRect(k, s, 1, 1); else c.fillRect(s, k, 1, 1);
  }
  slats.set(key, cv);
  return cv;
}
const box = (c: C, col: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = col; c.fillRect(x, y, w, h); };
/** Side rails, end rollers and the groove under every arm: baked into the ground. */
export function bakeYard(c: C, y: Yard): void {
  for (const b of y.belts) {
    const x = b.x * T, Y = b.y * T, w = b.across ? b.len * T : 32, h = b.across ? 32 : b.len * T;
    box(c, '#0f1a22', x + 2, Y + 3, w, h);
    box(c, '#2a1a18', x, Y, w, h);
    if (b.across) for (const s of [0, 29]) { box(c, '#f2c36b', x, Y + s, w, 1); box(c, '#b87736', x, Y + s + 1, w, 2); for (let k = 5; k < w; k += 16) box(c, '#5c3428', x + k, Y + s + 1, 2, 1); }
    else for (const s of [0, 29]) { box(c, '#f2c36b', x + s, Y, 1, h); box(c, '#b87736', x + s + 1, Y, 2, h); for (let k = 5; k < h; k += 16) box(c, '#5c3428', x + s + 1, Y + k, 1, 2); }
  }
  for (const a of y.arms) for (let j = -34; j <= 34; j++) for (let i = -44; i <= 44; i++) {
    const r = Math.hypot(i, j * ARM_RX / ARM_RY);
    if (r > 41.5) continue;
    const tooth = Math.floor((Math.atan2(j, i) + Math.PI) * 18 / Math.PI) % 2;
    c.fillStyle = r > 40 ? '#0f2630' : r > 36 ? (tooth ? '#d89a4e' : '#7a4a2e') : r > 34.5 ? '#0f2630' : r > 33 ? '#f2c36b' : r < 13 ? '#2a1a18' : (i + j * 2 + 400) % 9 === 0 ? '#33505a' : '#2a434d';
    c.fillRect(a.x + i, a.y + j, 1, 1);
  }
}
/** The moving slats, one picture per belt, with lamps that blink before the clock strikes. */
export function drawBelts(c: C, y: Yard, cx: number, cy: number, w: number, h: number, t: number): void {
  const speed = beltSpeed(y.clock), warn = beltWarns(y.clock) && Math.floor(t * 6) % 2 === 0, dir = Math.floor(y.clock / STRIKE_EVERY) % 2 ? -1 : 1;
  for (const b of y.belts) {
    const x = b.x * T - cx, Y = b.y * T - cy, L = b.len * T, W = b.across ? L : 32, H = b.across ? 32 : L;
    if (x > w || Y > h || x + W < 0 || Y + H < 0) continue;
    const img = strip(b.across, b.way * dir), off = ((Math.floor(-y.roll * b.way) % STEP) + STEP) % STEP;
    if (b.across) c.drawImage(img, off, 0, L, 26, x, Y + 3, L, 26); else c.drawImage(img, 0, off, 26, L, x + 3, Y, 26, L);
    // rollers at both ends
    for (const e of [0, 1]) {
      const X = b.across ? x + (e ? L - 4 : 0) : x + 2, V = b.across ? Y + 2 : Y + (e ? L - 4 : 0), rw = b.across ? 4 : 28, rh = b.across ? 28 : 4;
      box(c, '#8a5a34', X, V, rw, rh);
      if (b.across) box(c, '#f2c36b', X + 1, V, 1, rh); else box(c, '#f2c36b', X, V + 1, rw, 1);
      const q = Math.floor(Math.abs(y.roll) / 3) % 4;
      for (let k = q; k < 28; k += 4) if (b.across) box(c, '#4a2c20', X, V + k, 4, 1); else box(c, '#4a2c20', X + k, V, 1, 4);
    }
    const lamp = warn ? '#ff5a3c' : Math.abs(speed) < 6 ? '#ffd24a' : '#7dffcf';
    for (const [u, v] of [[-1, -1], [W - 4, -1], [-1, H - 4], [W - 4, H - 4]]) { box(c, '#2a1a18', x + u, Y + v, 5, 5); box(c, lamp, x + u + 1, Y + v + 1, 3, 3); box(c, '#ffffff', x + u + 1, Y + v + 1, 1, 1); }
  }
}
const TURNS = 40;
let arm: HTMLCanvasElement | undefined;
const AW = 88, AH = 70;
/** The arm in 40 steps of half a turn, seen at the angle of the map, with a dark side face under it. */
function armSheet(): HTMLCanvasElement {
  if (arm) return arm;
  arm = canvas(AW * 8, AH * 5);
  const c = arm.getContext('2d')!;
  const at = (f: number, i: number, j: number): string | null => {
    const a = f / TURNS * Math.PI, Y = j * ARM_RX / ARM_RY, u = i * Math.cos(a) + Y * Math.sin(a), v = -i * Math.sin(a) + Y * Math.cos(a), r = Math.abs(u);
    const ball = Math.hypot(r - ARM_RX + 3, v);
    if (ball < 6.4) return ball > 5.2 ? '#6e3a1e' : v + u * 0.1 < -1.5 ? '#fff0b8' : ball < 3 ? '#ffd976' : '#e2a044';
    if (r < 9) return null; // the chest stands here
    if (r < ARM_RX - 3 && Math.abs(v) < 3.6) return Math.abs(v) > 2.6 ? '#6e3a1e' : Math.floor((r + (v > 0 ? 0 : 1)) / 6) % 2 ? '#3a2630' : v < -0.8 ? '#ffe08a' : '#e2a044';
    return null;
  };
  for (let f = 0; f < TURNS; f++) for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) {
    const i = x - AW / 2, j = y - AH / 2, X = f % 8 * AW + x, V = Math.floor(f / 8) * AH + y, top = at(f, i, j);
    if (top) { c.fillStyle = top; c.fillRect(X, V, 1, 1); continue; }
    for (let k = 1; k <= 4; k++) if (at(f, i, j - k)) { c.fillStyle = k < 4 ? '#4a2618' : '#24131a'; c.fillRect(X, V, 1, 1); break; }
  }
  return arm;
}
export function drawArm(c: C, a: Arm, clock: number, x: number, y: number): void {
  const n = Math.round(armAngle(a, clock) / Math.PI * TURNS), f = ((n % TURNS) + TURNS) % TURNS, img = armSheet();
  c.globalAlpha = 0.35; // its shadow on the plate below
  c.drawImage(img, f % 8 * AW, Math.floor(f / 8) * AH, AW, AH, x - AW / 2 + 2, y - AH / 2 + 5, AW, AH);
  c.globalAlpha = 1;
  c.drawImage(img, f % 8 * AW, Math.floor(f / 8) * AH, AW, AH, x - AW / 2, y - AH / 2 - 3, AW, AH);
}
/** Draws the strips and the arm behind the loading screen. */
export function warmYard(): void { armSheet(); for (const a of [true, false]) for (const w of [1, -1]) strip(a, w); }
