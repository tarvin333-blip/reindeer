/**
 * Hand-crafted procedural pixel VFX, rasterised pixel-by-pixel on the 320×134 stage canvas.
 *
 * Art rules (from the user):
 *  - A slash is a crescent that is SHARP → FAT → SHARP along its length (never a stiff uniform line).
 *  - It APPEARS from one end and sweeps to the other (the head leads with ease-out, the tail follows
 *    with ease-in and erases it from the start end), so the shape travels rather than pops.
 *  - Soft ends come from ordered (Bayer) dithering of whole pixels — no blur, no outlines.
 *  - Colour bands: hot white leading edge, the effect colour in the body, a darker tone on the inner rim.
 */
type Ctx = CanvasRenderingContext2D;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const dither = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)];
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeIn = (t: number): number => t * t;
const rnd = (i: number, k: number): number => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export interface Palette { hot: string; light: string; body: string; dark: string }
export const PAL: Record<string, Palette> = {
  gold:  { hot: '#ffffff', light: '#fff2b8', body: '#f2c04a', dark: '#c27a2a' },
  fire:  { hot: '#ffffff', light: '#ffe08a', body: '#ff9a3c', dark: '#d8463a' },
  blood: { hot: '#ffe8e8', light: '#ff9a9a', body: '#e8404c', dark: '#8a1a2a' },
  aurora: { hot: '#ffffff', light: '#c9ffe9', body: '#3fe3ae', dark: '#7a55e8' },
  ice:   { hot: '#ffffff', light: '#c8f0ff', body: '#5ab8ec', dark: '#2a6ab0' },
  holy:  { hot: '#ffffff', light: '#fffbe0', body: '#ffe27a', dark: '#e0a83a' },
  violet:{ hot: '#ffffff', light: '#e8d0ff', body: '#a070e8', dark: '#5a3aa8' },
  steel: { hot: '#ffffff', light: '#eef4ff', body: '#b8c8e0', dark: '#6a7a98' },
  green: { hot: '#ffffff', light: '#c8f8c0', body: '#3fc860', dark: '#1f8a40' },
  earth: { hot: '#f0e2c4', light: '#c9b08a', body: '#7d6d5e', dark: '#4a3e37' },
  reaper:{ hot: '#ffffff', light: '#d8e8ff', body: '#7a90f0', dark: '#3a3a9a' },
  milk:  { hot: '#ffffff', light: '#fff3dc', body: '#f0d3a4', dark: '#b9844e' },
  pink:  { hot: '#ffffff', light: '#ffd3e4', body: '#ff8fb8', dark: '#d9537f' }
};

function plot(c: Ctx, x: number, y: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(x, y, 1, 1);
}

export interface CrescentOpts {
  x: number; y: number;      // arc centre (stage units)
  r: number;                 // radius
  a0: number; a1: number;    // sweep from a0 to a1 (radians, in the arc's own frame)
  tilt?: number;             // rotate the whole arc
  squash?: number;           // vertical squash of the arc (0.4 = flat swipe)
  width: number;             // max thickness in pixels (at the fat middle)
  pal: Palette;
  sparks?: number;           // pixel sparks shed from the head
  seed?: number;
}

/**
 * Crescent slash. `p` 0→1 over the effect's life:
 *  head sweeps a0→a1 (ease-out), tail follows (ease-in, delayed) so the blade "draws" then "wipes".
 */
