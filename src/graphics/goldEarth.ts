/**
 * The Vanguard's earth (PATCH 216, user: "stone, soil and gold, with purple to match his clothes; play with the grandeur
 * of the shield and of breaking rock, like his ultimate"). Everything is faceted stone with GOLD ORE in its seams and
 * amethyst growing out of it, built by code once and cached. One idea per move:
 *   strike        the shield prints a cross, ore jumps out of the floor behind the enemy
 *   SHIELD SLAM   RAM: boulders fly onto his shield, he ploughs the floor open and breaks the ram on the enemy
 *   EARTHSPLITTER JAWS: a chasm of molten gold runs to the enemy, two slabs with teeth rise and bite shut
 *   BULWARK       PHALANX: three stone shields taller than him stab up in front, their gold flows back into his own
 *   BATTLE REST   GEODE: a boulder opens behind him, amethyst and warm light inside; the earth heals him
 * One square = half a hero pixel, no outlines.
 */
import { sharedImage } from './assetLoader';
import type { FxStage } from './classFx';

type C = CanvasRenderingContext2D;
type P = [number, number];
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const out = (v: number): number => 1 - (1 - clamp(v)) ** 3;
const inn = (v: number): number => clamp(v) ** 2.4;
const smooth = (v: number): number => { v = clamp(v); return v * v * (3 - 2 * v); };
/** Rises past its height, then settles: weight. */
const punch = (v: number): number => (v <= 0 ? 0 : v < 0.6 ? 1.1 * out(v / 0.6) : 1.1 - 0.1 * smooth((v - 0.6) / 0.4));
const rnd = (i: number): number => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };

const STONE = ['#d2c2b6', '#9d8c84', '#72635f', '#50454b', '#352d38'];
const GOLD = ['#fff6c8', '#ffd84e', '#f5a81c', '#b8690f'];
const VIOLET = ['#f6e2ff', '#d3a4f7', '#a068dd', '#6f42b4', '#452a7d'];

export const RAM_MS = 1500, RAM = { form: 0.2, hit: 0.36 };
export const JAWS_MS = 1800, JAWS = { crack: 0.17, rise: 0.27, hit: 0.36, fall: 0.68 };
export const WALL_MS = 1500, WALL = { up: [0.03, 0.12, 0.21], ring: 0.34, sink: 0.68 };
export const GEODE_MS = 1900, GEODE = { up: 0.15, split: 0.23, heal: 0.36, close: 0.76 };

// ───────── the stones ─────────
interface Art { cv: HTMLCanvasElement; vein: HTMLCanvasElement; w: number; h: number }
const cache = new Map<string, Art>();
function make(key: string, w: number, h: number, paint: (px: (x: number, y: number, col: string) => void, ore: (x: number, y: number, col: string) => void) => void): Art {
  const hit = cache.get(key);
  if (hit) return hit;
  const mk = (): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cv = mk(), vein = mk(), a = cv.getContext('2d')!, b = vein.getContext('2d')!;
  paint((x, y, col) => { a.fillStyle = col; a.fillRect(x, y, 1, 1); }, (x, y, col) => { a.fillStyle = col; a.fillRect(x, y, 1, 1); b.fillStyle = GOLD[0]; b.fillRect(x, y, 1, 1); });
  const art = { cv, vein, w, h };
  cache.set(key, art);
  return art;
}
function inside(poly: P[], x: number, y: number): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) r = !r;
  }
  return r;
}
/** Faceted stone: every facet is one flat tone lit from the upper left; gold runs only where the seams meet a wandering vein. */
function facets(poly: P[], w: number, h: number, seed: number, size: number, gold: number, px: (x: number, y: number, c: string) => void, ore: (x: number, y: number, c: string) => void): void {
  const pts: { x: number; y: number; t: number }[] = [], nx = Math.ceil((w + size) / size) + 1;
  for (let gy = -1; gy * size < h + size; gy++) for (let gx = -1; gx < nx - 1; gx++) {
    const k = seed + gx * 31 + gy * 57, x = (gx + 0.15 + rnd(k) * 0.7) * size, y = (gy + 0.1 + rnd(k + 1) * 0.8) * size * 1.35;
    pts.push({ x, y, t: 1.1 + (x / w) * 1.7 + (y / h) * 0.8 + (rnd(k + 2) - 0.5) * 1.7 });
  }
  const has = (x: number, y: number): boolean => inside(poly, (x + 0.5) / w, (y + 0.5) / h);
  // one or two veins wander up through the stone, swelling into pockets and thinning to a hair
  const vein = (x: number, y: number, k: number): number => Math.abs(x - w * (k ? 0.74 : 0.36) - Math.sin(y * 0.09 + seed + k * 2) * w * 0.17 - Math.sin(y * 0.31 + seed * 2 + k) * 2.4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!has(x, y)) continue;
    let a = 1e9, b = 1e9, ia = 0, ib = 0;
    const cx = Math.floor(x / size) + 1, cy = Math.floor(y / (size * 1.35)) + 1;
    for (let gy = Math.max(0, cy - 1); gy <= cy + 1; gy++) for (let gx = Math.max(0, cx - 1); gx <= Math.min(nx - 1, cx + 1); gx++) { // only the neighbouring facets can be nearest
      const i = gy * nx + gx, q = pts[i];
      if (!q) continue;
      const d = Math.hypot(q.x - x, (q.y - y) * 0.74);
      if (d < a) { b = a; ib = ia; a = d; ia = i; } else if (d < b) { b = d; ib = i; }
    }
    const seam = b - a, id = Math.min(ia, ib) * 97 + Math.max(ia, ib);
    const v0 = vein(x, y, 0), v1 = w > 22 ? vein(x, y, 1) + 0.5 : 9, vv = Math.min(v0, v1), fat = 0.55 + 1.5 * Math.max(0, Math.sin(y * 0.23 + seed + (v0 < v1 ? 0 : 2))) * gold;
    if (vv < fat) { ore(x, y, vv < fat * 0.4 ? GOLD[1] : x % 2 && vv > fat * 0.8 ? GOLD[3] : GOLD[2]); continue; }
    if (vv < 5 && seam < 0.8 && rnd(id + seed) < gold) { ore(x, y, GOLD[vv < 3 ? 2 : 3]); continue; }  // side branches in the cracks
    let t = Math.round(pts[ia].t);
    if (seam < 0.9) t += 1;                                  // dry seams are cracks
    if (!has(x, y - 1) || !has(x - 1, y)) t = Math.min(t - 1, 1); // lit rim
    else if (!has(x + 1, y)) t = 4;
    px(x, y, STONE[Math.max(0, Math.min(4, t))]);
  }
}
const poly = (key: string, w: number, h: number, pts: P[], seed: number, size = 9, gold = 0.5): Art => make(key, w, h, (px, ore) => facets(pts, w, h, seed, size, gold, px, ore));

