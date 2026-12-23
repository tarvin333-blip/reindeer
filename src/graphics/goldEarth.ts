/**
 * The Vanguard's earth (PATCH 216 idea, PATCH 217 art; user: "stone, soil and gold, with purple to match his clothes",
 * then "it still looks written by code"). Every stone, crystal, shield and blast is an illustrated sprite from
 * vanguard_earth.webp (frame boxes: earthAtlas.ts); code only times, moves and layers them. One idea per move:
 *   strike        ore bursts out of the floor behind the enemy under a cross of light
 *   Shield Slam   boulders fly onto his shield, he ploughs the floor open and the ram bursts on the enemy
 *   Earthsplitter a chasm of molten gold runs to the enemy, two fangs of rock bite shut and collapse
 *   Bulwark       three stone shields stand up, shatter, and their golden crosses return to his own shield
 *   Battle Rest   a geode splits open behind him, its amethyst light heals him, then it closes
 * 1 art px = half a hero pixel. The user rule stays: no dark outlines, his face stays visible.
 */
import { sharedImage } from './assetLoader';
import type { FxStage } from './classFx';
import { EARTH } from './earthAtlas';

type C = CanvasRenderingContext2D;
type P = [number, number];
type Name = keyof typeof EARTH;
export const EARTH_PATH = `${import.meta.env.BASE_URL}assets/vfx/vanguard_earth.webp`;
const img = sharedImage(EARTH_PATH);
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const out = (v: number): number => 1 - (1 - clamp(v)) ** 3;
const inn = (v: number): number => clamp(v) ** 3;
const smooth = (v: number): number => { v = clamp(v); return v * v * (3 - 2 * v); };
/** Rises past its height, then settles: weight. */
const punch = (v: number): number => (v <= 0 ? 0 : v < 0.6 ? 1.1 * out(v / 0.6) : 1.1 - 0.1 * smooth((v - 0.6) / 0.4));
const rnd = (i: number): number => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };

const GOLD = ['#fff6c8', '#ffd84e', '#f5a81c', '#b8690f'];
const VIOLET = ['#f6e2ff', '#d3a4f7', '#a068dd', '#6f42b4', '#452a7d'];

export const RAM_MS = 1500, RAM = { form: 0.2, hit: 0.36 };
export const JAWS_MS = 1900, JAWS = { crack: 0.17, rise: 0.27, hit: 0.36, fall: 0.64 };
export const WALL_MS = 1600, WALL = { up: [0.03, 0.12, 0.21], ring: 0.34, sink: 0.62 };
export const GEODE_MS = 1900, GEODE = { up: 0.15, split: 0.2, heal: 0.36, close: 0.76 };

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
export type Spr = readonly [number, number, number, number];
/** One frame of the atlas; `i` wraps for loose stones, clamps for animations (see `at`). */
export const spr = (n: Name, i = 0): Spr => { const l = EARTH[n] as readonly Spr[]; return l[((i % l.length) + l.length) % l.length]; };
/** Animation frame at progress 0..1. */
const at = (n: Name, q: number, from = 0, to = EARTH[n].length - 1): Spr => spr(n, Math.min(to, from + Math.floor(clamp(q) * (to - from + 1))));
export const earthReady = (): boolean => img.complete && img.naturalWidth > 0;
export const earthImage = img;