export function crescent(c: Ctx, o: CrescentOpts, p: number): void {
  if (p <= 0 || p >= 1) return;
  const head = easeOut(clamp01(p / 0.5));
  const tail = easeIn(clamp01((p - 0.12) / 0.78));
  if (head - tail < 0.02) return;
  const sq = o.squash ?? 0.55;
  const tilt = o.tilt ?? 0;
  const ct = Math.cos(-tilt);
  const st = Math.sin(-tilt);
  const span = o.a1 - o.a0;
  const R = o.r + o.width;
  const x0 = Math.floor(o.x - R - 2), x1 = Math.ceil(o.x + R + 2);
  const y0 = Math.floor(o.y - R - 2), y1 = Math.ceil(o.y + R + 2);
  for (let y = Math.max(0, y0); y <= Math.min(119, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(239, x1); x++) {
      const dx = x + 0.5 - o.x;
      const dy = y + 0.5 - o.y;
      const lx = dx * ct - dy * st;
      const ly = (dx * st + dy * ct) / sq;
      let ang = Math.atan2(ly, lx);
      // map angle into the sweep parameter u (0 at a0, 1 at a1), handling wrap-around
      let u = (ang - o.a0) / span;
      if (u < -0.5) { ang += Math.PI * 2 * Math.sign(span); u = (ang - o.a0) / span; }
      if (u > 1.5) { ang -= Math.PI * 2 * Math.sign(span); u = (ang - o.a0) / span; }
      if (u < tail || u > head) continue;
      const v = (u - tail) / (head - tail);           // 0 = tail end, 1 = head end
      // sharp → fat → sharp; the head end is a little blunter (it is "cutting")
      const prof = Math.sin(Math.PI * Math.pow(v, 0.8)) ** 0.75;
      const th = o.width * prof * (0.55 + 0.45 * Math.sin(Math.PI * clamp01(head)));
      if (th < 0.6) continue;
      const d = Math.hypot(lx, ly) - o.r;              // radial offset from the arc
      // crescent: outer edge on the circle, body bulges inward
      const k = (o.r > 0 ? -d : d) / th;               // 0 at outer edge, 1 at inner edge
      if (k < -0.15 || k > 1) continue;
      // soft ends: thin the dither as we approach the tail, and as the whole thing fades out
      const fadeTail = clamp01(v / 0.25);
      const fadeLife = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
      const keep = fadeTail * fadeLife * (k > 0.8 ? 0.55 : 1);
      if (dither(x, y) > keep) continue;
      let col: string;
      if (k < 0.18 || v > 0.9) col = o.pal.hot;        // razor edge + hot leading tip
      else if (k < 0.45) col = o.pal.light;
      else if (k < 0.78) col = o.pal.body;
      else col = o.pal.dark;
      plot(c, x, y, col);
    }
  }
  // sparks peel off the head and coast outward, slowing down
  const n = o.sparks ?? 0;
  for (let i = 0; i < n; i++) {
    const born = (i / n) * 0.5;
    const lp = (p - born) / 0.45;
    if (lp <= 0 || lp >= 1) continue;
    const ua = o.a0 + span * easeOut(clamp01(born / 0.5));
    const lx = Math.cos(ua) * o.r;
    const ly = Math.sin(ua) * o.r * sq;
    const bx = o.x + lx * Math.cos(tilt) - ly * Math.sin(tilt);
    const by = o.y + lx * Math.sin(tilt) + ly * Math.cos(tilt);
    const out = Math.atan2(by - o.y, bx - o.x) + (rnd(i, o.seed ?? 1) - 0.5) * 0.9;
    const dist = (6 + rnd(i, (o.seed ?? 1) + 3) * 12) * easeOut(lp);
    const sx = Math.round(bx + Math.cos(out) * dist);
    const sy = Math.round(by + Math.sin(out) * dist + 6 * lp * lp);
    if (dither(sx, sy) > 1 - lp * 0.8) {
      plot(c, sx, sy, lp < 0.35 ? o.pal.hot : o.pal.light);
      if (lp < 0.3) plot(c, sx + 1, sy, o.pal.light);
    }
  }
}

export interface BurstOpts { x: number; y: number; rays: number; len: number; width: number; pal: Palette; seed?: number; tilt?: number; delay?: number }

/**
 * Impact star: tapered rays (sharp → fat → sharp) that shoot out from the hit point;
 * each ray's base lifts off after its tip so it flies away instead of just shrinking.
 */