/** A leaning spike with a blunt broken tip. */
const spike = (i: number): Art => {
  i = ((i % 7) + 7) % 7;
  const h = [30, 46, 24, 58, 36, 20, 50][i], w = Math.round(h * 0.52 + 8);
  return poly('sp' + i, w, h, [[0, 1], [0.12, 0.62], [0.42, 0.3], [0.8, 0.02], [0.98, 0], [0.9, 0.34], [0.82, 0.66], [0.86, 1]], i * 19 + 5, 8, 0.55);
};
const boulder = (i: number): Art => {
  i = i % 6;
  const w = [20, 15, 24, 12, 18, 9][i], h = [17, 14, 19, 10, 13, 8][i], o = (k: number): number => rnd(i * 13 + k) * 0.13;
  return poly('bo' + i, w, h, [[0.02 + o(1), 0.6], [0.12 + o(2), 0.2], [0.42, o(3)], [0.78, 0.06 + o(4)], [1, 0.42 + o(5)], [0.92 - o(6), 0.86], [0.56, 1], [0.16, 0.95 - o(7)]], i * 23 + 2, 6, 0.5);
};
/** Rubble: small stones, nuggets of gold, splinters of amethyst. */
const PEBBLE = [['.hh.', 'hllb', 'lbbs', '.ss.'], ['.hl..', 'hllb.', 'lbbbs', '.bss.'], ['hl.', 'lbs', '.s.'], ['.g.', 'gGo', 'Goo', '.o.'], ['.v', 'Vv', 'Vp', 'pq', 'q.'], ['.gG.', 'gGGo', '.Goo']];
const PC: Record<string, string> = { h: STONE[0], l: STONE[1], b: STONE[2], s: STONE[3], g: GOLD[0], G: GOLD[1], o: GOLD[2], v: VIOLET[0], V: VIOLET[1], p: VIOLET[2], q: VIOLET[3] };
const pebble = (i: number): Art => { const m = PEBBLE[i % 6]; return make('pb' + (i % 6), 5, 5, px => m.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') px(x, y, PC[r[x]]); })); };

/** One amethyst: a six-sided prism with a cut point, leaning by `lean` px over its height. */
const crystal = (w: number, h: number, lean: number): Art => make(`cr${w},${h},${lean}`, w + Math.abs(lean), h, px => {
  const tip = Math.round(w * 0.9);
  for (let y = 0; y < h; y++) {
    const k = y / h, x0 = (lean > 0 ? lean : 0) - lean * k + (lean > 0 ? 0 : -lean * 0), half = y < tip ? Math.max(0.6, (y / tip) * (w / 2)) : w / 2, cx = (lean > 0 ? x0 : -lean * k) + w / 2;
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const q = (x - cx + half) / (half * 2);
      let t = q < 0.22 ? 1 : q < 0.5 ? 0 : q < 0.78 ? 2 : 3;
      if (y > tip && t === 0) t = 1; else if (y > tip && t === 1) t = 2;
      if (y === tip && t < 3) t = 0;                         // the lit edge under the point
      if (k > 0.8) t = Math.min(4, t + 1);
      px(x, y, VIOLET[t]);
    }
  }
});

const jaw = (): Art => poly('jaw', 50, 92, [[0, 1], [0.02, 0.62], [0.12, 0.34], [0.3, 0.12], [0.52, 0], [0.84, 0.03], [1, 0.13], [0.72, 0.19], [0.86, 0.33], [0.6, 0.38], [0.8, 0.53], [0.6, 0.6], [0.78, 0.74], [0.66, 0.82], [0.8, 1]], 77, 12, 0.6);
const ram = (): Art => poly('ram', 34, 64, [[0, 0.14], [0.3, 0.02], [0.62, 0], [0.84, 0.2], [1, 0.5], [0.84, 0.8], [0.6, 1], [0.26, 0.97], [0, 0.84], [0.16, 0.5]], 41, 10, 0.7);
const half = (): Art => poly('geo', 27, 70, [[1, 0], [0.62, 0.03], [0.3, 0.16], [0.08, 0.36], [0, 0.58], [0.06, 0.8], [0.2, 0.93], [0.3, 1], [1, 1], [0.8, 0.86], [1, 0.72], [0.82, 0.55], [1, 0.38], [0.86, 0.2]], 9, 11, 0.45);

/** A stone shield like his own: gold rim, cross of gold, amethyst at its heart. The point is buried in the floor. */
const tower = (h: number, bare = false): Art => make((bare ? 'tb' : 'tw') + h, Math.round(h * 0.7), h, (px, ore) => {
  const w = Math.round(h * 0.7), m = (w - 1) / 2, sh = h * 1.22;
  const wide = (y: number): number => { const k = y / sh; return k < 0 ? -1 : m * (k < 0.45 ? 1 : Math.sqrt(Math.max(0, 1 - ((k - 0.45) / 0.55) ** 2))); };
  const top = (x: number): number => Math.round(Math.abs(Math.abs(x - m) / m - 0.5) * -6 + 3 + (Math.abs(x - m) < 2 ? -3 : 0)); // two shallow scallops, a peak in the middle
  const has = (x: number, y: number, inset = 0): boolean => y - inset >= Math.max(0, top(x)) && Math.abs(x - m) + inset <= wide(y + inset);
  const body: P[] = [[0, 0], [1, 0], [1, 1], [0, 1]], cy = Math.round(h * 0.42), rim = Math.max(3, Math.round(h * 0.06));
  if (!bare) facets(body, w, h, h, 9, 0.3, (x, y, c) => { if (has(x, y)) px(x, y, c); }, (x, y, c) => { if (has(x, y)) ore(x, y, c); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!has(x, y)) continue;
    const edge = !has(x, y, rim), dx = Math.abs(x - m), dy = Math.abs(y - cy);
    if (edge) { const outer = !has(x, y, 1), in2 = has(x, y, rim - 1); ore(x, y, outer ? (x < m ? GOLD[1] : GOLD[2]) : in2 ? GOLD[3] : x < m || y < 5 ? GOLD[1] : GOLD[2]); continue; }
    const arm = Math.max(1.5, w * 0.06), v = dx <= arm + dy * 0.05 && dy < h * 0.36, z = dy <= arm + dx * 0.07 && dx < w * 0.36;
    if (v || z) ore(x, y, x - m < 0 && v || y < cy && z ? GOLD[1] : GOLD[2]);
    const g = dx + dy, G = w * 0.2;
    if (g <= G + 1.5) ore(x, y, GOLD[3]);
    if (g <= G) px(x, y, VIOLET[g < G * 0.35 ? 0 : x < m ? (y < cy ? 1 : 2) : y < cy ? 2 : 3]);
  }
});

/** Gold ore worked into an existing sheet of rock (the user's sheets): only stone pixels take it, dust does not. */
const oreSheets = new Map<HTMLImageElement, HTMLCanvasElement>();
export function oreSheet(img: HTMLImageElement, fw: number, amount = 1): CanvasImageSource | null {
  if (!img.complete || !img.naturalWidth) return null;
  const hit = oreSheets.get(img);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, cv.width, cv.height), H = cv.height;
  for (let y = 0; y < H; y++) for (let x = 0; x < cv.width; x++) {
    const i = (y * cv.width + x) * 4, r = d.data[i], b = d.data[i + 2], lum = r * 0.3 + d.data[i + 1] * 0.59 + b * 0.11;
    if (d.data[i + 3] < 120 || lum > 135 || lum < 30 || r - b > 42) continue;
    const X = (x % fw) - fw / 2, Y = H - y;
    // a few wandering veins climbing out of the ground, thick and thin
    const n = Math.sin(X * 0.33 + Math.sin(Y * 0.21) * 2.3 + Math.sin(X * 0.09 + Y * 0.05) * 3), thick = 0.16 + 0.13 * Math.sin(Y * 0.37 + X * 0.2);
    if (Math.abs(n) > thick * amount) continue;
    const col = lum > 95 ? [255, 216, 78] : lum > 62 ? [245, 168, 28] : [184, 105, 15];
    d.data[i] = col[0]; d.data[i + 1] = col[1]; d.data[i + 2] = col[2];
  }
  c.putImageData(d, 0, 0);
  oreSheets.set(img, cv);
  return cv;
}