/** The gold of every sprite on its own, in white heat: laid over a stone, its veins light up. */
let veins: HTMLCanvasElement | null = null;
function veinSheet(): HTMLCanvasElement {
  if (veins) return veins;
  veins = document.createElement('canvas');
  veins.width = img.naturalWidth; veins.height = img.naturalHeight;
  const c = veins.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, veins.width, veins.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    if (a[i] > 165 && a[i] - a[i + 2] > 85) { a[i] = 255; a[i + 1] = 246; a[i + 2] = 200; } else a[i + 3] = 0;
  }
  c.putImageData(d, 0, 0);
  return veins;
}
interface Put { up?: number; flip?: boolean; glow?: number; a?: number; air?: boolean }
/** `x` = centre, `y` = the floor (or the centre with `air`). `up` 0..1 = how far it has come out of the ground. */
function put(c: C, u: number, [sx, sy, w, h]: Spr, x: number, y: number, o: Put = {}): void {
  const up = o.up ?? 1, al = o.a ?? 1, rows = o.air ? h : Math.min(h, Math.round(h * up));
  if (rows <= 0 || al <= 0) return;
  const top = o.air ? Math.round(y / u - h / 2) * u : y - Math.round(h * up) * u, left = Math.round(x / u - w / 2) * u;
  c.save();
  c.imageSmoothingEnabled = false;
  c.globalAlpha *= al;
  if (o.flip) { c.translate(left * 2 + w * u, 0); c.scale(-1, 1); }
  c.drawImage(img, sx, sy, w, rows, left, top, w * u, rows * u);
  if (o.glow && o.glow > 0) { c.globalAlpha *= clamp(o.glow); c.drawImage(veinSheet(), sx, sy, w, rows, left, top, w * u, rows * u); }
  c.restore();
}
/** Loose pieces: mostly pebbles, some nuggets and amethyst, a few real boulders. */
const loose = (k: number, big: number): Spr => { const r = rnd(k); return r < big ? spr('boulder', k) : r < big + 0.07 ? spr('nugget', k) : r < big + 0.34 ? spr('shard', k) : spr('pebble', k); };
/** Stones thrown from a point: they arc, bounce once, lie on the floor and sink away. `t` in seconds. */
function rubble(c: C, u: number, x: number, y: number, ground: number, n: number, seed: number, t: number, o: { ang?: number; spread?: number; speed?: number; life?: number; big?: number } = {}): void {
  const life = o.life ?? 0.95;
  if (t <= 0 || t >= life) return;
  const { ang = -Math.PI / 2, spread = 2, speed = 95, big = 0.15 } = o, G = 330;
  for (let i = 0; i < n; i++) {
    const a = ang + (rnd(seed + i) - 0.5) * spread, v = speed * (0.45 + rnd(seed + i + 40) * 0.75);
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v, h0 = Math.max(0, (ground - y) / u), tl = (-vy < 0 && h0 === 0) ? 0 : (-vy + Math.sqrt(vy * vy + 2 * G * h0)) / G;
    let X = vx * t, Y = -h0 + vy * t + 0.5 * G * t * t;
    if (t > tl) { const b = t - tl, vb = (vy + G * tl) * 0.3, tb = (2 * vb) / G; X = vx * tl + vx * 0.4 * Math.min(b, tb); Y = b < tb ? -vb * b + 0.5 * G * b * b : 0; }
    const up = 1 - clamp((t - life * 0.72) / (life * 0.28));
    if (up > 0.1) put(c, u, loose(seed + i + 80, big), x + X * u, ground + Math.min(0, Y) * u, { up });
  }
}
/** Soil thrown up: billows that break into puffs. Narrow ones start late, wide ones are two clouds side by side. */
function dust(c: C, u: number, x: number, ground: number, w: number, q: number, seed: number): void {
  if (q <= 0 || q >= 1) return;
  const W = w / u, flip = seed % 2 > 0, y = ground + 2 * u;
  if (W < 34) { put(c, u, at('cloud', q, 5), x, y, { flip }); return; }
  if (W < 56) { put(c, u, at('cloud', q, 2), x, y, { flip }); return; }
  for (const d of [-1, 1]) put(c, u, at('cloud', q), x + d * (12 + out(q) * W * 0.32) * u, y, { flip: d > 0 });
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

/** The crown of spikes cracks, loses its light and goes back into the floor. */
const fallen = (d: number): Spr => (d > 0 ? at('crown', d * 1.6, 1) : spr('crown', 0));
const sink = (d: number): number => 1 - smooth((d - 0.4) / 0.6);

// ───────── normal strike ─────────
export function drawBash(p: number, s: FxStage | null): boolean {
  if (!s || !earthReady()) return false;
  const { front: F, back: B, half: u, bb, ground } = s, floor = ground + u, d = clamp((p - 0.5) / 0.42);
  if (d < 1) put(B, u, fallen(d), bb.cx + 4 * u, floor, { up: punch(p / 0.2) * sink(d), glow: 1 - p * 3 });
  dust(F, u, bb.cx, ground, 40 * u, p / 0.75, 3);
  if (p < 0.62) put(F, u, at('bash', p / 0.62), bb.cx - bb.w * 0.2, bb.cy, { air: true });
  rubble(F, u, bb.cx, ground - 4 * u, floor, 8, 11, p * 0.8, { life: 0.8, speed: 100, big: 0 });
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
  if (!s || !earthReady()) return false;
  const { front: F, back: B, half: u, bb, ground } = s, K = RAM, wall = spr('ram', 0), floor = ground + u;
  if (p < lastP) trail = []; // a new cast
  lastP = p;
  dusk(B, 0.4 * smooth(p / 0.12) * gone(p, 0.6, 0.25));
  if (p < K.hit) {
    const [sx, sy] = shieldAt(s), cx = Math.min(sx + 24 * u, bb.cx - bb.w * 0.3), cy = Math.min(sy - 4 * u, floor - wall[3] * u * 0.5);
    if (p < K.form) {
      // the floor in front of him bursts and its boulders fly onto the shield, one clack after another
      const q = p / K.form;
      dust(F, u, cx, ground, 44 * u, q, 21);
      for (let i = 0; i < 12; i++) {
        const go = clamp((q - 0.05 - i * 0.04) / 0.42), e = inn(go), sd = i % 2 ? 1 : -1;
        const x0 = cx + (sd * (14 + rnd(i) * 30) + 8) * u, y0 = floor - 4 * u, tx = cx + (((i * 5) % 3) - 1.2) * 11 * u, ty = cy + ((i / 11) - 0.5) * 44 * u;
        const lift = Math.sin(clamp(go * 1.15) * Math.PI) * 26 * u;
        if (go > 0) put(F, u, spr('boulder', i), x0 + (tx - x0) * e, y0 + (ty - y0) * e - lift, { air: true, glow: go > 0.92 ? 0.8 : 0 });
      }
      if (q > 0.84) put(F, u, wall, cx, cy, { air: true, glow: 1 });
    } else {
      // the charge: earth splits open in his wake
      if (!trail.length) trail.push(sx);
      while (sx - trail[trail.length - 1] > 17 * u) trail.push(trail[trail.length - 1] + 17 * u); // evenly spaced, whatever the frame rate
      put(F, u, spr('ram', Math.floor(p * 90) % 2), cx, cy, { air: true, glow: 0.18 + 0.18 * Math.sin(p * 120) });
    }
    brokeAt = cx;
  }
  // the furrow: spikes stand in the order he passed and fall in the same order
  trail.forEach((x, i) => {
    const born = K.form + (K.hit - K.form) * Math.sqrt(i / 11) + 0.01, dn = gone(p, 0.62 + i * 0.024, 0.14), up = punch((p - born) / 0.09) * dn;
    put(B, u, spr('spike', [0, 2, 3, 1, 5, 4, 7][i % 7]), x - 10 * u + jolt(p, 0.6 + i * 0.024, 0.05, u), floor, { up: up * (0.6 + 0.4 * Math.min(1, i / 8)), glow: 1 - (p - born) * 5 });
    if (i % 2) put(F, u, spr(i % 4 === 1 ? 'ore' : 'boulder', i), x - 4 * u, floor + 3 * u, { up });
    dust(B, u, x - 8 * u, ground, 20 * u, (p - born) / 0.2, i + 30); // behind him while he runs
    dust(F, u, x - 8 * u, ground, 20 * u, (p - 0.62 - i * 0.024) / 0.2, i + 31);
  });
  if (p >= K.hit) {
    const q = p - K.hit, t = q * RAM_MS / 1000, x = Math.max(brokeAt, bb.cx - bb.w * 0.45), d = clamp((p - 0.7) / 0.22);
    // a crown of ore is driven up behind the enemy, and collapses
    if (d < 1) put(B, u, fallen(d), bb.cx + 6 * u + jolt(p, 0.66, 0.05, u), floor, { up: punch(q / 0.09) * sink(d), glow: 1 - q * 5 });
    flash(F, q / 0.05);
    dust(F, u, bb.cx, ground, bb.w * 1.3, q / 0.36, 60);
    if (q < 0.2) put(F, u, at('ram', q / 0.2, 3), x, floor - wall[3] * u * 0.5, { air: true });
    if (q < 0.26) put(F, u, at('hit', q / 0.26, 0), bb.cx - bb.w * 0.12, bb.cy, { air: true });
    for (let i = 0; i < 5; i++) {
      const an = -2.9 + (i / 4) * 2.7, v = 125 + rnd(i + 3) * 60, X = Math.cos(an) * v * t, Y = Math.sin(an) * v * t + 165 * t * t, y = bb.cy + ((i % 3) - 1) * 12 * u + Y * u;
      if (y < floor) put(F, u, spr('boulder', i), x + X * u, y, { air: true });
    }
    rubble(F, u, x, bb.cy, floor, 12, 5, t, { spread: 5, speed: 150, life: 1, big: 0 });
  }
  return true;
}

// ───────── EARTHSPLITTER: the jaws ─────────
export function drawJaws(p: number, s: FxStage | null): boolean {
  if (!s || !earthReady()) return false;
  const { front: F, back: B, half: u, bb, hb, ground } = s, K = JAWS, floor = ground + u, line = ground - u, T = (p * JAWS_MS) / 1000;
  const x0 = hb.cx + hb.w * 0.3, end = bb.cx + bb.w * 0.8, reach = x0 + (end - x0) * inn(p / K.crack) ** 0.8, shut = gone(p, 0.84, 0.12);
  dusk(B, 0.5 * smooth(p / 0.14) * gone(p, 0.74, 0.2));
  // the chasm tears open from his feet to the enemy: far lip behind the fighters, near lip in front, its fire stands over it
  const [fx, fy, fw, fh] = spr('fissure'), n = Math.floor((reach - x0) / u), len = (end - x0) / u, mid = 33;
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + i * u), sx = fx + Math.min(fw - 1, Math.floor(18 + (i / len) * (fw - 18))), age = clamp((reach - x) / (22 * u)) * shut, near = 1 - clamp(Math.abs(x - bb.cx) / (bb.w * 0.9));
    const a = Math.round(mid * age), b = Math.round((fh - mid) * age);
    if (a > 0) B.drawImage(img, sx, fy + mid - a, 1, a, x, line - a * u, u, a * u);
    if (b > 0) F.drawImage(img, sx, fy + mid, 1, b, x, line, u, b * u);
    const beam = (8 + 34 * near + 6 * Math.sin(i * 0.12 + T * 4) + 4 * Math.sin(i * 0.07 - T * 6)) * age * smooth(i / 40);
    if (beam > 2) for (const [f, al] of [[1, 0.1], [0.62, 0.14], [0.3, 0.22]]) { B.globalAlpha = al; B.fillStyle = GOLD[1]; B.fillRect(x, floor - Math.round(beam * f * 1.6) * u, u, Math.round(beam * f * 1.6) * u); }
    B.globalAlpha = 1;
  }
  // the tip throws stones as it runs
  for (let i = 0; i < 5; i++) { const w = K.crack * (0.45 + i * 0.13), x = x0 + (end - x0) * inn(w / K.crack) ** 0.8; rubble(F, u, x, floor, floor, 5, i * 9, ((p - w) * JAWS_MS) / 1000, { speed: 75, life: 0.7, spread: 1.6 }); dust(F, u, x, ground, 20 * u, (p - w) / 0.16, i); }
  // two fangs tear out of the floor, lean apart, bite, and collapse
  const up = punch((p - K.crack) / 0.11), bite = inn((p - K.rise) / (K.hit - K.rise)), open = 30 * (1 - bite) - (p > K.hit && p < K.hit + 0.04 ? 4 : 0), fall = (p - K.fall) / 0.26;
  const glow = p < K.hit ? 0.2 : 0.75 * Math.max(0, Math.sin((p - K.hit) * 34)) * gone(p, K.fall - 0.1, 0.1);
  if (up > 0 && fall < 1.25) for (const d of [-1, 1]) {
    const x = bb.cx + d * (bb.w * 0.34 + (26 + open) * u) + jolt(p, K.fall - 0.04, 0.06, u), art = fall > 0 ? at('jaw', fall, 1) : spr('jaw', 0);
    // the far fang stands behind the enemy, the near one in front of its edge
    put(d > 0 ? B : F, u, art, x, floor + 3 * u, { up: up * (1 - smooth(fall - 1) * 4), flip: d > 0, glow });
    dust(F, u, x, ground, 60 * u, (p - K.crack) / 0.2, 40 + d);
    dust(F, u, x, ground, 60 * u, (fall - 0.45) / 0.95, 50 + d);
  }
  if (p >= K.hit) {
    const q = p - K.hit;
    flash(F, q / 0.045);
    if (q < 0.17) put(F, u, at('hit', q / 0.17), bb.cx, bb.cy - 6 * u, { air: true });
    rubble(F, u, bb.cx, bb.top, floor, 14, 71, (q * JAWS_MS) / 1000, { spread: 3, speed: 85, life: 0.9 });
  }
  return true;
}