export function rayBurst(c: Ctx, o: BurstOpts, pRaw: number): void {
  const p = (pRaw - (o.delay ?? 0)) / (1 - (o.delay ?? 0));
  if (p <= 0 || p >= 1) return;
  const seed = o.seed ?? 3;
  // white core flash for the first frames
  if (p < 0.16 && o.rays >= 8) { // hot white cross at the impact point for the first frames
    const r = Math.round(3 + (1 - p / 0.16) * 4);
    for (let q = -r; q <= r; q++) {
      const w = q === 0 ? 2 : 1;
      plot(c, Math.round(o.x + q), Math.round(o.y), o.pal.hot);
      plot(c, Math.round(o.x), Math.round(o.y + q), o.pal.hot);
      if (Math.abs(q) < r - 2 && w) { plot(c, Math.round(o.x + q), Math.round(o.y + 1), o.pal.light); plot(c, Math.round(o.x + 1), Math.round(o.y + q), o.pal.light); }
    }
  }

  for (let i = 0; i < o.rays; i++) {
    const a = (i / o.rays) * Math.PI * 2 + (o.tilt ?? 0) + (rnd(i, seed) - 0.5) * 0.35;
    const L = o.len * (0.55 + rnd(i, seed + 1) * 0.45) * (i % 2 === 0 ? 1 : 0.65);
    const tip = L * easeOut(clamp01(p / 0.4));
    const base = L * 0.15 + L * 0.85 * easeIn(clamp01((p - 0.15) / 0.7));
    if (tip - base < 1) continue;
    const ca = Math.cos(a), sa = Math.sin(a);
    const steps = Math.ceil((tip - base) * 1.4);
    for (let s = 0; s <= steps; s++) {
      const v = s / steps;                              // 0 base → 1 tip
      const dist = base + (tip - base) * v;
      const w = o.width * Math.sin(Math.PI * Math.pow(v, 0.7)) * (i % 2 === 0 ? 1 : 0.7);
      const cx = o.x + ca * dist;
      const cy = o.y + sa * dist;
      const hw = Math.max(0, w / 2);
      for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) {
        if (Math.abs(q) > hw + 0.25) continue;
        const px = Math.round(cx - sa * q);
        const py = Math.round(cy + ca * q);
        const edge = hw > 0 ? Math.abs(q) / (hw + 0.5) : 0;
        if (p > 0.7 && dither(px, py) > 1 - (p - 0.7) / 0.3 * 0.9) continue;
        plot(c, px, py, edge < 0.35 ? (v > 0.6 ? o.pal.hot : o.pal.light) : o.pal.body);
      }
    }
  }
}

export interface StreakOpts { x0: number; y0: number; x1: number; y1: number; width: number; pal: Palette }

/** Thrust / dash streak: a tapered spear of light that shoots from (x0,y0) to (x1,y1). */
export function streak(c: Ctx, o: StreakOpts, p: number): void {
  if (p <= 0 || p >= 1) return;
  const head = easeOut(clamp01(p / 0.35));
  const tail = easeIn(clamp01((p - 0.1) / 0.75));
  const dx = o.x1 - o.x0, dy = o.y1 - o.y0;
  const L = Math.hypot(dx, dy);
  const ca = dx / L, sa = dy / L;
  const steps = Math.ceil(L * (head - tail) * 1.3);
  for (let s = 0; s <= steps; s++) {
    const v = s / Math.max(1, steps);
    const t = tail + (head - tail) * v;
    const w = o.width * Math.sin(Math.PI * Math.pow(v, 1.6)); // long thin tail, fat near the tip, sharp point
    const cx = o.x0 + dx * t, cy = o.y0 + dy * t;
    const hw = w / 2;
    for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) {
      if (Math.abs(q) > hw + 0.25) continue;
      const px = Math.round(cx - sa * q), py = Math.round(cy + ca * q);
      if (v < 0.3 && dither(px, py) > v / 0.3) continue;
      const edge = hw > 0 ? Math.abs(q) / (hw + 0.5) : 0;
      plot(c, px, py, edge < 0.3 ? o.pal.hot : edge < 0.65 ? o.pal.light : o.pal.body);
    }
  }
}

/**
 * Light pillar: opens from the sky down to the ground (head descends ease-out), its width swells
 * sharp → fat → sharp over time, edges dissolve with dithering; motes drift up inside it.
 */
