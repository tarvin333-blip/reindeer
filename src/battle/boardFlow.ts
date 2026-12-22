/**
 * Flowing ULT effects on the board (PATCH 194, user: "as grand and fluid as the Cleric's milk, but not milk").
 * Every class owns one flowing MATERIAL that spills from the battle stage down onto the blocks:
 *   Ice Mage  snow crystals, big and small, drifting down  Striker  golden silk ribbons behind the spirit stag
 *   Vanguard  molten gold in the seams, then a rising pool   Archer   green wind, then vines that grow and bloom
 *   Reaper    a violet tide, then souls that swim home to the hero
 * One low-resolution canvas (1 cell = 2 CSS px) covers stage + board, so everything is real pixels and nothing
 * is clipped where the stage ends. It exists only while an effect runs. Purely visual: ultBoard.ts owns the rules.
 */
import { sharedImage } from '../graphics/assetLoader';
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
const G = { ox: 0, oy: 0, cs: 23, w: 195, h: 420, stageTop: 0, ground: 0, heroX: 40, foeX: 150, midY: 60 };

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

// ───────────────────────── Striker: golden silk ribbons ─────────────────────────
const stag = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/striker_ult.webp`);
export interface Dash { from: [number, number]; to: [number, number]; delay: number }
/** The spirit stag gallops each line (row / column, may lie off-board) trailing silk; at `burst` all ribbons snap tight. */
export function goldenRibbons(lines: Dash[], RUN: number, burst: number, touch: (line: number, k: number) => void): void {
  run(burst + 420, (c, t) => {
    const fray = clamp((t - burst) / 420), tight = smooth(clamp((t - burst + 220) / 220));
    lines.forEach((ln, n) => {
      const k = clamp((t - ln.delay) / RUN), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
      if (t < ln.delay) return;
      touch(n, e);
      const ax = X(ln.from[1]) + G.cs / 2, ay = Y(ln.from[0]) + G.cs / 2, bx = X(ln.to[1]) + G.cs / 2, by = Y(ln.to[0]) + G.cs / 2;
      const len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len;
      const wave = (s: number, st: number): number => (Math.sin(s * 11 - t * 0.011 + st * 2.1) * 6 + Math.sin(s * 5 + t * 0.006 + st) * 4) * (1 - tight) * Math.min(1, (e - s) * 6);
      for (let st = 0; st < 3; st++) for (let d = 0; d < len * e; d += 1.5) {
        const s = d / len, body = Math.sin(Math.PI * clamp(s / Math.max(0.05, e))), o = wave(s, st);
        // twisting silk: width breathes along the cloth, so it shows its face, then its edge
        const w = Math.max(1, (st === 1 ? 6.5 : 3.5) * body * (0.45 + 0.55 * Math.abs(Math.sin(s * 9 - t * 0.008 + st))) * (1 - fray) + tight * 2 * (1 - fray));
        if (fray > 0 && hash(d * 3 + st) < fray * 1.2) continue;
        const x = ax + (bx - ax) * s + nx * o, y = ay + (by - ay) * s + ny * o;
        px(c, x - w / 2, y - w / 2, w + 1, w + 1, st === 1 ? '#ffc62e' : '#f08a1c');
        px(c, x - w / 4, y - w / 2, Math.max(1, w / 2), Math.max(1, w / 2), st === 1 || tight > 0.5 ? '#fffbe0' : '#ffe27a');
      }
      if (k < 1) {
        const hx = ax + (bx - ax) * e, hy = ay + (by - ay) * e;
        if (stag.complete && stag.naturalWidth) {
          c.save(); c.translate(Math.round(hx), Math.round(hy)); if (bx < ax) c.scale(-1, 1);
          c.drawImage(stag, (Math.floor(t / 45) % 8) * 64, 0, 64, 64, -34, -38, 64, 64); c.restore();
        }
        if (Math.random() < 0.8) spray(hx, hy + 8, 2, ['#ffffff', '#ffe27a', '#ffb52e'], { vx: 50, vy: 40, g: 120, land: false, life: 0.6 });
      }
    });
  });
}

// ───────────────────────── Vanguard: molten gold ─────────────────────────
/** Gold bursts from the landing point, streams down the seams BETWEEN the blocks and pools over the bottom rows.
 *  Returns ms until the pool is full. */
export function moltenSeams(rows: number, keep: number, fromX?: number): number {
  if (!open()) return 0;
  const box = cv!.getBoundingClientRect(), src = fromX ? (fromX - box.left) / box.width * G.w : G.foeX - 24; // fromX: screen x of the melting shield
  const FALL = 260, FLOW = 640, FILL = 400, total = FALL + FLOW + FILL, sc = Math.max(0, Math.min(COLS - 1, Math.floor((src - G.ox) / G.cs)));
  const sx = X(sc) + G.cs / 2, tops = Array.from({ length: COLS }, (_, c) => Math.min(topOf(c), ROWS - 1)), hitY = Y(tops[sc]), top = G.ground;
  // the gold's way over the skyline: along a block top, then down (or up) the step to the next one
  const walk = (dir: number): [number, number][] => {
    const p: [number, number][] = [[sx, hitY]];
    for (let c = sc; c >= 0 && c < COLS; c += dir) {
      const edge = X(dir > 0 ? c + 1 : c), n = c + dir;
      p.push([edge, Y(tops[c])]);
      if (n >= 0 && n < COLS) p.push([edge, Y(tops[n])]);
    }
    return p;
  };
  const arms = [walk(-1), walk(1)];
  const seams = Array.from({ length: COLS - 1 }, (_, i) => ({ x: X(i + 1), y: Y(Math.max(tops[i], tops[i + 1])), start: FALL + 60 + Math.abs(i + 0.5 - sc) * 95 }));
  const blob = (c: C, x: number, y: number, w: number, h: number, hot: number): void => {
    px(c, x - w / 2 - 1, y, w + 2, h, '#e8611a'); px(c, x - w / 2, y, w, h, '#ffb52e'); if (w > 2 && hot > 0) px(c, x - w / 4, y, w / 2, h, hot > 0.5 ? '#fffbe0' : '#ffe27a');
  };
  spray(sx, top, 26, ['#fff6c8', '#ffc62e', '#f0791c'], { vx: 130, vy: 130, big: 0.7 });
  const jolted = new Set<number>();
  let hit = false;
  run(total + keep + 420, (c, t) => {
    const cool = clamp((t - total - keep) / 420), dry = smooth(clamp((t - total + 260) / 420)), fr = clamp((t - FALL) / FLOW);
    // one heavy gush falls out of the crater, swelling and pinching like honey
    const f = clamp(t / FALL), end = top + (hitY - top) * f * f, from = top + (hitY - top) * dry * dry;
    crown(c, sx, top, t / 1000 * 0.9, ['#fff6c8', '#ffb52e'], 1.8);
    if (dry < 1) for (let y = from; y < end; y += 2) {
      const d = (y - top) / Math.max(1, hitY - top), w = (13 - d * 4 + Math.sin(y * 0.1 - t * 0.022) * 3 + Math.sin(y * 0.23 - t * 0.03) * 1.5) * (1 - dry * 0.6);
      blob(c, sx + Math.sin(y * 0.05 - t * 0.008) * 1.5, y, w, 2, Math.sin(y * 0.16 - t * 0.03));
    }
    if (f >= 1 && !hit) { hit = true; phys.canvasShake = Math.max(phys.canvasShake, 7); spray(sx, hitY - 1, 22, ['#fffbe0', '#ffc62e', '#f0791c'], { vx: 95, vy: 125, big: 0.7 }); }
    if (hit) crown(c, sx, hitY, (t - FALL) / 1000, ['#fffbe0', '#ffb52e'], 1.7);
    if (hit && dry < 0.3 && Math.random() < 0.4) spray(sx, hitY - 2, 2, ['#fffbe0', '#ffc62e'], { vx: 60, vy: 70 });
    // it spreads over the block tops and spills down every step
    if (fr > 0) for (const arm of arms) {
      let left = easeOut(fr) * G.cs * 8;
      for (let s = 1; s < arm.length && left > 0; s++) {
        const [x0, y0] = arm[s - 1], [x1, y1] = arm[s], d = Math.abs(x1 - x0) + Math.abs(y1 - y0), flat = y0 === y1;
        for (let q = 0; q < Math.min(d, left); q += 2) {
          const x = x0 + Math.sign(x1 - x0) * q, y = y0 + Math.sign(y1 - y0) * q, n = (4 + Math.sin(q * 0.3 - t * 0.016 + s) * 1.6) * (1 - cool) * (left - q < 8 ? 1.4 : 1);
          if (n < 0.7) continue;
          if (flat) { px(c, x - 1, y - n, 2, n + 2, '#e8611a'); px(c, x - 1, y - n, 2, n, '#ffb52e'); px(c, x - 1, y - n, 2, 1, '#fffbe0'); if (hash(Math.floor(x) + s) > 0.82) px(c, x - 1, y, 2, 3 + 5 * hash(x) * fr, '#ffb52e'); }
          else blob(c, x, y, n, 2, Math.sin(q * 0.3 - t * 0.03));
        }
        left -= d;
      }
    }
    // and soaks into the seams between the blocks
    seams.forEach((sm, i) => {
      const q = clamp((t - sm.start) / (FLOW * 0.8)), len = (Y(ROWS) - sm.y) * q * (0.4 + 0.6 * q);
      if (q <= 0 || cool >= 1) return;
      for (let d = 0; d < len; d += 2) {
        const w = (2.6 + Math.sin(d * 0.2 - t * 0.02 + i * 2) * 1.4) * (1 - cool);
        if (w > 0.7) blob(c, sm.x, sm.y + d, w, 2, Math.sin(d * 0.12 - t * 0.024 + i));
        if (d % G.cs < 2 && d > 4) { // a short branch along the horizontal seam
          const b = Math.min(1, (len - d) / 30) * G.cs * 0.5;
          px(c, sm.x - b, sm.y + d, b * 2, 1, '#ffb52e'); px(c, sm.x - b * 0.5, sm.y + d, b, 1, '#fffbe0');
        }
      }
      if (q < 1) { px(c, sm.x - 2, sm.y + len - 1, 5, 5, '#ffc62e'); px(c, sm.x - 1, sm.y + len, 3, 3, '#fffbe0'); }
    });
    // blocks hop as the weight of the wave passes under them
    const row = Math.floor(fr * ROWS);
    if (fr < 1 && !jolted.has(row)) { jolted.add(row); for (let col = 0; col < COLS; col++) { const b = phys.grid[row]?.[col]; if (b && b.animY >= 0 && b.animVy <= 60) b.impactT = 0.7; } }
    // the pool: a liquid surface with waves that rises over the bottom rows
    const fill = smooth(clamp((t - FALL - FLOW * 0.6) / (FILL + FLOW * 0.4)));
    if (fill <= 0 || cool >= 1) return;
    const lvl = Y(ROWS) - rows * G.cs * fill, x1 = X(COLS);
    for (let x = Math.round(X(0)); x < x1; x += 2) {
      const y = lvl + Math.sin(x * 0.12 + t * 0.009) * 2.4 + Math.sin(x * 0.27 - t * 0.013) * 1.4, h = Y(ROWS) - y;
      if (h <= 0) continue;
      c.globalAlpha = 0.6 * (1 - cool); px(c, x, y, 2, h, '#f0791c');
      c.globalAlpha = 0.45 * (1 - cool); px(c, x, y + 3 + hash(x) * 5, 2, h * 0.4, '#ffc62e');
      c.globalAlpha = 1 - cool; px(c, x, y, 2, 2, '#ffd85a'); px(c, x, y, 2, 1, '#fffbe0');
      if (hash(Math.floor(x / 4) + Math.floor(t / 130)) > 0.9) px(c, x, y + 4 + hash(x + 3) * h * 0.7, 2, 2, '#fff6c8');
    }
    c.globalAlpha = 1;
    if (Math.random() < 0.5 && !cool) spray(X(Math.random() * COLS), lvl, 2, ['#fff6c8', '#ffc62e'], { vx: 14, vy: 75, land: false, life: 0.55 });
  });
  return total;
}
/** A block in the pool bursts: a fountain of gold and rock. */
export function goldGeyser(r: number, col: number, i: number): void {
  if (!cv) return;
  const x = X(col) + G.cs / 2, y = Y(r) + G.cs / 2;
  spray(x, y, 12, ['#fffbe0', '#ffc62e', '#f0791c', '#8a4a2a'], { vx: 62, vy: 170, big: 0.65, g: 330 });
  if (i % 2 === 0) run(420, (c, t) => {
    const k = t / 420, h = Math.sin(Math.PI * Math.min(1, k * 1.15)) * G.cs * 2.6;
    if (h <= 0) return;
    for (let y2 = 0; y2 < h; y2 += 2) {
      const w = (2 + (1 - y2 / h) * 6) * (1 - k * 0.6), wob = Math.sin(y2 * 0.3 - t * 0.03) * 1.5;
      px(c, x + wob - w / 2, y - y2, w, 2, '#ffb52e'); px(c, x + wob - w / 4, y - y2, w / 2, 2, '#fffbe0');
    }
    crown(c, x, y - h, 0.18, ['#fffbe0', '#ffb52e'], 0.5);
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