// ───────── BULWARK: the phalanx ─────────
export function drawPhalanx(p: number, s: FxStage | null): boolean {
  if (!s || !earthReady()) return false;
  const { front: F, back: B, half: u, hb, ground } = s, K = WALL, floor = ground + 3 * u;
  dusk(B, 0.35 * smooth(p / 0.12) * gone(p, 0.75, 0.2));
  // back to front: each one a step nearer to the enemy, the last stands in front of the others
  const tx = hb.cx + hb.w * 0.32, ty = hb.cy + hb.h * 0.14, set: [number, number, C][] = [[42, 0, B], [77, 1, F], [112, 2, F]];
  for (const [dx, i, c] of set) {
    const x = hb.cx + dx * u, q = p - K.up[i], run = clamp((p - K.ring - i * 0.035) / 0.1), d = clamp((p - K.sink - (2 - i) * 0.025) / 0.24);
    if (q <= 0) continue;
    const deep = 6 - i * 3; // the far ones are sunk deeper, so the row climbs towards the enemy
    if (d < 0.5) put(c, u, d > 0 ? at('tower', d / 0.5, 1, 6) : spr('tower', 0), x, floor + deep * u + jolt(p, K.sink - 0.04, 0.05, u), { up: punch(q / 0.09), glow: q < 0.1 ? 1 - q * 8 : Math.sin(run * Math.PI) });
    const foot = punch((q - 0.05) / 0.08) * (1 - smooth((d - 0.5) * 2));
    put(c, u, spr('ore', i), x + 30 * u, floor + u, { up: foot });
    put(c, u, spr('boulder', i + 4), x - 32 * u, floor + u, { up: foot });
    dust(F, u, x, ground, 60 * u, q / 0.24, i * 7);
    rubble(F, u, x, floor, floor, 7, i * 31, (q * WALL_MS) / 1000, { speed: 110, spread: 1.5, life: 0.85 });
    // the stone falls, the golden cross stays in the air and flies into his shield
    const g = clamp((p - K.sink - (2 - i) * 0.025 - 0.12) / 0.17), cr = spr('cross');
    if (d >= 0.5 && g < 1) {
      const e = inn(g), k = 1 - e * 0.7, y0 = floor + (deep - 36) * u, X = x + (tx - x) * e, Y = y0 + (ty - y0) * e - Math.sin(g * Math.PI) * 10 * u, W = Math.round(cr[2] * k) * u, H = Math.round(cr[3] * k) * u;
      F.imageSmoothingEnabled = false;
      F.drawImage(img, cr[0], cr[1], cr[2], cr[3], Math.round(X - W / 2), Math.round(Y - H / 2), W, H);
    }
    cross(F, u, tx, ty, 13 + i * 3, (p - K.sink - 0.28 - (2 - i) * 0.025) / 0.09);
  }
  return true;
}