export function pillar(c: Ctx, x: number, groundY: number, p: number, pal: Palette, maxW = 12, seed = 9): void {
  if (p <= 0 || p >= 1) return;
  const reach = easeOut(clamp01(p / 0.3)) * groundY;
  const life = Math.sin(Math.PI * Math.pow(p, 0.6));
  const w = maxW * life;
  for (let y = 0; y < Math.min(groundY, reach); y++) {
    const v = y / groundY;
    const ww = w * (0.15 + 0.85 * Math.pow(v, 0.55)); // needle-thin in the sky, swelling to where it lands
    const hw = ww / 2;
    for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) {
      const e = Math.abs(q) / (hw + 0.5);
      if (e > 1) continue;
      const px = Math.round(x + q);
      if (e > 0.6 && dither(px, y) > (1 - e) * 2.2) continue;
      if (v < 0.25 && dither(px, y) > v / 0.25 + 0.15) continue;
      plot(c, px, y, e < 0.25 ? pal.hot : e < 0.55 ? pal.light : pal.body);
    }
  }
  // landing splash on the ground line: flat, sharp at both ends
  if (reach >= groundY - 1) {
    const sw = maxW * 2.6 * life;
    for (let q = -Math.ceil(sw); q <= Math.ceil(sw); q++) {
      const v = Math.abs(q) / sw;
      if (v > 1) continue;
      const h = Math.round(3 * Math.cos(v * Math.PI / 2));
      for (let k = 0; k < h; k++) if (dither(Math.round(x + q), groundY - k) < 1 - v * 0.6) plot(c, Math.round(x + q), groundY - k, k === 0 ? pal.body : pal.light);
    }
  }
  motes(c, x, groundY - 4, p, pal, Math.round(maxW * 0.8), maxW * 1.2, seed);
}

/** Motes: single pixels rising and slowing, twinkling via dither as they fade. */
export function motes(c: Ctx, x: number, y: number, p: number, pal: Palette, n = 10, spread = 16, seed = 5): void {
  for (let i = 0; i < n; i++) {
    const born = rnd(i, seed) * 0.5;
    const lp = (p - born) / 0.5;
    if (lp <= 0 || lp >= 1) continue;
    const mx = Math.round(x + (rnd(i, seed + 1) - 0.5) * spread * 2 + Math.sin(lp * 6 + i) * 1.5);
    const my = Math.round(y - easeOut(lp) * (20 + rnd(i, seed + 2) * 24));
    if (dither(mx, my) > 1 - lp) {
      plot(c, mx, my, lp < 0.4 ? pal.hot : pal.light);
      if (lp < 0.25) { plot(c, mx + 1, my, pal.light); plot(c, mx, my - 1, pal.light); }
    }
  }
}

/** Rays converging INTO a point (charge / freeze), sharp → fat → sharp, then gone. */
export function rayImplode(c: Ctx, o: BurstOpts, p: number): void {
  if (p <= 0 || p >= 1) return;
  const seed = o.seed ?? 7;
  for (let i = 0; i < o.rays; i++) {
    const a = (i / o.rays) * Math.PI * 2 + (o.tilt ?? 0) + (rnd(i, seed) - 0.5) * 0.4;
    const L = o.len * (0.6 + rnd(i, seed + 1) * 0.4);
    const outer = L * (1 - easeIn(clamp01(p / 0.8)));        // far end comes in, accelerating
    const inner = L * 0.15 * (1 - easeOut(clamp01(p / 0.5)));
    if (outer - inner < 1) continue;
    const ca = Math.cos(a), sa = Math.sin(a);
    const steps = Math.ceil((outer - inner) * 1.4);
    for (let s = 0; s <= steps; s++) {
      const v = s / steps;
      const dist = inner + (outer - inner) * v;
      const w = o.width * Math.sin(Math.PI * Math.pow(1 - v, 0.7));
      const hw = w / 2;
      for (let q = -Math.ceil(hw); q <= Math.ceil(hw); q++) {
        if (Math.abs(q) > hw + 0.25) continue;
        const px = Math.round(o.x + ca * dist - sa * q), py = Math.round(o.y + sa * dist + ca * q);
        plot(c, px, py, Math.abs(q) / (hw + 0.5) < 0.35 ? o.pal.hot : o.pal.body);
      }
    }
  }
}

/** Shield: two tapered arcs sweep up from the ground on both sides and meet at the top. */
export function domeArcs(c: Ctx, x: number, groundY: number, p: number, pal: Palette, r = 22, width = 6): void {
  const pp = clamp01(p) * 0.92; // hold a little longer than a slash
  crescent(c, { x, y: groundY, r, a0: Math.PI, a1: Math.PI * 1.5, squash: 1.25, width, pal, sparks: 3, seed: 51 }, pp);
  crescent(c, { x, y: groundY, r, a0: 0, a1: -Math.PI * 0.5, squash: 1.25, width, pal, sparks: 3, seed: 52 }, pp);
  motes(c, x, groundY - 4, p, pal, 6, r * 0.7, 53);
}