// ───────── drawing ─────────
interface Put { up?: number; flip?: boolean; glow?: number; a?: number; air?: boolean }
/** `x` = centre, `y` = the floor (or the centre with `air`). `up` 0..1 = how far it has come out of the ground. */
function put(c: C, u: number, a: Art, x: number, y: number, o: Put = {}): void {
  const up = o.up ?? 1, al = o.a ?? 1, rows = o.air ? a.h : Math.min(a.h, Math.round(a.h * up));
  if (rows <= 0 || al <= 0) return;
  const top = o.air ? Math.round(y / u - a.h / 2) * u : y - Math.round(a.h * up) * u, left = Math.round(x / u - a.w / 2) * u;
  c.save();
  c.globalAlpha *= al;
  if (o.flip) { c.translate(left * 2 + a.w * u, 0); c.scale(-1, 1); }
  c.drawImage(a.cv, 0, 0, a.w, rows, left, top, a.w * u, rows * u);
  if (o.glow && o.glow > 0) { c.globalAlpha *= clamp(o.glow); c.drawImage(a.vein, 0, 0, a.w, rows, left, top, a.w * u, rows * u); }
  c.restore();
}
/** Stones thrown from a point: they arc, bounce once, lie on the floor and sink away. `t` in seconds. */
function rubble(c: C, u: number, x: number, y: number, ground: number, n: number, seed: number, t: number, o: { ang?: number; spread?: number; speed?: number; life?: number; big?: number } = {}): void {
  const life = o.life ?? 0.95;
  if (t <= 0 || t >= life) return;
  const { ang = -Math.PI / 2, spread = 2, speed = 95, big = 0.25 } = o, G = 330;
  for (let i = 0; i < n; i++) {
    const a = ang + (rnd(seed + i) - 0.5) * spread, v = speed * (0.45 + rnd(seed + i + 40) * 0.75), art = rnd(seed + i + 80) < big ? boulder(3 + ((i * 2) % 3)) : pebble(i);
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v, h0 = Math.max(0, (ground - y) / u), tl = (-vy < 0 && h0 === 0) ? 0 : (-vy + Math.sqrt(vy * vy + 2 * G * h0)) / G;
    let X = vx * t, Y = -h0 + vy * t + 0.5 * G * t * t;
    if (t > tl) { const b = t - tl, vb = (vy + G * tl) * 0.3, tb = (2 * vb) / G; X = vx * tl + vx * 0.4 * Math.min(b, tb); Y = b < tb ? -vb * b + 0.5 * G * b * b : 0; }
    const sink = clamp((t - life * 0.72) / (life * 0.28)), up = 1 - sink;
    const gx = x + X * u, gy = ground + Math.min(0, Y) * u;
    if (up > 0.1) put(c, u, art, gx, gy, { up });
  }
}
/** Soil thrown up: one rolling bank of puffs that spreads, then thins out into a dither. */
function dust(c: C, u: number, x: number, ground: number, w: number, q: number, seed: number): void {
  if (q <= 0 || q >= 1) return;
  const W = Math.round((w / u) * (0.35 + out(q) * 0.55)), H = (5 + 9 * out(q * 1.6)) * (1 - q * 0.55), X = Math.round(x / u);
  c.globalAlpha = 0.95 - q * 0.45;
  for (let i = -W; i <= W; i++) {
    const e = Math.sqrt(1 - (i / (W + 0.5)) ** 2), puff = Math.abs(Math.sin(i * 0.27 + seed)) * 0.55 + Math.abs(Math.sin(i * 0.11 + seed * 2)) * 0.45;
    const h = Math.round(H * e * (0.25 + 0.75 * puff));
    for (let y = 0; y < h; y++) {
      if (q > 0.4 && (i + y + 99) % 2 && (q > 0.7 || y > h * 0.5)) continue;
      c.fillStyle = y > h - 2 ? '#e0cdb0' : y > h * 0.45 ? '#bda383' : '#8f7660';
      c.fillRect((X + i) * u, ground - y * u, u, u);
    }
  }
  c.globalAlpha = 1;
}
/** The cross on his shield, struck in light: four tapered arms, violet at the edges. */
function cross(c: C, u: number, x: number, y: number, size: number, q: number): void {
  if (q <= 0 || q >= 1) return;
  const grow = out(q / 0.3), thin = 1 - inn((q - 0.25) / 0.75), L = size * grow;
  for (const [dx, dy, len] of [[1, 0, 1], [-1, 0, 1], [0, -1, 1.1], [0, 1, 0.75]]) for (let d = Math.round(L * 0.55 * (1 - thin)); d < L * len; d++) {
    const k = d / (L * len), w = Math.round((size * 0.2 * (1 - k) ** 0.7 + 1) * thin);
    for (let e = -w; e <= w; e++) {
      const s = Math.abs(e) / (w + 0.01);
      c.fillStyle = s > 0.8 && w > 2 ? VIOLET[2] : s > 0.5 ? GOLD[2] : s > 0.26 || k > 0.7 ? GOLD[1] : '#ffffff';
      c.fillRect(Math.round(x / u + dx * d + (dy ? e : 0)) * u, Math.round(y / u + dy * d + (dx ? e : 0)) * u, u, u);
    }
  }
}
function flash(c: C, q: number, col = '#fff3cf', a = 0.6): void { if (q < 0 || q >= 1) return; c.globalAlpha = a * (1 - q) ** 2; c.fillStyle = col; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = 1; }
/** A dim, warm evening behind the fighters so the gold is the brightest thing on the stage. */
function dusk(c: C, a: number): void { if (a <= 0) return; c.globalAlpha = a; c.fillStyle = '#25132f'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = 1; }
const gone = (p: number, from: number, len: number): number => 1 - smooth((p - from) / len);
const jolt = (p: number, from: number, len: number, u: number): number => (p > from && p < from + len ? (Math.floor(p * 160) % 2 ? u : -u) * 1 : 0);

