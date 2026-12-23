/**
 * Flowing ULT effects on the board (PATCH 194, user: "as grand and fluid as the Cleric's milk, but not milk").
 * Every class owns one flowing MATERIAL that spills from the battle stage down onto the blocks:
 *   Ice Mage  snow crystals, big and small, drifting down  Striker  golden silk ribbons behind the spirit stag
 *   Vanguard  no liquid: a shock wave, thrown junk, cracks, plates of gold   Archer   green wind, then vines that grow and bloom
 *   Reaper    a violet tide, then souls that swim home to the hero
 * One low-resolution canvas (1 cell = 2 CSS px) covers stage + board, so everything is real pixels and nothing
 * is clipped where the stage ends. It exists only while an effect runs. Purely visual: ultBoard.ts owns the rules.
 */
import { sharedImage } from '../graphics/assetLoader';
import { bodyRect } from '../graphics/bodyAnchor';
import { battle, COLS, phys, ROWS } from './physics';

type C = CanvasRenderingContext2D;
type Scene = { t0: number; dur: number; draw: (g: C, t: number) => void };
type Drop = { x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; s: number; c: string; leaf?: number; land: boolean };

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (v: number): number => v * v * (3 - 2 * v);
const easeOut = (v: number): number => 1 - Math.pow(1 - v, 3);
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

let cv: HTMLCanvasElement | null = null;
let g: C | null = null;
let raf = 0, last = 0;
const scenes: Scene[] = [];
let drops: Drop[] = [];

/** Board geometry in flow pixels (measured when an effect starts). */
const G = { ox: 0, oy: 0, cs: 23, w: 195, h: 420, stageTop: 0, ground: 0, heroX: 40, foeX: 150, foeTop: 40, midY: 60 };

function open(): boolean {
  const board = document.getElementById('gameCanvas'), app = document.getElementById('app'), stage = document.getElementById('stageVfxCanvas');
  if (!board || !app) return false;
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'ultFlow';
    cv.style.cssText = 'position:fixed;pointer-events:none;image-rendering:pixelated;z-index:55;';
    document.body.appendChild(cv);
    g = cv.getContext('2d');
  }
  const a = app.getBoundingClientRect(), b = board.getBoundingClientRect(), s = stage?.getBoundingClientRect();
  const P = 2 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1), k = b.width / phys.cw / P;
  G.w = Math.ceil(a.width / P); G.h = Math.ceil(a.height / P);
  if (cv.width !== G.w || cv.height !== G.h) { cv.width = G.w; cv.height = G.h; }
  cv.style.left = `${a.left}px`; cv.style.top = `${a.top}px`; cv.style.width = `${G.w * P}px`; cv.style.height = `${G.h * P}px`;
  G.cs = phys.cellSize * k;
  G.ox = (b.left - a.left) / P + phys.gridX * k;
  G.oy = (b.top - a.top) / P + phys.gridY * k;
  G.stageTop = s ? (s.top - a.top) / P : 0;
  G.ground = s ? (s.bottom - a.top) / P - 6 : G.oy;
  const mid = (id: string, alt: number): [number, number] => {
    const r = document.getElementById(id)?.getBoundingClientRect();
    return r && r.width ? [(r.left + r.width / 2 - a.left) / P, (r.top + r.height / 2 - a.top) / P] : [alt, G.ground - 30];
  };
  [G.heroX, G.midY] = mid('bPlayerCanvas', G.w * 0.2);
  G.foeX = mid('bBossCanvas', G.w * 0.78)[0];
  const foe = document.getElementById('bBossCanvas');
  G.foeTop = foe ? (bodyRect(foe).top - a.top) / P : G.midY - 24;
  return !!g;
}

function run(dur: number, draw: Scene['draw'], delay = 0): void {
  if (!open()) return;
  scenes.push({ t0: performance.now() + delay, dur, draw });
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}

function tick(now: number): void {
  raf = 0;
  if (!g || !cv) return;
  g.clearRect(0, 0, cv.width, cv.height);
  if (!battle.active) { resetFlow(); return; }
  for (let i = scenes.length - 1; i >= 0; i--) if (now - scenes[i].t0 >= scenes[i].dur) scenes.splice(i, 1);
  for (const s of scenes) if (now >= s.t0) { g.save(); s.draw(g, now - s.t0); g.restore(); }
  stepDrops(g, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (scenes.length || drops.length) raf = requestAnimationFrame(tick);
}

export function resetFlow(): void {
  scenes.length = 0;
  drops = [];
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  cv?.remove();
  cv = g = null;
}

const px = (c: C, x: number, y: number, w: number, h: number, col: string): void => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
};
const X = (c: number): number => G.ox + c * G.cs;
const Y = (r: number): number => G.oy + r * G.cs;
/** Top row of the stack in a column (ROWS = empty). */
const topOf = (c: number): number => { for (let r = 0; r < ROWS; r++) if (phys.grid[r][c]) return r; return ROWS; };

// ───────── droplets, sparks and leaves with real gravity: they die on the block they land on ─────────
const LEAF = [['.##..', '####.', '.###+'], ['..#..', '.###.', '..+..'], ['.....', '#####', '..+..']];
function leafAt(c: C, x: number, y: number, f: number, col: string, flip = false): void {
  LEAF[f % 3].forEach((row, j) => { for (let i = 0; i < 5; i++) { const ch = row[flip ? 4 - i : i]; if (ch !== '.') px(c, x - 2 + i, y - 1 + j, 1, 1, ch === '+' ? '#c9f27a' : col); } });
}
function stepDrops(c: C, dt: number): void {
  drops = drops.filter(d => {
    if (d.age < 0) { d.age += dt; return true; }
    d.age += dt;
    d.vy += d.g * dt;
    if (d.leaf !== undefined) { d.vx *= 1 - 1.6 * dt; d.vy = Math.min(d.vy, 34); d.x += Math.sin(d.age * 6 + d.leaf) * 14 * dt; }
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.age > d.life || d.y > G.h) return false;
    if (d.land && d.vy > 0 && d.age > 0.12) {
      const cc = Math.floor((d.x - G.ox) / G.cs), rr = Math.floor((d.y - G.oy) / G.cs);
      if (rr >= ROWS || (cc >= 0 && cc < COLS && rr >= 0 && phys.grid[rr]?.[cc])) return false;
    }
    if (d.age > d.life * 0.75 && Math.floor(d.age * 30) % 2) return true; // blinks out
    if (d.leaf !== undefined) leafAt(c, d.x, d.y, Math.floor(d.age * 7 + d.leaf), d.c, d.vx < 0);
    else {
      px(c, d.x, d.y, d.s, d.s, d.c);
      if (Math.abs(d.vy) > 60) { c.globalAlpha = 0.45; px(c, d.x - d.vx * 0.02, d.y - d.vy * 0.02, d.s, d.s, d.c); c.globalAlpha = 1; }
    }
    return true;
  });
}
function spray(x: number, y: number, n: number, cols: string[], o: { vx?: number; vy?: number; g?: number; life?: number; land?: boolean; big?: number; leaf?: boolean } = {}): void {
  if (drops.length > 420) return;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, r = Math.random();
    drops.push({ x, y, vx: side * (0.15 + r) * (o.vx ?? 60), vy: -(0.35 + Math.random() * 0.65) * (o.vy ?? 80), g: o.g ?? 240, life: (o.life ?? 0.9) * (0.7 + Math.random() * 0.5), age: 0,
      s: Math.random() < (o.big ?? 0.35) ? 2 : 1, c: cols[i % cols.length], leaf: o.leaf ? Math.floor(Math.random() * 9) : undefined, land: o.land ?? true });
  }
}
/** Crown splash: pixel tongues that leap off a surface and fall back. t in seconds. */
function crown(c: C, x: number, y: number, t: number, cols: [string, string], size = 1): void {
  const k = t / 0.36;
  if (k <= 0 || k >= 1) return;
  for (let j = -4; j <= 4; j++) {
    const h = (6 - Math.abs(j)) * 2 * size * Math.sin(Math.PI * k) * (j % 2 ? 0.65 : 1), dx = j * 2.4 * size * (1 + k * 0.6);
    px(c, x + dx - 1, y - h, 2, h + 1, Math.abs(j) > 2 ? cols[1] : cols[0]);
    if (h > 5) px(c, x + dx - 1, y - h - 2, 1, 1, cols[0]);
  }
}