// ───────── BATTLE REST: the geode ─────────
export function drawGeode(p: number, s: FxStage | null): boolean {
  if (!s || !earthReady()) return false;
  const { front: F, back: B, half: u, hb, ground } = s, K = GEODE, T = (p * GEODE_MS) / 1000, floor = ground + 2 * u, deep = 12 * u, cx = hb.cx;
  const up = punch(p / K.up) * (1 - smooth((p - K.close - 0.1) / 0.13)), open = out((p - K.split) / (K.heal - K.split)) * (1 - smooth((p - K.close) / 0.1));
  dusk(B, 0.45 * smooth(p / 0.12) * gone(p, K.close, 0.2));
  if (open > 0.3) {
    // warm light standing over the opening, turning slowly
    for (let i = 0; i < 12; i++) {
      const an = -Math.PI * (0.17 + 0.66 * (i + 0.5) / 12) + Math.sin(T * 0.9) * 0.08, L = (96 + 20 * Math.sin(i * 2.1 + T * 3)) * open;
      for (let d = 40; d < L; d++) { const k = d / L, w = Math.max(1, Math.round((1 + d * 0.085) * (1 - k * 0.3))); B.globalAlpha = (1 - k) * 0.42 * open; B.fillStyle = i % 3 ? GOLD[1] : VIOLET[1]; B.fillRect(Math.round(cx / u + Math.cos(an) * d - w / 2) * u, Math.round(floor / u - 26 + Math.sin(an) * d) * u, w * u, u); }
    }
    B.globalAlpha = 1;
  }
  const f = p < K.up ? spr('geode', 0) : p < K.heal ? at('geode', (p - K.up) / (K.heal - K.up)) : p < K.close ? spr('glow', Math.floor(T * 9)) : at('geode', 1 - (p - K.close) / 0.12);
  B.save(); B.beginPath(); B.rect(0, 0, B.canvas.width, floor); B.clip(); // its foot stays in the ground
  put(B, u, f, cx, floor + deep, { up, glow: p < K.split ? smooth((p - K.up) / 0.04) * 0.7 : 0 });
  B.restore();
  dust(B, u, cx, ground, 60 * u, p / 0.26, 5); // behind him: his face stays clear
  dust(B, u, cx, ground, 60 * u, (p - K.close - 0.06) / 0.2, 6);
  rubble(F, u, cx - 26 * u, floor, floor, 6, 3, T, { ang: -2, speed: 85, spread: 1, life: 0.8 });
  rubble(F, u, cx + 26 * u, floor, floor, 6, 8, T, { ang: -1.1, speed: 85, spread: 1, life: 0.8 });
  // small stones and crystals at his feet
  ([[-37, 'ore', 0], [38, 'ore', 1], [-24, 'nugget', 1], [27, 'boulder', 3]] as [number, Name, number][]).forEach(([dx, n, k], i) => put(F, u, spr(n, k), cx + dx * u, floor + 3 * u, { up: punch((p - 0.06 - i * 0.03) / 0.1) * (1 - smooth((p - K.close - 0.04) / 0.12)) }));
  // the heal: a ring of light passes over the floor, and the earth's gold rises along him
  const w = clamp((p - K.heal) / 0.2);
  if (p >= K.heal && w < 1) for (let i = 0; i < 100; i++) {
    const an = (i / 100) * 6.283, R = 14 + out(w) * 62, c = Math.sin(an) > 0 ? F : B;
    c.globalAlpha = 1 - w * w; c.fillStyle = i % 5 ? GOLD[w < 0.4 ? 0 : 1] : VIOLET[1];
    c.fillRect(Math.round(cx / u + Math.cos(an) * R) * u, Math.round(floor / u + Math.sin(an) * R * 0.17) * u, 2 * u, u);
  }
  F.globalAlpha = B.globalAlpha = 1;
  if (p >= K.heal - 0.04 && p < K.close + 0.06) for (let i = 0; i < 10; i++) {
    // stones lifted by the light, hovering either side of him, never over his face
    const sd = i % 2 ? 1 : -1, q = ((p - K.heal + 0.04) * 2.1 + rnd(i) * 0.9) % 1, x = cx + sd * (24 + rnd(i + 4) * 17 + Math.sin(T * 3 + i) * 2) * u;
    if ((p - K.heal + 0.04) * 2.1 > rnd(i) * 0.5) put(F, u, spr(i % 3 ? 'shard' : 'pebble', i), x, floor - q * 62 * u, { air: true, a: q > 0.85 && Math.floor(T * 24) % 2 ? 0 : 1 });
  }
  return true;
}