// ───────── normal strike ─────────
export function drawBash(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  const { front: F, back: B, half: u, bb, ground } = s, down = gone(p, 0.55, 0.4);
  [-0.42, 0.05, 0.46, 0.78].forEach((d, i) => put(B, u, spike([4, 3, 1, 0][i]), bb.cx + d * bb.w + 6 * u, ground + u, { up: punch((p - i * 0.05) / 0.22) * down, flip: d < 0, glow: 1 - p * 2 }));
  dust(F, u, bb.cx, ground, bb.w, p / 0.8, 3);
  cross(F, u, bb.cx - bb.w * 0.15, bb.cy, 30, p / 0.6);
  rubble(F, u, bb.cx, ground - 4 * u, ground + u, 9, 11, p * 0.8, { life: 0.8, speed: 100, big: 0 });
  return true;
}

// ───────── SHIELD SLAM: the ram ─────────
let trail: number[] = [], brokeAt = 0, lastP = 1;
/** Where his shield is right now (the charge is a CSS transform, so this reads the live rect). */
function shieldAt(s: FxStage): P {
  const cv = document.getElementById('bPlayerCanvas');
  if (!cv) return [s.hb.cx, s.hb.cy];
  const r = cv.getBoundingClientRect(), l = s.front.canvas.getBoundingClientRect(), k = s.front.canvas.width / Math.max(1, l.width);
  return [(r.left - l.left + (27 / 32) * r.width) * k, (r.top - l.top + (22 / 32) * r.height) * k];
}
export function drawRam(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  const { front: F, back: B, half: u, bb, hb, ground } = s, K = RAM, T = (p * RAM_MS) / 1000, a = ram(), floor = ground + u;
  if (p < lastP) trail = []; // a new cast
  lastP = p;
  dusk(B, 0.4 * smooth(p / 0.12) * gone(p, 0.6, 0.25));
  if (p < K.hit) {
    const [sx, sy] = shieldAt(s), cx = sx + 9 * u, cy = Math.min(sy - 6 * u, floor - a.h * u * 0.5);
    if (p < K.form) {
      // the floor in front of him bursts and its boulders fly onto the shield, one clack after another
      const q = p / K.form;
      dust(F, u, cx, ground, 44 * u, q, 21);
      for (let i = 0; i < 11; i++) {
        const go = clamp((q - 0.05 - i * 0.045) / 0.42), e = inn(go), sd = i % 2 ? 1 : -1;
        const x0 = cx + (sd * (14 + rnd(i) * 30) + 8) * u, y0 = floor - 4 * u, tx = cx + (rnd(i + 5) - 0.5) * 18 * u, ty = cy + ((i / 10) - 0.5) * 46 * u;
        const lift = Math.sin(clamp(go * 1.15) * Math.PI) * 26 * u;
        if (go > 0) put(F, u, boulder(i), x0 + (tx - x0) * e, y0 + (ty - y0) * e - lift, { air: true, glow: go > 0.92 ? 1 : 0 });
      }
      if (q > 0.86) put(F, u, a, cx, cy, { air: true, glow: 1 });
    } else {
      // the charge: earth splits open in his wake
      if (!trail.length) trail.push(sx);
      while (sx - trail[trail.length - 1] > 13 * u) trail.push(trail[trail.length - 1] + 13 * u); // evenly spaced, whatever the frame rate
      for (let i = 0; i < 10; i++) {
        const y = cy + (rnd(i) - 0.5) * 60 * u, len = (14 + rnd(i + 7) * 38) * u * clamp((p - K.form) / 0.06);
        F.globalAlpha = 0.85; F.fillStyle = GOLD[i % 3]; F.fillRect(Math.round((cx - 12 * u - len) / u) * u, Math.round(y / u) * u, Math.round(len / u) * u, (i % 4 ? 1 : 2) * u); F.globalAlpha = 1;
      }
      put(F, u, a, cx, cy, { air: true, glow: 0.5 + 0.5 * Math.sin(p * 120) });
      put(F, u, crystal(8, 20, 0), cx + 5 * u, cy - 2 * u, { air: true });
    }
    brokeAt = cx;
  }
  // the furrow: spikes stand in the order he passed and fall in the same order
  trail.forEach((x, i) => {
    const born = K.form + (K.hit - K.form) * Math.sqrt(i / 14) + 0.01, dn = gone(p, 0.62 + i * 0.022, 0.14);
    put(B, u, spike(i * 3 + 1), x - 10 * u + jolt(p, 0.6 + i * 0.022, 0.05, u), floor, { up: punch((p - born) / 0.09) * dn * (0.55 + 0.45 * Math.min(1, i / 12)), glow: 1 - (p - born) * 5 });
    if (i % 2) put(F, u, spike(5), x - 4 * u, floor + 2 * u, { up: punch((p - born - 0.02) / 0.09) * dn * 0.8 });
    dust(F, u, x - 8 * u, ground, 20 * u, (p - born) / 0.16, i + 30);
  });
  if (p >= K.hit) {
    const q = p - K.hit, t = q * RAM_MS / 1000, x = Math.max(brokeAt, bb.cx - bb.w * 0.45);
    // a crown of ore is driven up behind the enemy
    [[-0.5, 4], [-0.2, 1], [0.12, 3], [0.42, 6], [0.72, 1], [0.98, 0]].forEach(([d, k], i) => put(B, u, spike(k), bb.cx + d * bb.w + 6 * u + jolt(p, 0.7, 0.06, u), floor, { up: punch((q - i * 0.012) / 0.08) * gone(p, 0.74 + i * 0.015, 0.16) * 1.15, flip: d < -0.1, glow: 1 - q * 4 }));
    [[-0.34, 8, 22, -7], [0.56, 9, 28, 8], [0.84, 6, 16, 7]].forEach(([d, w, h, l], i) => put(B, u, crystal(w, h, -l), bb.cx + d * bb.w, floor, { up: punch((q - 0.04 - i * 0.02) / 0.09) * gone(p, 0.76, 0.16) }));
    flash(F, q / 0.05);
    cross(F, u, bb.cx - bb.w * 0.12, bb.cy, 58, q / 0.24);
    dust(F, u, bb.cx, ground, bb.w * 1.5, q / 0.34, 60);
    // the ram bursts: big stones first, then the small
    for (let i = 0; i < 9; i++) {
      const an = -2.7 + (i / 8) * 2.5, v = 60 + rnd(i + 3) * 70, X = Math.cos(an) * v * t, Y = Math.sin(an) * v * t + 165 * t * t, y = bb.cy + ((i % 3) - 1) * 12 * u + Y * u;
      if (y < floor) put(F, u, boulder(i), x + X * u, y, { air: true });
    }
    rubble(F, u, x, bb.cy, floor, 20, 5, t, { spread: 5, speed: 120, life: 1 });
  }
  return T >= 0;
}