// ───────────────────────── Ice Mage: snow that hung still in stopped time ─────────────────────────
/** One six-armed ice crystal of radius R (user's reference photo: pronged arms, a star of windows in the middle), turned by `turn` tenths of 60 degrees. */
const flakeCache = new Map<string, HTMLCanvasElement>();
export function flake(R: number, turn: number): HTMLCanvasElement {
  const key = `${R}:${turn}`, hit = flakeCache.get(key);
  if (hit) return hit;
  const im = document.createElement('canvas'), n = R * 2 + 3, w = R < 7 ? 0.5 : R < 11 ? 0.8 : 1, S3 = Math.sqrt(3) / 2;
  im.width = im.height = n;
  const c = im.getContext('2d')!;
  const seg = (u: number, v: number, ax: number, ay: number, bx: number, by: number): number => {
    const k = clamp(((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    return Math.hypot(u - ax - (bx - ax) * k, v - ay - (by - ay) * k);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = i - R - 1, dy = j - R - 1, r = Math.hypot(dx, dy);
    if (r > R + 0.5) continue;
    const th = Math.atan2(dy, dx) + Math.PI / 2 - turn * Math.PI / 30, six = Math.PI / 3, f = th - Math.round(th / six) * six;
    const u = r * Math.cos(f), sv = r * Math.sin(f), v = Math.abs(sv);
    let d = u <= R ? v : 9;
    const prong = (at: number, len: number): void => { d = Math.min(d, seg(u, v, R * at, 0, R * at + R * len * 0.68, R * len * 0.73)); };
    if (R >= 5) prong(R < 7 ? 0.5 : 0.56, 0.34);
    if (R >= 9) { prong(0.79, 0.2); d = Math.min(d, seg(u, v, R * 0.42, 0, R * 0.22 * S3, R * 0.11)); }
    if (d > w) continue;
    // clear ice: a white ridge, one lit side, one deep side, bluer towards the bottom
    const low = dy > R * 0.25;
    c.fillStyle = r < R * 0.13 || d < w * 0.42 ? (low ? '#c4ecfd' : '#ffffff') : sv < 0 ? (low ? '#6fbdf0' : '#a9e0fa') : (low ? '#2f78c8' : '#3f94dc');
    c.fillRect(i, j, 1, 1);
  }
  flakeCache.set(key, im);
  return im;
}
/** `tumble` = how far the crystal has flipped over (radians): it shows its face, then its thin edge, like a falling leaf. */
function putFlake(c: C, x: number, y: number, R: number, turn: number, a = 1, tumble = 0): void {
  if (a <= 0) return;
  const n = R * 2 + 3, w = Math.max(2, Math.round(n * Math.abs(Math.cos(tumble))));
  c.globalAlpha = Math.min(1, a);
  c.imageSmoothingEnabled = false;
  c.drawImage(flake(R, ((Math.round(turn) % 10) + 10) % 10), Math.round(x - w / 2), Math.round(y) - R - 1, w, n);
  c.globalAlpha = 1;
}
/** Snow appears hanging still over the stage, then a slanting wind carries it down over
 *  the board, big and small, slowly, swinging, spinning and tumbling. The largest
 *  crystal of each column comes to rest on its top block and sinks in: `frostAt(col)`. Returns ms until the last one has. */
export function snowDrift(frostAt: (col: number) => void): number {
  if (!open()) return 0;
  const cols = Array.from({ length: COLS }, (_, c) => c).filter(c => topOf(c) < ROWS);
  const HANG = 420, SINK = 420, order = cols.map(c => hash(c * 3.7 + performance.now() % 97)), rank = order.map(o => order.filter(q => q < o).length);
  const LAND = cols.map((_, i) => 1650 + rank[i] * 130), total = 1650 + Math.max(0, cols.length - 1) * 130 + SINK;
  const air = Array.from({ length: 54 }, (_, i) => {
    const R = i < 30 ? 3 : i < 44 ? 5 : i < 51 ? 9 : 13;
    return { R, x: ((i * 0.618) % 1) * G.w * 1.7, y: G.stageTop + 8 + hash(i + 3) * (G.oy + G.cs * 2 - G.stageTop), v: 46 + R * 4.5 + hash(i) * 16, ph: hash(i + 9) * 6.3, spin: (hash(i + 5) < 0.5 ? -1 : 1) * (5 + hash(i + 6) * 9), flip: i % 5 < 3 ? 1.1 + hash(i + 7) * 1.7 : 0, gone: false };
  });
  const landed = new Set<number>(), sunk = new Set<number>();
  /** Distance fallen after the hang: eases in to the terminal speed over 0.7 s. */
  const fall = (t: number, v: number): number => { const q = Math.max(0, t - HANG) / 1000; return v * (q < 0.7 ? q * q / 1.4 : q - 0.35); };
  run(total + 1500, (c, t) => {
    const cold = Math.min(smooth(clamp(t / 500)), 1 - smooth(clamp((t - total - 100) / 700)));
    c.fillStyle = `rgba(16,38,86,${(0.46 * cold).toFixed(3)})`; // the air darkens so the snow glows
    c.fillRect(0, Math.round(G.oy - G.cs * 1.4), G.w, Math.ceil(G.h));
    const out = 1 - clamp((t - total - 500) / 900);
    for (const f of air) {
      if (f.gone) continue;
      const q = Math.max(0, t - HANG) / 1000, d = fall(t, f.v), sw = q * 2.1 + f.ph;
      // the wind leans on it in gusts; at each end of a swing it hangs for a moment, then slides on
      const x = f.x - d * (0.5 + f.R * 0.012) - (Math.sin(q * 0.9) * 9) + (Math.sin(sw) - Math.sin(f.ph)) * (7 + f.R * 0.9), y = f.y + d - (Math.cos(sw * 2) - Math.cos(f.ph * 2)) * (2 + f.R * 0.25);
      const cc = Math.floor((x - G.ox) / G.cs), rr = Math.floor((y + f.R * 0.5 - G.oy) / G.cs);
      if (y > G.oy + ROWS * G.cs || (cc >= 0 && cc < COLS && rr >= 0 && phys.grid[rr]?.[cc])) { // melts on what it touches
        f.gone = true;
        spray(x, y, f.R > 4 ? 4 : 2, ['#ffffff', '#a9e0fa'], { vx: 16, vy: 14, g: 40, life: 0.5, land: false, big: 0.1 });
        continue;
      }
      putFlake(c, x, y, f.R, f.ph + q * f.spin, clamp((t - hash(f.ph) * 200) / 160) * out, f.flip ? f.ph + Math.min(q, 1) * q * f.flip : 0);
    }
    cols.forEach((col, i) => {
      const tp = topOf(col), mid = X(col) + G.cs / 2;
      if (sunk.has(col) || tp >= ROWS) return;
      const hitY = Y(tp) - 2, y0 = G.ground - 4 - rank[i] * 11, x0 = Math.min(G.w + 4, mid + 34 + hash(col + 2) * 62), k = clamp((t - HANG) / (LAND[i] - HANG)), e = Math.pow(k, 1.45), R = 15;
      const s = clamp((t - LAND[i]) / SINK);
      if (k >= 1 && !landed.has(col)) { landed.add(col); spray(mid, hitY, 9, ['#ffffff', '#a9e0fa', '#5fb4ee'], { vx: 34, vy: 26, g: 70, life: 0.7, land: false, big: 0.2 }); }
      if (s >= 0.5 && !order[i + 100]) { order[i + 100] = 1; frostAt(col); }
      if (s >= 1) { sunk.add(col); return; }
      // slants down on the wind in wide swings, spinning and tumbling, comes to rest flat and upright, then presses in
      const swing = Math.sin(k * 11 + col) * 15 * Math.sin(Math.PI * k), rest = smooth(clamp(s / 0.5));
      putFlake(c, mid + (x0 - mid) * (1 - e) + swing, y0 + (hitY - y0) * e - Math.abs(swing) * 0.35 + rest * G.cs * 0.55, R, 30 * (1 - e) * (col % 2 ? 1 : -1), clamp(t / 200) * (1 - clamp((s - 0.5) / 0.5)), (1 - smooth(k)) * Math.PI * (1 + (col % 2)));
    });
  });
  return total;
}

// ───────────────────────── Striker: the blade is faster than the eye ─────────────────────────
/** from / to are row, column and lie off the board, so every stroke enters and leaves it. */
export interface Cut { from: [number, number]; to: [number, number]; delay: number }
/** One razor stroke per line: it crosses in CUT_MS, sharp at both ends, white heart, gold body, crimson back edge.
 *  A hairline of light stays in the wound until `release`, then goes out along the stroke. cut(i) = the blade is through. */
export const CUT_MS = 90;
export function bladeCuts(lines: Cut[], release: number, cut: (line: number) => void): void {
  const done = new Set<number>();
  run(release + 260, (c, t) => {
    const lastCut = lines[lines.length - 1].delay + CUT_MS;
    const dark = Math.min(clamp(t / 60), 1 - clamp((t - release) / 160));
    c.fillStyle = `rgba(18,8,24,${(0.5 * dark).toFixed(3)})`; // the world holds its breath around the blade
    c.fillRect(0, Math.round(G.oy - G.cs), G.w, Math.ceil(G.h));
    lines.forEach((ln, n) => {
      const q = t - ln.delay;
      if (q < 0) return;
      if (q >= CUT_MS && !done.has(n)) { done.add(n); cut(n); }
      const ax = X(ln.from[1]) + G.cs / 2, ay = Y(ln.from[0]) + G.cs / 2, bx = X(ln.to[1]) + G.cs / 2, by = Y(ln.to[0]) + G.cs / 2;
      const len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len;
      const head = easeOut(clamp(q / CUT_MS)), fade = clamp((q - CUT_MS - 40) / 170), gone = clamp((t - release) / 200);
      for (let d = 0; d <= len; d += 0.5) {
        const s = d / len;
        if (s > head || s < gone) continue;
        const x = ax + (bx - ax) * s, y = ay + (by - ay) * s, tip = Math.sin(Math.PI * clamp(s / Math.max(0.02, head)));
        const w = 9 * Math.pow(tip, 0.8) * (1 - fade) * (1 - fade); // needle, belly, needle
        // the crescent: its back bows out, its cutting edge stays dead straight on the line
        for (let o = 0; o < w; o += 0.5) { const k = o / w; px(c, x + nx * o, y + ny * o, 1, 1, k < 0.42 ? '#ffffff' : k < 0.68 ? '#ffe27a' : k < 0.84 ? '#ffb52e' : '#d8244c'); }
        if (fade > 0.2) px(c, x, y, 1, 1, t > lastCut + 120 && Math.abs(s - ((t - lastCut) / 260)) < 0.05 ? '#ffffff' : '#ffe27a'); // the wound, a glint runs along it
      }
      if (q > CUT_MS && q < CUT_MS + 150) { // chips of light fly on in the direction of the cut
        const k = (q - CUT_MS) / 150;
        for (let i = 0; i < 9; i++) {
          const s = hash(i + n * 9), l = (1 - k) * (5 + hash(i) * 9), go = 10 + 34 * easeOut(k), sd = (hash(i + 4) - 0.5) * 16;
          const x = ax + (bx - ax) * s + ((bx - ax) / len) * go + nx * sd, y = ay + (by - ay) * s + ((by - ay) / len) * go + ny * sd;
          for (let d = 0; d < l; d++) px(c, x + ((bx - ax) / len) * d, y + ((by - ay) / len) * d, 1, 1, d > l * 0.6 ? '#ffffff' : '#ffb52e');
        }
      }
    });
  });
}
/** Haste: gusts of speed race up both sides of the board to the hero once the blocks have burst. */
export function hasteLines(ms = 700): void {
  run(ms, (c, t) => {
    const k = t / ms;
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, ph = (k * 1.7 + hash(i)) % 1, bx = side < 0 ? G.ox - 3 - hash(i + 2) * 9 : X(COLS) + 3 + hash(i + 2) * 9;
      const e = ph * ph, y = Y(ROWS) + (G.midY - Y(ROWS)) * e, x = bx + (G.heroX - bx) * Math.pow(e, 4), l = (8 + 26 * ph) * (1 - k);
      for (let d = 0; d < l; d++) px(c, x, y + d, 1, 1, d < l * 0.3 ? '#ffffff' : d < l * 0.7 ? '#ffe27a' : '#ff7a3c');
    }
  });
}

// ───────────────────────── Vanguard: the blow that shakes the board ─────────────────────────
// PATCH 209 (user: the effect must SHOW what the move does): the shock knocks the enemy's junk off the board INTO the
// enemy, the bottom rows crack and are crushed, and the plates of gold they leave fly home and build his shield.
const STONE = ['#fff0c0', '#d8a24a', '#8a5a34', '#4a2f2a'];
/** The impact runs over the stage floor, down both sides of the board, meets at the bottom and slams upwards.
 *  rowHit(r) fires as the front passes a row. Returns ms until it has left the top. */
export function hammerWave(fromX: number | undefined, rowHit: (r: number) => void, slam: () => void): number {
  if (!open()) return 0;
  const box = cv!.getBoundingClientRect(), sx = fromX ? (fromX - box.left) / box.width * G.w : G.foeX - 24;
  const DOWN = 260, UP = 520, x0 = X(0) - 5, x1 = X(COLS) + 5, yb = Y(ROWS), mid = (x0 + x1) / 2, yt = G.ground;
  const paths = [x0, x1].map(ex => [[sx, yt], [ex, yt], [ex, yb], [mid, yb]] as [number, number][]);
  let row = ROWS, hit = false;
  run(DOWN + UP + 260, (c, t) => {
    const k = clamp(t / DOWN);
    if (t < DOWN + 90) for (const P of paths) for (const rim of [2, 0]) { // rim first, then the hot core; a heavy pulse: thin tail, thick white head, ease-in
      const len = P.slice(1).map((q, i) => Math.abs(q[0] - P[i][0]) + Math.abs(q[1] - P[i][1])), all = len.reduce((m, n) => m + n, 0);
      const head = all * k * k, tail = Math.max(0, head - 90 * (1 - clamp((t - DOWN) / 90)));
      for (let d = tail; d < head; d += 2) {
        let q = d, i = 0;
        while (i < 2 && q > len[i]) q -= len[i++];
        const f = Math.min(1, q / Math.max(1, len[i])), x = P[i][0] + (P[i + 1][0] - P[i][0]) * f, y = P[i][1] + (P[i + 1][1] - P[i][1]) * f, w = 1 + 7 * (1 - (head - d) / 90) + rim;
        px(c, x - w / 2, y - w / 2, w, w, rim ? '#d9821c' : w > 5 ? '#fffbe0' : '#ffc62e');
      }
    }
    if (t < DOWN) return;
    if (!hit) {
      hit = true; slam();
      for (let i = 0; i < 9; i++) spray(X(0) + (i + 0.5) / 9 * COLS * G.cs, yb - 1, 4, STONE, { vx: 40, vy: 150, big: 0.6, land: false, g: 420, life: 0.7 });
    }
    const u = clamp((t - DOWN) / UP), e = 1 - (1 - u) ** 1.7, H = (ROWS + 1.6) * G.cs, y = yb - H * e, half = COLS * G.cs / 2;
    while (row > 0 && Y(row - 1) + G.cs / 2 > y) rowHit(--row);
    if (u >= 1) return;
    // the front: a bowed bar of pressed air, hottest in the middle, with torn dust hanging under it
    for (let d = -half; d < half; d += 2) {
      const b = d / half, yy = y + b * b * 13, th = (7 - 4 * b * b) * (1 - u * 0.5), xx = X(0) + half + d, n = hash(Math.floor(d / 2) + 7);
      c.globalAlpha = 1 - u * u;
      px(c, xx, yy, 2, th, '#ffc62e'); px(c, xx, yy, 2, Math.max(1, th * 0.45), '#fffbe0'); px(c, xx, yy + th, 2, 2, '#c0701c');
      c.globalAlpha = 0.55 * (1 - u);
      if (n > 0.35) px(c, xx, yy + th + 3 + n * 6, 2, 5 + n * 16, n > 0.7 ? '#ffe9a8' : '#b98a4c');
    }
    c.globalAlpha = 1;
  });
  return DOWN + UP;
}
/** A piece of junk is knocked off the board and thrown into the enemy: a hitch, a high arc, quarter turns, crash. */
export function flingJunk(tile: HTMLCanvasElement, r: number, col: number, i: number, crash: () => void): number {
  if (!open()) return 0;
  const x0 = X(col) + G.cs / 2, y0 = Y(r) + G.cs / 2, MS = 560 + (i % 4) * 55, side = col < COLS / 2 ? -1 : 1, s = Math.round(G.cs);
  const at = (k: number): [number, number] => {
    const a = 1 - k, tx = G.foeX + (hash(i) - 0.5) * 16, ty = G.midY + (hash(i + 4) - 0.5) * 18;
    return [a * a * x0 + 2 * a * k * (x0 + side * 34) + k * k * tx, a * a * y0 + 2 * a * k * Math.min(y0 - 70, G.midY + 40) + k * k * ty];
  };
  let done = false;
  spray(x0, y0 + G.cs / 2, 5, STONE, { vx: 60, vy: 90, g: 320 });
  run(MS + 400, (c, t) => {
    const k = t / MS;
    if (k >= 1) {
      if (!done) { done = true; crash(); const [x, y] = at(1); spray(x, y, 12, ['#ffffff', '#a9b4d8', '#5a6288', '#ffc62e'], { vx: 120, vy: 120, big: 0.7, g: 420, life: 0.7, land: false }); }
      const q = (t - MS) / 200, [x, y] = at(1);
      if (q < 1) for (let a = 0; a < 8; a++) { // impact star
        const L = (a % 2 ? 7 : 13) * easeOut(q), n = a * Math.PI / 4;
        for (let d = L * q; d < L; d += 1.5) px(c, x + Math.cos(n) * d - 1, y + Math.sin(n) * d - 1, 2, 2, d < L * 0.6 ? '#fffbe0' : '#ffc62e');
      }
      return;
    }
    const e = k < 0.12 ? k * 0.3 : 0.036 + 0.964 * ((k - 0.12) / 0.88) ** 1.35;
    for (let g2 = 2; g2 >= 0; g2--) {
      const [x, y] = at(Math.max(0, e - g2 * 0.035)), turn = Math.floor(e * 7) * side;
      c.save(); c.globalAlpha = g2 ? 0.2 : 1; c.translate(Math.round(x), Math.round(y)); c.rotate(turn * Math.PI / 2);
      c.drawImage(tile, -Math.floor(s / 2), -Math.floor(s / 2), s, s); c.restore();
    }
  });
  return MS;
}
/** The shell of a curse cracks off a block (the block itself stays). */
export function curseBreak(r: number, col: number): void {
  if (!open()) return;
  const x = X(col), y = Y(r), s = G.cs;
  spray(x + s / 2, y + s / 2, 8, ['#e2c4ff', '#a05cf0', '#4a1f86'], { vx: 70, vy: 90, big: 0.5, g: 260 });
  run(260, (c, t) => {
    const o = easeOut(t / 260) * 7, L = s * 0.4 * (1 - t / 300);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { // four corners of the shell fly apart
      const cx = x + a * s + (a ? o : -o), cy = y + b * s + (b ? o : -o);
      px(c, a ? cx - L : cx, cy - 1, L, 2, '#a05cf0'); px(c, cx - 1, b ? cy - L : cy, 2, L, '#e2c4ff');
    }
  });
}
/** Cracks jump through the bottom rows in hard steps, left to right (the way the spikes will come). */
export function crackRows(rows: number, jolt: (step: number) => void): { ms: number; stop: () => void } {
  if (!open()) return { ms: 0, stop: () => undefined };
  const sx = X(0) + 1, STEPS = 4, GAP = 110;
  type Seg = { x: number; y: number; X: number; Y: number; at: number; w: number };
  const segs: Seg[] = [], far = Math.max(sx - X(0), X(COLS) - sx);
  for (let r = ROWS - rows; r < ROWS; r++) for (const dir of [1]) {
    let x = sx, y = Y(r) + G.cs * 0.5, n = r * 31 + dir;
    while (x > X(0) && x < X(COLS)) {
      const nx = Math.max(X(0), Math.min(X(COLS), x + dir * (5 + hash(n) * 6))), ny = Y(r) + G.cs * (0.1 + hash(n + 1) * 0.8), at = Math.abs(x - sx) / far;
      segs.push({ x, y, X: nx, Y: ny, at, w: G.cs < 18 ? 1 : 2 });
      if (hash(n + 2) > 0.45) { const up = hash(n + 3) > 0.5 ? -1 : 1, bx = Math.max(X(0), Math.min(X(COLS), nx + dir * (2 + hash(n + 5) * 5))), by = Math.max(Y(ROWS - rows), Math.min(Y(ROWS), ny + up * G.cs * (0.4 + hash(n + 4) * 0.4))); segs.push({ x: nx, y: ny, X: bx, Y: by, at: at + 0.12, w: 1 }); }
      x = nx; y = ny; n += 7;
    }
  }
  let on = true, last = -1;
  run(6000, (c, t) => {
    if (!on) return;
    const st = Math.min(STEPS, Math.floor(t / GAP) + 1), p = st / STEPS;
    if (st !== last) { last = st; if (t < STEPS * GAP) jolt(st); }
    for (const s of segs) {
      if (s.at > p) continue;
      const rr = Math.floor(((s.y + s.Y) / 2 - G.oy) / G.cs), cc = Math.floor(((s.x + s.X) / 2 - G.ox) / G.cs);
      if (!phys.grid[rr]?.[cc]) continue;
      const n = Math.ceil(Math.max(Math.abs(s.X - s.x), Math.abs(s.Y - s.y)));
      for (let i = 0; i <= n; i++) {
        const x = s.x + (s.X - s.x) * i / n, y = s.y + (s.Y - s.y) * i / n;
        const wide = s.w > 1 && hash(Math.floor(x / 3)) > 0.6 ? 1 : 0; // ragged, never a wire
        px(c, x, y + s.w + wide, s.w, 1, '#f3c27a'); px(c, x, y - wide, s.w, s.w + wide * 2, '#2a1520');
        // gold ore wells up inside the crack behind the running tip (PATCH 216, user)
        if (s.w > 1 && p - s.at > 0.12 && hash(Math.floor(x / 5) + s.at) > 0.25) px(c, x, y, s.w, 1, Math.sin(x * 0.25 - t / 70) > 0.75 ? '#fff6c8' : '#f5a81c');
      }
    }
  });
  return { ms: STEPS * GAP, stop: () => { on = false; } };
}
/** The stack lands on the floor again: dust rolls out along the bottom. */
export function thudDust(): void {
  if (!open()) return;
  const y = Y(ROWS), mid = X(COLS / 2);
  run(520, (c, t) => {
    const k = t / 520, e = easeOut(k);
    for (let i = 0; i < 26; i++) {
      const dir = i % 2 ? 1 : -1, d = (COLS * G.cs * 0.62) * e * (0.35 + 0.65 * hash(i)), r = (3 + hash(i + 8) * 5) * (1 - k * 0.7), x = mid + dir * d, yy = y - r - hash(i + 3) * 8 * e;
      c.globalAlpha = 0.8 * (1 - k);
      px(c, x - r, yy - r * 0.6, r * 2, r * 1.2, '#d9b98a'); px(c, x - r * 0.6, yy - r, r * 1.2, r * 2, '#d9b98a'); px(c, x - r * 0.5, yy - r * 0.7, r, r * 0.6, '#fff0d0');
    }
    c.globalAlpha = 1;
  });
}
const PLATE = ['.ooooo.', 'ohhhggo', 'ohgggdo', 'ohggddo', '.oggdo.', '..odo..', '...o...'], PLATE_COL: Record<string, string> = { o: '#8a4a1a', h: '#fff6c8', g: '#ffc62e', d: '#d98a1c' };
const colossus = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/vanguard_ult.webp`);
/** The shield of gold that builds itself in front of the hero, one plate per crushed block. */
export function buildShield(total: number, ready: () => void): (r: number, col: number, i: number) => void {
  if (!open()) return () => undefined;
  const W = 26, H = 31, art = document.createElement('canvas');
  art.width = W; art.height = H;
  const a = art.getContext('2d')!;
  a.imageSmoothingEnabled = false;
  if (colossus.complete && colossus.naturalWidth) a.drawImage(colossus, 9, 1, 78, 93, 0, 0, W, H);
  // 12 plates, laid from the point upwards
  const cells = Array.from({ length: 12 }, (_, i) => ({ x: [1, 0, 2][i % 3], y: 3 - Math.floor(i / 3) })), born = cells.map(() => -1);
  let got = 0, full = -1, told = false;
  const HOLD = 620;
  run(5200, (c, t) => {
    const n = Math.min(12, Math.floor(got / total * 12 + 0.001)), x = Math.round(G.heroX + 13 - W / 2), y = Math.round(G.midY + 4 - H / 2);
    if (full < 0 && (got >= total || t > 4200)) full = t;
    if (full >= 0 && !told) { told = true; ready(); }
    const out = full < 0 ? 0 : clamp((t - full - HOLD) / 260);
    if (out >= 1) return;
    c.save();
    if (out && Math.floor(t / 35) % 2) c.globalAlpha = 0.25; // blinks into him
    cells.forEach((p, i) => {
      if (full < 0 && i >= n) return;
      if (born[i] < 0) born[i] = t;
      const px0 = [0, 9, 17][p.x], pw = [9, 8, 9][p.x], ph = [8, 8, 8, 7][p.y], drop = Math.max(0, 1 - (t - born[i]) / 90), oy = -Math.round(drop * 5);
      c.drawImage(art, px0, p.y * 8, pw, ph, x + px0, y + p.y * 8 + oy, pw, ph);
      if (t - born[i] < 110) { c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.8; px(c, x + px0, y + p.y * 8 + oy, pw, ph, '#fffbe0'); c.restore(); }
    });
    if (full >= 0 && t - full < 380) { // one light crosses the finished shield
      const s = (t - full) / 380 * (W + H) - 6;
      c.globalCompositeOperation = 'source-atop';
      for (let j = 0; j < H; j++) px(c, x + s - j, y + j, 5, 1, '#fffbe0');
    }
    c.restore();
  });
  return (r, col, i) => {
    const x0 = X(col) + G.cs / 2, y0 = Y(r) + G.cs / 2, MS = 600 + (i % 3) * 60, side = i % 2 ? 1 : -1;
    let in_ = false;
    run(MS + 40, (c, t) => {
      const k = clamp(t / MS), e = k * k * (3 - 2 * k);
      if (k >= 1) { if (!in_) { in_ = true; got++; } return; }
      const at = (q: number): [number, number] => { const m = 1 - q; return [m * m * x0 + 2 * m * q * (x0 + side * 40) + q * q * (G.heroX + 13), m * m * y0 + 2 * m * q * (y0 - 80) + q * q * (G.midY + 4)]; };
      for (let j = 7; j > 0; j--) { const [x, y] = at(Math.max(0, e - j * 0.018)); c.globalAlpha = 0.6 * (1 - j / 8); px(c, x - 1, y - 1, 3 - j * 0.3, 3 - j * 0.3, '#ffc62e'); }
      c.globalAlpha = 1;
      const [x, y] = at(e);
      PLATE.forEach((row, b) => { for (let q = 0; q < 7; q++) if (row[q] !== '.') px(c, x - 3 + q, y - 3 + b, 1, 1, PLATE_COL[row[q]]); });
    });
  };
}
/** Knocked silly: three stars circle over the enemy's head (ULT LV.3). */
export function staggerStars(ms = 1900): void {
  if (!open()) return;
  run(ms, (c, t) => {
    const fade = Math.min(1, t / 160, (ms - t) / 220);
    for (let i = 0; i < 3; i++) {
      const a = t * 0.0052 + i * Math.PI * 2 / 3, x = G.foeX + Math.cos(a) * 17, y = G.foeTop - 3 + Math.sin(a) * 4.5, s = Math.sin(a) > -0.2 ? 3 : 2;
      c.globalAlpha = fade * (Math.sin(a) > -0.2 ? 1 : 0.55);
      px(c, x - s, y, s * 2 + 1, 1, '#ffc62e'); px(c, x, y - s, 1, s * 2 + 1, '#ffc62e'); px(c, x - 1, y - 1, 3, 3, '#ffe27a'); px(c, x, y, 1, 1, '#ffffff');
    }
    c.globalAlpha = 1;
  });
}

// ───────────────────────── Archer: green wind and blooming vines ─────────────────────────
/** Streams of wind carry leaves from the rune gate into the chosen columns, arrows ride them down, and where they
 *  strike, vines wind down the blocks and bloom. Returns when (ms) each arrow lands. */
export function leafWind(cols: { c: number; r: number }[], depth: number, struck: (i: number) => void): number {
  if (!open()) return 0;
  const FLY = 460, GAP = 130, GROW = 420, hits = cols.length * 2, landAt = (n: number): number => 160 + n * GAP + FLY, seen = new Set<number>();
  const sy = G.stageTop + 12;
  const path = (col: number, r: number, k: number, off: number): [number, number] => {
    const tx = X(col) + G.cs / 2, ty = Y(r), a = 1 - k;
    // S-curve: leaves the gate, swings wide, straightens over the column
    return [a * a * a * G.foeX + 3 * a * a * k * (G.foeX + (col % 2 ? 50 : -70)) + 3 * a * k * k * (tx + (col % 2 ? -36 : 36)) + k * k * k * tx + Math.sin(k * 9 + off * 2) * off * a * 2,
      a * a * a * sy + 3 * a * a * k * (sy + 40) + 3 * a * k * k * (G.oy - 6) + k * k * k * ty];
  };
  const ids = new Set(cols.flatMap(({ c, r }) => Array.from({ length: depth }, (_, k) => phys.grid[r + k]?.[c]?.id ?? -1)));
  const end = landAt(hits - 1) + GROW, LEAVES = ['#27b35a', '#4fd06a', '#1c8a4c', '#ffcf3f'];
  run(end + 1300, (c, t) => {
    cols.forEach(({ c: col, r }, n) => {
      const head = easeOut(clamp((t - n * 90) / 620)), tail = smooth(clamp((t - end + 260 - n * 60) / 520));
      for (let st = -2; st <= 2; st++) for (let k = tail; k < head; k += 0.006) {
        const gust = Math.sin(k * 16 - t * 0.012 + st * 1.7) + 0.55;
        if (gust < 0) continue; // the wind comes in gusts
        const [x, y] = path(col, r, k, st * 4), w = Math.sin(Math.PI * clamp((k - tail) / Math.max(0.05, head - tail))), wd = Math.max(1, gust * w * (st === 0 ? 4 : 2.4));
        c.globalAlpha = 0.35 + 0.5 * w;
        px(c, x - wd / 2, y, wd, 2, st === 0 ? '#eaffd0' : st % 2 ? '#8df29a' : '#4fd06a');
      }
      c.globalAlpha = 1;
      for (let j = 0; j < 18; j++) { // leaves ride the stream
        const k = ((t * 0.0009 + j / 18 + n * 0.3) % 1);
        if (k < tail || k > head) continue;
        const [x, y] = path(col, r, k, (hash(j) - 0.5) * 22);
        leafAt(c, x, y, Math.floor(t / 90 + j), LEAVES[j % 4], j % 2 === 0);
      }
    });
    for (let i = 0; i < hits; i++) {
      const { c: col, r } = cols[i % cols.length], k = (t - landAt(i) + FLY) / FLY, off = (i >= cols.length ? 0.24 : -0.2) * G.cs;
      if (k > 0 && k < 1) {
        const e = k * k * (0.4 + 0.6 * k);
        for (let j = 14; j >= 0; j--) { const [x, y] = path(col, r, Math.max(0, e - j * 0.008), 0); c.globalAlpha = 1 - j / 15; px(c, x + off * e - (j < 6 ? 1 : 0), y, j < 6 ? 3 : 1, 3, j < 2 ? '#ffffff' : j < 8 ? '#ffe27a' : '#ffb52e'); }
        c.globalAlpha = 1;
        const [x, y] = path(col, r, e, 0), hx = x + off * e;
        px(c, hx - 3, y - 2, 7, 2, '#ffcf3f'); px(c, hx - 2, y, 5, 2, '#ffe88a'); px(c, hx - 1, y + 2, 3, 2, '#ffffff'); px(c, hx, y + 4, 1, 2, '#ffffff');
      }
      if (k >= 1 && !seen.has(i)) { seen.add(i); struck(i); spray(X(col) + G.cs / 2 + off, Y(r), 9, ['#ffffff', '#ffe27a', '#ffb52e'], { vx: 60, vy: 90 }); spray(X(col) + G.cs / 2, Y(r), 4, LEAVES, { vx: 50, vy: 60, g: 40, life: 1.6, leaf: true, land: false }); }
    }
    for (let i = 0; i < hits; i++) { // the arrows stay in the block, quivering, until it breaks
      const { c: col, r } = cols[i % cols.length], q = t - landAt(i);
      if (q < 0 || !ids.has(phys.grid[r]?.[col]?.id ?? -2)) continue;
      const x = X(col) + G.cs / 2 + (i >= cols.length ? 0.24 : -0.2) * G.cs, bend = Math.sin(q * 0.06) * 3 * Math.exp(-q / 130);
      for (let d = 0; d < 17; d++) px(c, x + bend * (d / 17) ** 2, Y(r) + 5 - d, 1, 1, '#8a5a34');
      for (let d = 11; d < 18; d++) { const f = d % 2 ? 2 : 1; px(c, x + bend * (d / 17) ** 2 - f, Y(r) + 5 - d, f * 2 + 1, 1, d % 2 ? '#ffffff' : '#ffcf3f'); }
    }
    // vines: two strands twist down the struck blocks, leaves pop out behind the growing tip, then flowers open
    cols.forEach(({ c: col, r }, n) => {
      const q = clamp((t - landAt(n)) / (GROW + (hits - cols.length) * GAP)), wilt = clamp((t - end - 700) / 500);
      if (q <= 0 || wilt >= 1) return;
      const len = Math.min(depth, ROWS - r) * G.cs, mid = X(col) + G.cs / 2, grow = len * easeOut(q);
      for (let st = 0; st < 2; st++) {
        for (let d = 0; d < grow; d++) {
          if (!ids.has(phys.grid[Math.min(ROWS - 1, r + Math.floor(d / G.cs))]?.[col]?.id ?? -2)) continue; // the vine goes with its block
          const x = mid + Math.sin(d * 0.17 + st * Math.PI + col) * G.cs * 0.34;
          px(c, x - 1, Y(r) + d, 3, 1, '#15723c'); px(c, x - 1, Y(r) + d, 1, 1, '#5fdc7a');
          const age = (grow - d) / G.cs;
          if (d % 9 === st * 4 && age > 0.1) leafAt(c, x + (d % 2 ? 4 : -4), Y(r) + d, age < 0.25 ? 2 : 0, d % 3 ? '#4fd06a' : '#27b35a', d % 2 === 0);
          if (d % 21 === 10 + st * 5 && age > 0.5) { px(c, x - 2, Y(r) + d - 1, 5, 3, '#ffcf3f'); px(c, x - 1, Y(r) + d - 2, 3, 5, '#ffcf3f'); px(c, x, Y(r) + d, 1, 1, '#ffffff'); }
        }
        if (q < 1) { const x = mid + Math.sin(grow * 0.17 + st * Math.PI + col) * G.cs * 0.34; px(c, x - 1, Y(r) + grow - 1, 3, 3, '#f4ffd0'); }
      }
    });
  });
  return end;
}
const STAR = ['.....o.....', '....ogo....', '....ogo....', 'ooooghgoooo', '.oghhhhhgo.', '..oghhhgo..', '..oghhhgo..', '.oghgoghgo.', '.ogo...ogo.', '.o.......o.'], STAR_COL: Record<string, string> = { o: '#e08a1c', g: '#ffcf3f', h: '#fffbe0' };
/** The giant arrow bursts and its heart, a star, arcs down into the hero's hand above the board: that is the free Star Bomb. */
export function giftStar(col: number, caught: () => void): number {
  if (!open()) { caught(); return 0; }
  const FLY = 720;
  let hit = false;
  run(FLY + 420, (c, t) => {
    const k = clamp(t / FLY), at = (v: number): [number, number] => {
      const e = v * v * (3 - 2 * v), tx = X(col) + G.cs / 2, ty = Y(-1) + G.cs / 2 - 2;
      return [G.foeX + (tx - G.foeX) * e, G.midY + (ty - G.midY) * v * v - Math.sin(Math.PI * v) * 34];
    };
    if (k < 1) {
      for (let j = 22; j > 0; j--) { // a comet tail that thins to a point
        const [x, y] = at(Math.max(0, k - j * 0.012)), w = (1 - j / 23) * 7;
        c.globalAlpha = 1 - j / 24; px(c, x - w / 2, y - w / 2, w, w, j < 7 ? '#fffbe0' : j < 14 ? '#ffcf3f' : '#ff7ac0');
      }
      c.globalAlpha = 1;
      const [x, y] = at(k), turn = Math.abs(Math.cos(t * 0.011)), z = 1 + k;
      STAR.forEach((row, j) => { for (let i = 0; i < 11; i++) if (row[i] !== '.') px(c, x + (i - 5) * z * Math.max(0.25, turn), y + (j - 5) * z, Math.ceil(z), Math.ceil(z), STAR_COL[row[i]]); });
      return;
    }
    if (!hit) { hit = true; caught(); }
    const q = (t - FLY) / 420, [x, y] = at(1); // caught: eight tapering rays open around it
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.39, r0 = 12 + 26 * easeOut(q), l = (i % 2 ? 9 : 15) * (1 - q);
      for (let d = 0; d < l; d++) px(c, x + Math.cos(a) * (r0 + d), y + Math.sin(a) * (r0 + d), d < l * 0.4 ? 2 : 1, d < l * 0.4 ? 2 : 1, d < l * 0.5 ? '#ffffff' : '#ffcf3f');
    }
  });
  return FLY;
}
/** Sure crit: four golden arrowheads close in on the enemy's heart and bite. */
export function aimLock(bite: () => void): void {
  if (!open()) return;
  let hit = false;
  run(760, (c, t) => {
    const k = clamp(t / 340), e = k * k, r = 46 - 30 * e, out = clamp((t - 560) / 200), a0 = (1 - e) * 1.3;
    if (k >= 1 && !hit) { hit = true; bite(); }
    c.globalAlpha = 1 - out;
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a);
      for (let d = 0; d < 12; d += 0.5) { const w = d < 9 ? d * 0.7 : 1.5; for (let o = -w; o <= w; o += 0.5) px(c, G.foeX + dx * (r + d) - dy * o, G.midY + dy * (r + d) + dx * o, 1, 1, d >= 9 ? '#8a5a34' : o < 0 ? '#fffbe0' : '#ffcf3f'); }
    }
    c.globalAlpha = 1;
  });
}
/** A vine-wrapped block breaks: its leaves whirl away. */
export function leafBurst(r: number, col: number): void {
  if (cv) spray(X(col) + G.cs / 2, Y(r) + G.cs / 2, 7, ['#27b35a', '#8df29a', '#4fd06a', '#ffcf3f'], { vx: 95, vy: 85, g: 45, life: 1.7, leaf: true, land: false });
}

// ───────────────────────── Winter Reaper: the violet tide and the souls ─────────────────────────
/** A wave of violet spirit water rolls through the rows, its crest curling ahead. Returns ms until it has crossed. */
export function soulTide(rows: number[], keep: number): number {
  if (!open()) return 0;
  const RUN = 620, GAP = 200, FALL = 340, total = FALL + RUN + (rows.length - 1) * GAP, top = G.ground;
  run(total + keep + 500, (c, t0) => {
    const t = t0 - FALL; // the spirit first pours off the stage beside the board, then turns into the wave
    const ebb = smooth(clamp((t0 - total - keep) / 500));
    rows.forEach((r, i) => {
      const k = clamp((t - i * GAP) / RUN), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), W = COLS * G.cs + 60, dir = i % 2 ? -1 : 1;
      const q = (t0 - i * GAP) / FALL, ex = dir > 0 ? X(0) - 12 : X(COLS) + 12, ey = Y(r + 1) - 4;
      if (q > 0 && q < 2) {
        const src = G.foeX - 30, a = clamp(q), y1 = top + (ey - top) * a * a, y0 = top + (ey - top) * clamp(q - 1) ** 2;
        for (let y = y0; y < y1; y += 2) {
          const v = (y - top) / (ey - top), w = 6 + Math.sin(y * 0.12 - t0 * 0.02) * 2.5 + Math.sin(y * 0.29 - t0 * 0.03) + v * 4, x = src + (ex - src) * smooth(clamp(v * 1.25)) + Math.sin(y * 0.06 - t0 * 0.012) * 4;
          px(c, x - w / 2 - 1, y, w + 2, 2, '#5b34c8'); px(c, x - w / 2, y, w, 2, '#a884ff');
          px(c, x - w / 2 + 1, y, w * 0.4, 2, '#7a4be0');
          const n = Math.floor((y - t0 * 0.22) / 6);
          if (hash(n) > 0.4) px(c, x + (hash(n + 9) - 0.4) * w * 0.7, y, hash(n + 5) > 0.6 ? 2 : 1, 2, hash(n + 3) > 0.5 ? '#ffffff' : '#8fe4ff');
          if (hash(n + 40) > 0.75) px(c, x + (hash(n) > 0.6 ? 1 : -1) * (w / 2 + 3), y, 1, 2, '#a884ff'); // loose wisps
        }
      }
      if (t < i * GAP) return;
      const base = Y(r + 1), front = -30 + W * e;
      for (let d = Math.max(0, front - W); d < Math.min(front, COLS * G.cs); d += 2) {
        const x = dir > 0 ? X(0) + d : X(COLS) - d - 2, near = clamp(1 - (front - d) / 46);
        const h = (G.cs * (0.78 + 0.75 * Math.sin(near * Math.PI * 0.62)) + Math.sin(d * 0.14 - t * 0.011) * 3 + Math.sin(d * 0.31 + t * 0.017) * 1.5) * (1 - ebb) * Math.min(1, (front - d) / 5);
        if (h < 1) continue;
        c.globalAlpha = 0.62; px(c, x, base - h, 2, h, '#3a1a86');
        c.globalAlpha = 0.6; px(c, x, base - h, 2, h * 0.5, '#6a3fd8');
        c.globalAlpha = 1; px(c, x, base - h, 2, 3, '#a884ff'); px(c, x, base - h, 2, 1, '#f3eaff');
        const st = hash(Math.floor((d - t * 0.09) / 7) * 3 + r);
        if (st > 0.55) px(c, x, base - h * st * 0.8, 2, 1, '#8fe4ff');
      }
      if (k <= 0 || k >= 1) return;
      const fx = dir > 0 ? X(0) + front : X(COLS) - front, fy = base - G.cs * 1.45; // the crest curls over like a scythe blade
      for (let a = -0.5; a < 2.5; a += 0.05) {
        const w = Math.sin((a + 0.5) / 3 * Math.PI) * 6, R = G.cs * 0.62, x = fx + dir * (Math.sin(a) * R - 4), y = fy + R - Math.cos(a) * R;
        px(c, x - w / 2, y - w / 2, w + 1, w + 1, '#8a5cf0'); px(c, x, y - w / 2, w / 2 + 1, w / 2 + 1, '#f3eaff');
      }
      if (Math.random() < 0.9) spray(fx, fy + 4, 3, ['#ffffff', '#b79bff', '#8fe4ff'], { vx: 70, vy: 90, g: 220 });
    });
  });
  return total;
}
const GHOST = ['..###..', '.#####.', '#######', '#oo#oo#', '#oo#oo#', '#######', '.#o#o#.'];
/** The soul of a broken block swims up out of the board, over the stage, into the hero. */
export function freeSoul(r: number, col: number, i: number, home?: () => void): void {
  if (!cv) return;
  const x0 = X(col) + G.cs / 2, y0 = Y(r) + G.cs / 2, MS = 820 + (i % 3) * 90, side = i % 2 ? 1 : -1;
  const at = (k: number): [number, number] => {
    const e = clamp(k) * clamp(k) * (3 - 2 * clamp(k)), a = 1 - e;
    return [a * a * x0 + 2 * a * e * (x0 + side * 46) + e * e * G.heroX + Math.sin(k * 13 + i) * 7 * a * Math.min(1, k * 5), a * a * y0 + 2 * a * e * (y0 - 60) + e * e * G.midY];
  };
  let done = false;
  run(MS + 360, (c, t) => {
    const k = t / MS;
    for (let j = 60; j > 0; j--) { // a comet tail that whips behind the ghost
      const kk = k - j * 0.0055;
      if (kk < 0 || kk >= 1) continue;
      const [x, y] = at(kk), v = 1 - j / 61, w = Math.max(1, 6 * v), o = Math.sin(j * 0.3 - t * 0.02) * 2.5 * (1 - v);
      c.globalAlpha = Math.min(1, 0.25 + v);
      px(c, x + o - w / 2, y - w / 2, w, w, j > 36 ? '#5b34c8' : j > 16 ? '#8a5cf0' : '#8fe4ff');
      if (j < 40 && w > 2) px(c, x + o - w / 4, y - w / 4, w / 2, w / 2, '#d9f6ff');
    }
    c.globalAlpha = 1;
    if (k < 1) {
      const [x, y] = at(k);
      GHOST.forEach((row, b) => { for (let a = 0; a < 7; a++) if (row[a] !== '.') px(c, x - 3 + a, y - 3 + b, 1, 1, row[a] === 'o' ? '#2a1458' : '#f3fbff'); });
    } else {
      if (!done) { done = true; home?.(); spray(G.heroX, G.midY, 6, ['#ffffff', '#b79bff', '#8fe4ff'], { vx: 60, vy: 60, g: -20, land: false }); }
    }
  });
}