/** Ore torn out of the floor round his fallen colossus (ULT). `q` = time since the impact, `end` = when it crumbles (fractions). */
export function oreCrown(s: FxStage, x: number, q: number, end: number, sec: number): void {
  if (!earthReady()) return;
  const { front: F, back: B, half: u, ground } = s, floor = ground + u, down = (i: number): number => gone(q, end + i * 0.012, 0.1), d = clamp((q - end) / 0.12);
  for (const [dx, i] of [[-42, 0], [46, 1]]) if (d < 1) put(B, u, fallen(d), x + dx * u, floor, { up: punch((q - i * 0.02) / 0.06) * sink(d), flip: dx < 0, glow: 1 - q * 9 });
  ([[-44, 'spike', 5, 0], [46, 'spike', 2, 1], [-58, 'ore', 0, 1], [34, 'ore', 2, 2], [-31, 'boulder', 0, 2], [60, 'boulder', 3, 3]] as [number, Name, number, number][]).forEach(([dx, n, k, i]) => put(F, u, spr(n, k), x + dx * u + jolt(q, end - 0.03, 0.03, u), floor + 2 * u, { up: punch((q - 0.01 - i * 0.012) / 0.06) * down(i) * (n === 'spike' ? 0.7 : 1), flip: dx < 0, glow: 1 - q * 9 }));
  dust(F, u, x, ground, 90 * u, q / 0.18, 4);
  rubble(F, u, x, floor, floor, 20, 90, q * sec, { spread: 2.5, speed: 150, life: 1.1 });
}

/** Light up the veins and touch every move behind the loading screen, so no skill hitches the first time it fires. */
export function warmGoldEarth(): void {
  if (!earthReady()) return;
  veinSheet();
  const mk = (): C => { const c = document.createElement('canvas'); c.width = 240; c.height = 120; return c.getContext('2d')!; };
  const box = (cx: number): FxStage['hb'] => ({ cx, cy: 80, w: 30, h: 60, top: 50, bottom: 110 });
  const s: FxStage = { front: mk(), back: mk(), half: 1, hb: box(40), bb: box(190), ground: 110 };
  for (const draw of [drawBash, drawRam, drawJaws, drawPhalanx, drawGeode]) for (const p of [0.1, 0.25, 0.4, 0.6]) draw(p, s);
  oreCrown(s, 120, 0.1, 0.3, 2.7);
}