// ───────── EARTHSPLITTER: the jaws ─────────
const pillars = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/earthsplit.png`); // user's rocks (PATCH 87), now with ore
export function drawJaws(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  const { front: F, back: B, half: u, bb, hb, ground } = s, K = JAWS, floor = ground + u, T = (p * JAWS_MS) / 1000;
  const x0 = hb.cx + hb.w * 0.35, end = bb.cx + bb.w * 0.75, reach = x0 + (end - x0) * inn(p / K.crack) ** 0.8, shut = gone(p, 0.8, 0.14);
  dusk(B, 0.5 * smooth(p / 0.14) * gone(p, 0.72, 0.2));
  // the chasm: torn lips, dark walls, molten ore at the bottom, light standing over it
  const cols = Math.floor((reach - x0) / u);
  for (let i = 0; i < cols; i++) {
    const x = x0 + i * u, k = i / ((end - x0) / u), near = 1 - clamp(Math.abs(x - bb.cx) / (bb.w * 0.8)), age = clamp((reach - x) / (30 * u));
    const w = (1.5 + k * 2.5 + near * 4) * age * shut, zig = Math.round(Math.sin(i * 0.31) * 1.6 + (rnd(Math.floor(i / 3)) - 0.5) * 3), jag = Math.round(rnd(Math.floor(i / 2) + 90) * 1.6);
    const hw = Math.round(w), mid = floor + (zig + 2) * u;
    if (hw < 1) continue;
    F.fillStyle = STONE[0]; F.fillRect(Math.round(x), mid - (hw + 1 + jag) * u, u, (1 + jag) * u);
    F.fillStyle = '#2a1712'; F.fillRect(Math.round(x), mid - hw * u, u, hw * 2 * u);
    const hot = Math.round(hw * (0.7 + 0.25 * Math.sin(T * 14 + i * 0.4)));
    if (hot > 0) { F.fillStyle = GOLD[2]; F.fillRect(Math.round(x), mid - hot * u, u, hot * 2 * u); F.fillStyle = hot > 2 ? GOLD[0] : GOLD[1]; F.fillRect(Math.round(x), mid - Math.floor(hot / 2) * u, u, Math.max(1, hot) * u); }
    F.fillStyle = STONE[3]; F.fillRect(Math.round(x), mid + hw * u, u, u);
    const beam = (9 + 30 * near + 6 * Math.sin(i * 0.12 + T * 4) + 4 * Math.sin(i * 0.07 - T * 6)) * age * shut * smooth(i / 26);
    if (beam > 2) for (const [f, al] of [[1, 0.1], [0.72, 0.12], [0.46, 0.18], [0.24, 0.3]]) { B.globalAlpha = al; B.fillStyle = GOLD[1]; B.fillRect(Math.round(x), mid - Math.round(beam * f * 1.6) * u, u, Math.round(beam * f * 1.6) * u); }
    B.globalAlpha = 1;
  }
  // the tip throws stones as it runs
  for (let i = 0; i < 5; i++) { const at = K.crack * (0.45 + i * 0.13), x = x0 + (end - x0) * inn(at / K.crack) ** 0.8; rubble(F, u, x, floor, floor, 5, i * 9, ((p - at) * JAWS_MS) / 1000, { speed: 75, life: 0.7, spread: 1.6 }); }
  // the user's pillars stand up behind it, veined with ore
  const sheet = oreSheet(pillars, 64), f = p < 0.2 ? -1 : p < 0.23 ? 2 : p < 0.27 ? 3 : p < K.fall ? 5 : p < K.fall + 0.06 ? 6 : p < K.fall + 0.12 ? 7 : p < K.fall + 0.2 ? 8 : p < 0.96 ? 9 : -1;
  if (sheet && f >= 0) for (const d of [0.62, -0.62, 0]) if (d === 0 || (p > 0.25 && p < K.fall + 0.1)) { const X = Math.round((bb.cx + d * bb.w) / u) * u, dy = d ? 12 * u : 0; B.drawImage(sheet, f * 64, 0, 64, 64 - dy / u, X - 32 * u, floor - 64 * u + dy, 64 * u, 64 * u - dy); }
  // two slabs tear out of the floor, lean apart, and bite
  const a = jaw(), up = punch((p - K.crack) / 0.11), bite = inn((p - K.rise) / (K.hit - K.rise)), open = 34 * (1 - bite) - (p > K.hit && p < K.hit + 0.04 ? 3 : 0), fall = p - K.fall;
  const ty = Math.min(1, (bb.h / u + 26) / a.h), glow = p < K.hit ? 0.25 : 0.35 + 0.65 * Math.max(0, Math.sin((p - K.hit) * 34));
  if (up > 0 && fall < 0.16) for (const d of [-1, 1]) {
    const x = bb.cx + d * (bb.w * 0.3 + (a.w * 0.3 + open) * u) + jolt(p, K.fall - 0.04, 0.06, u);
    put(F, u, a, x, floor + 2 * u, { up: up * ty * (1 - smooth(fall / 0.16)), flip: d > 0, glow });
    put(F, u, crystal(9, 26, d * 7), x + d * 15 * u, floor + 2 * u, { up: punch((p - 0.23) / 0.09) * (1 - smooth(fall / 0.12)) });
    put(F, u, crystal(6, 15, d * 6), x + d * 23 * u, floor + 3 * u, { up: punch((p - 0.26) / 0.09) * (1 - smooth(fall / 0.1)) });
    dust(F, u, x, ground, 40 * u, (p - K.crack) / 0.17, 40 + d);
    dust(F, u, x, ground, 60 * u, fall / 0.26, 50 + d);
    for (let i = 0; i < 4; i++) rubble(F, u, x, floor - (1 - i / 4) * a.h * ty * u, floor, 5, i * 17 + d, ((fall - i * 0.03) * JAWS_MS) / 1000, { spread: 5, speed: 45, life: 0.55, big: 0.6 });
  } else if (fall >= 0.16) for (const d of [-1, 1]) dust(F, u, bb.cx + d * (bb.w * 0.3 + a.w * 0.5 * u), ground, 60 * u, fall / 0.26, 50 + d);
  if (p >= K.hit) {
    const q = p - K.hit, t = q * JAWS_MS / 1000;
    flash(F, q / 0.045);
    // sparks of ore are squeezed out where the teeth meet
    for (let i = 0; i < 22; i++) {
      const an = -Math.PI / 2 + (rnd(i + 50) - 0.5) * 1.5, k = clamp(q / 0.13), d = out(k) * (24 + rnd(i) * 46), len = (4 + rnd(i + 9) * 9) * (1 - k);
      for (let r = 0; r < len; r++) { F.fillStyle = r < 2 ? GOLD[0] : i % 4 ? GOLD[1] : VIOLET[1]; F.fillRect(Math.round((bb.cx / u) + Math.cos(an) * (d - r)) * u, Math.round((bb.top / u) + 6 + Math.sin(an) * (d - r) + k * k * 14) * u, u, u); }
    }
    rubble(F, u, bb.cx, bb.top, floor, 14, 71, t, { spread: 3, speed: 85, life: 0.9 });
  }
  return true;
}

// ───────── BULWARK: the phalanx ─────────
export function drawPhalanx(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  const { front: F, back: B, half: u, hb, ground } = s, K = WALL, floor = ground + 2 * u;
  dusk(B, 0.35 * smooth(p / 0.12) * gone(p, 0.75, 0.2));
  const sunk = smooth((p - K.sink) / 0.14);
  // back to front: the tallest stands furthest out, nearest the enemy
  const set: [number, number, number, C][] = [[58, 30, 0, B], [70, 62, 1, F], [82, 98, 2, F]];
  for (const [h, dx, i, c] of set) {
    const a = tower(h), x = hb.cx + dx * u, q = p - K.up[i], run = clamp((p - K.ring - i * 0.035) / 0.1);
    put(c, u, spike(i * 2 + 1), x + a.w * 0.52 * u, floor, { up: punch((q - 0.02) / 0.08) * 0.62 * (1 - sunk) });
    put(c, u, spike(i + 4), x - a.w * 0.5 * u, floor, { up: punch((q - 0.02) / 0.08) * 0.5 * (1 - sunk), flip: true });
    put(c, u, a, x, floor + jolt(p, K.sink - 0.03, 0.05, u) , { up: punch(q / 0.09) * (1 - sunk), glow: q > 0 && q < 0.1 ? 1 - q * 8 : Math.sin(run * Math.PI) });
    put(c, u, crystal(6, 14 + i * 3, 5), x + a.w * 0.36 * u, floor + u, { up: punch((q - 0.05) / 0.08) * (1 - sunk) });
    put(c, u, crystal(5, 10 + i * 2, -4), x - a.w * 0.4 * u, floor + u, { up: punch((q - 0.07) / 0.08) * (1 - sunk) });
    dust(F, u, x, ground, 46 * u, q / 0.2, i * 7);
    rubble(F, u, x, floor, floor, 9, i * 31, (q * WALL_MS) / 1000, { speed: 110, spread: 1.5, life: 0.85 });
    dust(F, u, x, ground, 40 * u, (p - K.sink) / 0.2, i * 7 + 3);
    // stone goes back to the floor, the gold of the rim and the cross flies into his shield
    const g = clamp((p - K.sink - 0.02 - (2 - i) * 0.025) / 0.17);
    if (g > 0 && g < 1) {
      const e = inn(g), k = 1 - e * 0.82, tx = hb.cx + hb.w * 0.32, ty = hb.cy + hb.h * 0.14, X = x + (tx - x) * e, Y = floor - a.h * 0.5 * u + (ty - floor + a.h * 0.5 * u) * e, W = Math.round(a.w * k) * u, H = Math.round(a.h * k) * u;
      F.globalAlpha = 0.95; F.drawImage(tower(h, true).cv, 0, 0, a.w, a.h, Math.round(X - W / 2), Math.round(Y - H / 2), W, H); F.globalAlpha = 1;
    }
  }
  cross(F, u, hb.cx + hb.w * 0.32, hb.cy + hb.h * 0.14, 20, (p - K.sink - 0.17) / 0.14);
  return true;
}

// ───────── BATTLE REST: the geode ─────────
export function drawGeode(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  const { front: F, back: B, half: u, hb, ground } = s, K = GEODE, T = (p * GEODE_MS) / 1000, a = half(), floor = ground + u, cx = hb.cx;
  const up = punch(p / K.up) * (1 - smooth((p - K.close - 0.08) / 0.14)), open = out((p - K.split) / (K.heal - K.split)) * (1 - smooth((p - K.close) / 0.1)), wide = Math.round(open * 31);
  dusk(B, 0.45 * smooth(p / 0.12) * gone(p, K.close, 0.2));
  if (open > 0) {
    // the hollow, and crystals growing out of it like a crown
    for (let y = 0; y < 62; y++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - ((62 - y) / 62) ** 2.4)) * (wide + 4)); B.fillStyle = y < 22 ? '#5b2f8f' : y < 42 ? '#43267a' : '#2e1a58'; B.fillRect(Math.round(cx / u - w) * u, floor - (62 - y) * u * up, w * 2 * u, u); }
    const grow = punch((p - K.split - 0.05) / 0.12) * clamp(open * 1.4) * (up > 1 ? 1 : up);
    [[-33, 8, 34, -12], [34, 8, 31, 12], [-26, 10, 50, -10], [28, 10, 46, 10], [-14, 9, 64, -8], [15, 10, 60, 8], [-4, 9, 74, -3], [5, 11, 80, 3]].forEach(([dx, w, h, l]) => put(B, u, crystal(w, h, l), cx + dx * u * (0.3 + 0.7 * open), floor, { up: grow }));
  }
  // the two shells
  for (const d of [-1, 1]) put(B, u, a, cx + d * (a.w * 0.5 + wide - (open ? 0 : 1)) * u + jolt(p, K.up, K.split - K.up, u), floor, { up, flip: d > 0, glow: p < K.split ? smooth((p - K.up) / 0.06) : 0.6 * (1 - open) + 0.3 });
  if (open > 0) {
    // warm light standing in the opening, turning slowly
    for (let i = 0; i < 14; i++) {
      const an = -Math.PI * (0.17 + 0.66 * (i + 0.5) / 14) + Math.sin(T * 0.9) * 0.08, L = (84 + 20 * Math.sin(i * 2.1 + T * 3)) * open;
      for (let d = 30; d < L; d++) { const k = d / L, w = Math.max(1, Math.round((1 + d * 0.085) * (1 - k * 0.3))); B.globalAlpha = (1 - k) * 0.42 * open; B.fillStyle = i % 3 ? GOLD[1] : VIOLET[1]; B.fillRect(Math.round(cx / u + Math.cos(an) * d - w / 2) * u, Math.round(floor / u - 26 + Math.sin(an) * d) * u, w * u, u); }
    }
    B.globalAlpha = 1;
  }
  if (p > K.up * 0.8 && open < 0.3 && p < K.heal) { // gold light leaks out of the seam before it gives way
    const q = clamp((p - K.up * 0.8) / 0.09);
    for (let y = 0; y < 70 * q; y++) { const x = Math.round(cx / u + Math.sin(y * 0.6) * 1.6); B.fillStyle = GOLD[0]; B.fillRect((x - 1) * u, floor - (72 - y) * u, 2 * u, u); }
  }
  dust(F, u, cx, ground, 60 * u, p / 0.24, 5);
  rubble(F, u, cx - 26 * u, floor, floor, 7, 3, T, { ang: -2, speed: 85, spread: 1, life: 0.8 });
  rubble(F, u, cx + 26 * u, floor, floor, 7, 8, T, { ang: -1.1, speed: 85, spread: 1, life: 0.8 });
  // small stones and crystals at his feet
  [[-33, 5], [35, 2], [-24, 1]].forEach(([dx, k], i) => put(F, u, boulder(k), cx + dx * u, floor + 3 * u, { up: punch((p - 0.06 - i * 0.03) / 0.1) * (1 - smooth((p - K.close - 0.04) / 0.12)), glow: Math.sin(T * 4 + i) * 0.6 }));
  put(F, u, crystal(5, 13, -4), cx + 24 * u, floor + 3 * u, { up: punch((p - 0.2) / 0.1) * (1 - smooth((p - K.close) / 0.12)) });
  put(F, u, crystal(6, 17, 5), cx - 26 * u, floor + 3 * u, { up: punch((p - 0.23) / 0.1) * (1 - smooth((p - K.close) / 0.12)) });
  // the heal: a ring of light passes over the floor, and the earth's gold rises along him
  const w = clamp((p - K.heal) / 0.2);
  if (p >= K.heal && w < 1) for (let i = 0; i < 100; i++) {
    const an = (i / 100) * 6.283, R = 14 + out(w) * 62, c = Math.sin(an) > 0 ? F : B;
    c.globalAlpha = 1 - w * w; c.fillStyle = i % 5 ? GOLD[w < 0.4 ? 0 : 1] : VIOLET[1];
    c.fillRect(Math.round(cx / u + Math.cos(an) * R) * u, Math.round(floor / u + Math.sin(an) * R * 0.17) * u, 2 * u, u);
  }
  F.globalAlpha = B.globalAlpha = 1;
  if (p >= K.heal - 0.04 && p < K.close + 0.06) for (let i = 0; i < 12; i++) {
    // stones lifted by the light, hovering either side of him, never over his face
    const sd = i % 2 ? 1 : -1, q = ((p - K.heal + 0.04) * 2.1 + rnd(i) * 0.9) % 1, x = cx + sd * (19 + rnd(i + 4) * 17 + Math.sin(T * 3 + i) * 2) * u;
    if (T * 1 > 0 && (p - K.heal + 0.04) * 2.1 > rnd(i) * 0.5) put(F, u, pebble([3, 4, 5, 3][i % 4]), x, floor - q * 62 * u, { air: true, a: q > 0.85 && Math.floor(T * 24) % 2 ? 0 : 1 });
  }
  return true;
}

/** Ore torn out of the floor round his fallen colossus (ULT). `q` = time since the impact, `end` = when it crumbles (fractions). */
export function oreCrown(s: FxStage, x: number, q: number, end: number, sec: number): void {
  const { front: F, back: B, half: u, ground } = s, floor = ground + u, down = (i: number): number => gone(q, end + i * 0.012, 0.1);
  [[-52, 1, 0], [-38, 3, 1], [44, 6, 1], [58, 1, 2], [70, 4, 3]].forEach(([d, k, i]) => put(B, u, spike(k), x + d * u, floor, { up: punch((q - i * 0.012) / 0.06) * down(i), flip: d < 0, glow: 1 - q * 9 }));
  [[-40, 0, 0], [-28, 2, 1], [32, 4, 1], [42, 2, 2], [-52, 5, 2], [54, 5, 3]].forEach(([d, k, i]) => put(F, u, spike(k), x + d * u + jolt(q, end - 0.03, 0.03, u), floor + 2 * u, { up: punch((q - 0.01 - i * 0.012) / 0.06) * down(i), flip: d < 0, glow: 1 - q * 9 }));
  [[-33, 8, 24, -8], [37, 9, 28, 8], [47, 6, 15, 7]].forEach(([d, w, h, l], i) => put(F, u, crystal(w, h, l), x + d * u, floor + 2 * u, { up: punch((q - 0.03 - i * 0.012) / 0.06) * down(i) }));
  dust(F, u, x, ground, 90 * u, q / 0.16, 4);
  rubble(F, u, x, floor, floor, 26, 90, q * sec, { spread: 2.5, speed: 150, life: 1.1 });
}

/** Build every stone behind the loading screen, so no skill hitches the first time it fires. */
export function warmGoldEarth(): void {
  for (let i = 0; i < 7; i++) { spike(i); boulder(i); pebble(i); }
  const mk = (): C => { const c = document.createElement('canvas'); c.width = 240; c.height = 120; return c.getContext('2d')!; };
  const box = (cx: number): FxStage['hb'] => ({ cx, cy: 80, w: 30, h: 60, top: 50, bottom: 110 });
  const s: FxStage = { front: mk(), back: mk(), half: 1, hb: box(40), bb: box(190), ground: 110 };
  for (const draw of [drawBash, drawRam, drawJaws, drawPhalanx, drawGeode]) for (const p of [0.1, 0.25, 0.4, 0.6]) draw(p, s);
  oreCrown(s, 120, 0.1, 0.3, 2.7);
}
