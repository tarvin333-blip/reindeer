// PATCH 182. Landscape for every zone: organic ground and water, a main avenue with side paths to
// each site, lamp rhythm, forecourts, mixed groves and themed landmarks.
// Purely visual: nothing here changes collision, seeds, spawns or saves.
import { drawMeadowMark } from './poiArt';
import { sharedImage } from '../graphics/assetLoader';
import { hash, oval, box } from './meadow';
import { landmarkPoint, type LandmarkKind } from './landmarks';

type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
export interface SceneMap {
  zone: number;
  seed: number;
  kind: Uint8Array;
  dist: Int16Array;
  gate: Point;
  landmarks: { kind: LandmarkKind; tx: number; ty: number; x: number; y: number }[];
  events: (Point & { id: number })[];
  warps: Point[];
  chests: Point[];
  magma?: { hot: Uint8Array; cliff: Uint8Array };
  candy?: { syrup: Uint8Array };
  floor?: { keep: Uint8Array };
  door?: Point & { parts: Point[] };
}

// ───────────────────────── per-zone art direction ─────────────────────────
type PathStyle = 'dirt' | 'snow' | 'slab' | 'carpet' | 'waffle' | 'plate';
type PoolStyle = 'water' | 'abyss' | 'void';
interface Look {
  /** deep, shade, base, light */
  ground: string[];
  /** rim, dark, base, light */
  path: string[];
  /** ground under groves: dark, mid */
  bed: string[];
  /** rim, shallow, deep, glint */
  pool: string[];
  style: PathStyle;
  liquid: PoolStyle;
  /** 64px props: leading species, companions, rare set pieces */
  grove: number[];
  mix: number[];
  rare: number[];
  lamp: number;
  /** pair flanking a forecourt */
  pair: number;
  /** 32px props floating on open water */
  float: number[];
  sway: number[];
  /** props that light the ground */
  glow: Record<number, string>;
  lampGlow: string;
}
const L = (o: Look): Look => o;
export const LOOKS: Record<number, Look> = {
  1: L({ ground: ['#b4cde2', '#cbdfee', '#e2eff8', '#f8fdff'], path: ['#8e5f4c', '#cf9871', '#e8b88c', '#fbdcb4'], bed: ['#8fb0c6', '#b2cbdc'], pool: ['#e9fbff', '#48b9cf', '#258ab4', '#c4fff4'],
    style: 'dirt', liquid: 'water', grove: [0, 2, 1], mix: [3, 14, 4, 15], rare: [5, 9, 10, 11], lamp: 13, pair: 7, float: [12, 13], sway: [0, 1, 2, 15], glow: { 9: '#ffb84a' }, lampGlow: '#ffc36a' }),
  2: L({ ground: ['#7690b4', '#8ea9c8', '#a9c1d9', '#cfe0ee'], path: ['#5d769c', '#c3d4e4', '#dfeaf3', '#ffffff'], bed: ['#5f7aa0', '#7b96b8'], pool: ['#d8f6ff', '#679cc0', '#3d648e', '#f5ffff'],
    style: 'snow', liquid: 'water', grove: [0, 2, 11], mix: [3, 8, 1, 9], rare: [4, 5, 6, 7], lamp: 13, pair: 12, float: [12, 13], sway: [0, 1, 7, 11], glow: {}, lampGlow: '#7fd4ff' }),
  3: L({ ground: ['#36628a', '#47799f', '#5a90b4', '#80b8cf'], path: ['#1f4a70', '#6fb3c4', '#96d3d8', '#d0fbf4'], bed: ['#234a72', '#2f5c86'], pool: ['#24e5ed', '#0e809b', '#10416b', '#b5fff9'],
    style: 'slab', liquid: 'water', grove: [0, 1, 5], mix: [2, 6, 15, 3], rare: [8, 9, 10, 11], lamp: 13, pair: 12, float: [12, 13], sway: [15], glow: { 3: '#4fc4ff', 0: '#32e0cf', 10: '#2be4e0' }, lampGlow: '#6ff5ff' }),
  4: L({ ground: ['#4c4273', '#5d5188', '#71659c', '#9186bd'], path: ['#352c58', '#8d7ca8', '#b3a0c4', '#dccbe6'], bed: ['#352c58', '#463a6c'], pool: ['#8f80bd', '#2b2050', '#0d0a22', '#91efff'],
    style: 'slab', liquid: 'abyss', grove: [0, 1, 10], mix: [3, 8, 13, 9], rare: [2, 5, 7, 14, 6], lamp: 4, pair: 12, float: [12, 13], sway: [0, 9], glow: { 1: '#c064ff', 13: '#a85cff', 6: '#4fe6ff', 9: '#45e4ea' }, lampGlow: '#c78bff' }),
  5: L({ ground: ['#8fb0cf', '#adc8de', '#c9deec', '#eef8ff'], path: ['#e0a94e', '#7c1d42', '#a52c52', '#c8476a'], bed: ['#7f9fc0', '#98b5d0'], pool: ['#f2d58c', '#448ac2', '#295b97', '#d5feff'],
    style: 'carpet', liquid: 'water', grove: [3, 11, 2], mix: [15, 8, 5, 3], rare: [4, 7, 9, 10, 6], lamp: 13, pair: 2, float: [12, 13], sway: [3, 5], glow: { 6: '#6ab8ff', 14: '#ffbd55' }, lampGlow: '#ffc65f' }),
  6: L({ ground: ['#33202f', '#45303c', '#563c44', '#6f4d4e'], path: ['#2a1a28', '#7a5a52', '#97705e', '#c29a78'], bed: ['#2a1a28', '#3a2633'], pool: ['#a14a35', '#331c2c', '#0f0a18', '#ff8a3c'],
    style: 'slab', liquid: 'abyss', grove: [0, 1, 9, 3], mix: [14, 5, 10, 2], rare: [4, 6, 8, 15, 13], lamp: 12, pair: 11, float: [], sway: [2], glow: { 0: '#ff6a28', 3: '#ff8c2e', 14: '#ff6420', 13: '#ffa23c', 4: '#ff6a28', 6: '#ff9a30' }, lampGlow: '#ff9d45' }),
  7: L({ ground: ['#e5a594', '#f0bba4', '#f8d0b6', '#fff0d8'], path: ['#a05a3c', '#dc9a58', '#f2c07c', '#ffe3ac'], bed: ['#c97f7c', '#dc9c8c'], pool: ['#ffd6de', '#e8638f', '#b83f73', '#fffbee'],
    style: 'waffle', liquid: 'water', grove: [1, 0, 6], mix: [3, 2, 15, 10], rare: [5, 4, 8, 9, 14, 7], lamp: 13, pair: 11, float: [12, 13], sway: [0, 1, 15], glow: {}, lampGlow: '#ffcf7a' }),
  8: L({ ground: ['#1a1238', '#231a48', '#2e2460', '#45378a'], path: ['#120c2c', '#5a4c94', '#7c6cba', '#b7a8ee'], bed: ['#130d2c', '#1b1440'], pool: ['#7a62d8', '#1a1044', '#06041a', '#7dfaff'],
    style: 'slab', liquid: 'void', grove: [0, 7, 14], mix: [8, 6, 15, 1], rare: [3, 4, 9, 10, 11, 5], lamp: 13, pair: 12, float: [12, 13], sway: [0, 8], glow: { 0: '#5e8cff', 6: '#a45cff', 11: '#6e6cff', 5: '#46e6ff', 14: '#5a9cff' }, lampGlow: '#7fe9ff' }),
  9: L({ ground: ['#2d4652', '#3a5661', '#4a6a73', '#66898c'], path: ['#5c3428', '#a8653a', '#cf8f4e', '#f4c97c'], bed: ['#243842', '#2e4650'], pool: ['#c98544', '#1e5a58', '#0d2c36', '#a8ffcf'],
    style: 'plate', liquid: 'water', grove: [0, 8, 2], mix: [14, 3, 10, 15], rare: [1, 5, 11, 9, 7, 6], lamp: 13, pair: 12, float: [], sway: [0], glow: {}, lampGlow: '#8dffd0' }),
  10: L({ ground: ['#6c8cb4', '#86a8c8', '#a3c4da', '#d4f0f4'], path: ['#6a62a0', '#b3a9dc', '#d6cff0', '#fbf8ff'], bed: ['#557aa0', '#6a90b2'], pool: ['#c9fff2', '#3a80a8', '#1f4a80', '#e4ffff'],
    style: 'slab', liquid: 'water', grove: [14, 0, 1], mix: [5, 6, 15, 14], rare: [4, 8, 9, 11, 3, 10], lamp: 13, pair: 2, float: [12, 13], sway: [0, 6, 9, 14], glow: { 1: '#5cf2d4', 0: '#58eec0', 10: '#ffa8dc' }, lampGlow: '#86ffe0' }),
};
/** Every atlas shares one column order for its 32px props. */
const LOW = [0, 1, 2, 3, 4, 5], BITS = [6, 7, 8, 9, 10, 11];
const lookOf = (z: number): Look => LOOKS[z] ?? LOOKS[1];

// ───────────────────────── atlas ─────────────────────────
// 512px wide: two rows of 64px props, four rows of 32px props, landmarks and sites at 96px.
const SITE_ROW = 352;
const path = (z: number) => `${import.meta.env.BASE_URL}assets/maps/scene-${z}.webp`;
/** Map art of a zone, for the loading screen. */
export const sceneArtPath = (z: number): string | null => LOOKS[z] ? path(z) : null;
export const sceneArt = (z: number): HTMLImageElement | null => {
  if (!LOOKS[z]) return null;
  const img = sharedImage(path(z));
  return img.complete && img.naturalWidth ? img : null;
};
export function whenScene(z: number, fn: () => void): void {
  if (!LOOKS[z]) return;
  if (sceneArt(z)) fn();
  else sharedImage(path(z)).addEventListener('load', fn, { once: true });
}
function big(c: C, img: HTMLImageElement, i: number, x: number, foot: number, sway = 0): void {
  const sx = (i % 8) * 64, sy = (i >> 3) * 64, X = x - 32, Y = foot - 62;
  if (sway) {
    c.drawImage(img, sx, sy, 64, 26, X + sway, Y, 64, 26);
    c.drawImage(img, sx, sy + 26, 64, 38, X, Y + 26, 64, 38);
  } else c.drawImage(img, sx, sy, 64, 64, X, Y, 64, 64);
}
/** One 64px piece of the zone's atlas, standing at `foot`. */
export function sceneProp(c: C, z: number, i: number, x: number, foot: number): void {
  const img = sceneArt(z);
  if (img) big(c, img, i, Math.round(x), Math.round(foot));
}
function low(c: C, img: HTMLImageElement, col: number, v: number, x: number, foot: number): void {
  c.drawImage(img, col * 32, 128 + (v % 4) * 32, 32, 32, x - 16, foot - 31, 32, 32);
}

// ───────────────────────── ground ─────────────────────────
const rgb = (h: string): number => {
  const n = parseInt(h.slice(1), 16);
  return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16);
};
const lattice = new Float32Array(4096);
for (let i = 0; i < 4096; i++) lattice[i] = (hash(i + 7717) & 1023) / 1023;
/** Smooth value noise, 0..1. */
function noise(x: number, y: number): number {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const x0 = X & 63, x1 = (X + 1) & 63, r0 = (Y & 63) << 6, r1 = ((Y + 1) & 63) << 6;
  const p = lattice[r0 | x0], q = lattice[r1 | x0];
  const top = p + (lattice[r0 | x1] - p) * a;
  return top + (q + (lattice[r1 | x1] - q) * a - top) * b;
}
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);

/** Irregular flagstones: 0 joint, 1 dark, 2 base, 3 light. */
function slab(x: number, y: number, seed: number): number {
  const S = 11, gx = Math.floor(x / S), gy = Math.floor(y / S);
  let d1 = 1e9, d2 = 1e9, id = 0, top = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const h = hash((gx + i) * 911 + (gy + j) * 3571 + seed);
    const px = (gx + i) * S + 2 + (h & 7), py = (gy + j) * S + 2 + ((h >> 4) & 7);
    const d = Math.abs(x - px) * 0.8 + Math.abs(y - py) + Math.max(Math.abs(x - px) * 0.8, Math.abs(y - py)) * 0.5;
    if (d < d1) { d2 = d1; d1 = d; id = h; top = y - py; } else if (d < d2) d2 = d;
  }
  if (d2 - d1 < 1.7) return 0;
  if (top < -2 && d2 - d1 < 5) return 3;
  return (id >> 9) % 5 === 0 ? 1 : (id >> 9) % 5 === 1 ? 3 : 2;
}

/** Side paths follow the walking distance back to the avenue, so they always sit on free ground. */
export function sidePaths(st: SceneMap, trail: Uint8Array, cols: number): Uint8Array {
  const out = new Uint8Array(st.kind.length);
  const goals = [...st.landmarks, ...st.events.filter(e => e.id >= 106), ...st.warps];
  for (const g of goals) {
    let i = (g.y >> 4) * cols + (g.x >> 4), guard = 0, dir = 0;
    if (st.dist[i] < 0) continue;
    while (!trail[i] && !out[i] && ![1, -1, cols, -cols].some(d => trail[i + d]) && st.dist[i] > 0 && guard++ < 160) {
      out[i] = 1;
      const near = [1, -1, cols, -cols].filter(d => st.dist[i + d] === st.dist[i] - 1);
      if (!near.length) break;
      // Keep a heading for a few tiles, then turn: long gentle bends rather than a zigzag.
      if (!near.includes(dir) || hash(i ^ st.seed) % 4 === 0) dir = near[hash(i + guard) % near.length];
      i += dir;
    }
  }
  return out;
}

export function paintGround(c: C, st: SceneMap, trail: Uint8Array, side: Uint8Array, cols: number): void {
  const z = st.zone, lk = lookOf(z), { kind, seed } = st;
  const W = c.canvas.width, H = c.canvas.height, rows = H >> 4;
  const G = lk.ground.map(rgb), P = lk.path.map(rgb), B = lk.bed.map(rgb), O = lk.pool.map(rgb);
  const tidy = lk.style === 'carpet' || lk.style === 'plate';
  const n = kind.length;
  const way = new Float32Array(n), wet = new Float32Array(n), bed = new Float32Array(n), deep = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (kind[i] === 2) wet[i] = 1;
    if (kind[i] === 1) bed[i] = 1;
    if (!kind[i] && trail[i]) {
      way[i] = 1;
      for (const d of [1, -1, cols, -cols]) if (kind[i + d] === 0) way[i + d] = Math.max(way[i + d], 0.5);
    } else if (!kind[i] && side[i]) way[i] = Math.max(way[i], 0.92);
  }
  // Forecourts: a paved apron where each path arrives.
  const court = (px: number, py: number, rx: number, ry: number) => {
    const tx = px / 16 - 0.5, ty = py / 16 - 0.5;
    for (let y = Math.floor(ty - ry); y <= ty + ry + 1; y++) for (let x = Math.floor(tx - rx); x <= tx + rx + 1; x++) {
      const d = ((x - tx) / rx) ** 2 + ((y - ty) / ry) ** 2, i = y * cols + x;
      if (d < 1.15 && kind[i] === 0) way[i] = Math.max(way[i], 1.1 - d * 0.55);
    }
  };
  for (const l of st.landmarks) court(l.x, l.y + 4, l.kind === 'ruins' ? 3.4 : 2.7, l.kind === 'ruins' ? 2.6 : 1.8);
  for (const e of st.events) if (e.id >= 106) court(e.x, e.y + 2, 3, 1.8);
  for (const w of st.warps) court(w.x, w.y, 1.7, 1.4);
  court(st.gate.x, st.gate.y, 3.6, 2.4);
  if (st.door) court(st.door.x, st.door.y + 4, 4, 2.4);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = (y + j) * cols + x + i;
      s += y + j < 0 || y + j >= rows || x + i < 0 || x + i >= cols ? 1 : wet[k];
    }
    deep[y * cols + x] = s / 9;
  }
  const img = c.createImageData(W, H), out = new Uint32Array(img.data.buffer);
  const run = new Uint8Array(W); // liquid pixels directly above: height of the bank face
  const abyss = lk.liquid !== 'water';
  for (let y = 0; y < H; y++) {
    const fy = y / 16 - 0.5, ty = Math.floor(fy), v = fy - ty;
    const r0 = Math.max(0, ty) * cols, r1 = Math.min(rows - 1, ty + 1) * cols;
    for (let x = 0; x < W; x++) {
      const fx = x / 16 - 0.5, tx = Math.floor(fx), u = fx - tx;
      const a = r0 + Math.max(0, tx), b = r0 + Math.min(cols - 1, tx + 1), d = r1 + Math.max(0, tx), e = r1 + Math.min(cols - 1, tx + 1);
      const w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v;
      const mix = (f: Float32Array) => f[a] * w0 + f[b] * w1 + f[d] * w2 + f[e] * w3;
      const dither = bayer[(x & 3) | ((y & 3) << 2)];
      const o = y * W + x;
      let q = wet[a] || wet[b] || wet[d] || wet[e] ? mix(wet) : 0;
      if (q > 0) q += (noise(x / 6, y / 6) - 0.5) * (tidy ? 0 : 0.26);
      if (q > 0.5) {
        const k = run[x] = Math.min(60, run[x] + 1);
        const depth = mix(deep) + dither * 0.22 + (noise(x / 13 + 9, y / 9) - 0.5) * 0.18;
        let col = depth > 0.72 ? O[2] : O[1];
        if (abyss) {
          const face = 9 + (hash((x >> 1) + seed) % 7);
          col = O[2];
          if (k < face) col = k < 3 ? O[0] : (x >> 1) % 3 === 0 || k > face - 3 ? O[2] : O[1];
          else if (lk.liquid === 'void') {
            const neb = noise(x / 22, y / 15) + dither * 0.25, s = hash(x * 7919 + y * 131);
            if (neb > 0.72) col = O[1];
            if (s % 173 === 0) col = s % 5 ? O[0] : O[3];
          } else if (q < 0.6) col = O[1];
        } else if (k < 3) col = O[2];
        else if (q < 0.58) col = O[0];
        else if (depth < 0.7 && noise(x / 9, y / 3) > 0.84) col = O[0];
        out[o] = col;
        continue;
      }
      run[x] = 0;
      if (q > 0.4 && !abyss) { out[o] = q > 0.46 ? G[0] : G[3]; continue; } // snow lip around the bank
      let p = way[a] || way[b] || way[d] || way[e] ? mix(way) : 0;
      if (p > 0) p += (noise(x / 5 + 31, y / 5) - 0.5) * (tidy ? 0.04 : 0.24);
      if (p > 0.46) {
        let t = 2;
        if (p < 0.53) t = 0;
        else if (lk.style === 'slab') t = slab(x, y, seed);
        else if (lk.style === 'dirt') {
          const s = noise(x / 7, y / 5) + dither * 0.3, h = hash(x * 57 + y * 8111);
          t = s > 0.7 ? 3 : s < 0.3 ? 1 : 2;
          if (h % 61 === 0) t = 0; else if (hash((x - 1) * 57 + y * 8111) % 61 === 0) t = 3;
        } else if (lk.style === 'snow') {
          t = noise(x / 11, y / 4) + dither * 0.35 > 0.55 ? 3 : 2;
          if (hash((x >> 2) * 77 + (y >> 2) * 4001) % 13 === 0 && (y & 3) > 1 && (x & 3) < 3) t = 1;
        } else if (lk.style === 'waffle') {
          const m = (x + y) % 9, k = (x - y + 9000) % 9;
          t = m === 0 || k === 0 ? 1 : m === 1 || k === 8 ? 3 : 2;
        } else if (lk.style === 'plate') {
          const X = x & 15, Y = y & 15;
          t = X === 0 || Y === 0 ? 0 : X === 1 || Y === 1 ? 3 : X === 15 || Y === 15 ? 1 : (X === 3 || X === 13) && (Y === 3 || Y === 13) ? 0 : (hash((x >> 4) + (y >> 4) * 131) & 1) && Y % 4 === 2 && X > 4 && X < 12 ? 1 : 2;
        } else {
          const X = x & 15, Y = y & 15, m = Math.abs(X - 8) + Math.abs(Y - 8);
          t = p < 0.62 ? 1 : p < 0.66 ? 0 : m === 5 ? 1 : m < 2 ? 0 : (x + y) & 1 && noise(x / 9, y / 9) > 0.6 ? 3 : 2;
        }
        out[o] = P[t];
        continue;
      }
      const s = bed[a] || bed[b] || bed[d] || bed[e] ? mix(bed) + (noise(x / 5, y / 5) - 0.5) * 0.4 + dither * 0.35 : 0;
      if (s > 0.72) { out[o] = B[0]; continue; }
      if (s > 0.42) { out[o] = B[1]; continue; }
      if (p > 0.38) { out[o] = G[1]; continue; }
      if (z === 5) {
        // Polished marble in alternating courses.
        const X = x & 31, Y = y & 31, big2 = ((x >> 5) + (y >> 5)) & 1;
        const m = Math.abs(X - 16) + Math.abs(Y - 16);
        let t = big2 ? 2 : 1;
        if (X === 0 || Y === 0) t = 0;
        else if (X === 1 || Y === 1) t = 3;
        else if (big2 && (m === 9 || m === 10)) t = 1;
        else if (noise(x / 5 + y / 9, y / 17) > 0.86) t = 3;
        out[o] = G[t];
        continue;
      }
      const wide = z === 2 ? noise(x / 46 + y / 90, y / 15) : noise(x / 38 + 5, y / 30);
      const m = wide * 0.7 + noise(x / 11, y / 9) * 0.3 + dither * 0.13;
      let t = m > 0.66 ? 3 : m > 0.4 ? 2 : m > 0.27 ? 1 : 0;
      const h = hash(x * 131 + y * 6421 + seed);
      if (z === 9) {
        // Iron deck: large plates, worn where the noise is low.
        const X = x % 48, Y = y % 32;
        t = m < 0.36 ? 1 : 2;
        if (X === 0 || Y === 0) t = 0; else if (X === 1 || Y === 1) t = 3;
        else if ((X === 4 || X === 44) && (Y === 4 || Y === 28)) t = 3;
      } else if (z === 3 || z === 10) {
        const vein = Math.abs(noise(x / 24, y / 24) - noise(x / 17 + 40, y / 21));
        if (vein < 0.008) t = 3;
      } else if (z === 4 || z === 6) {
        const crack = Math.abs(noise(x / 15, y / 15) - 0.5);
        if (crack < 0.012 && noise(x / 40, y / 40 + 7) > 0.45) t = 0;
      }
      out[o] = G[t];
      if (h % 97 === 0) out[o] = G[Math.min(3, t + 1)];
      if (z === 7 && h % 150 < 3) out[o] = rgb(['#e0568c', '#49b6a4', '#fffbe8'][h % 3]);
      if (z === 8 && h % 420 === 0) out[o] = O[h % 2 ? 0 : 3];
      if (z === 6 && h % 260 === 0) out[o] = rgb('#d2622f');
    }
  }
  c.putImageData(img, 0, 0);
}

// ───────────────────────── planting plan ─────────────────────────
interface Plant { x: number; y: number; tile: number; big: boolean; art: number; v: number; sway: boolean }
interface Light { x: number; y: number; r: number; col: string; tile: number }
export interface Scene { rows: Plant[][]; lights: Light[]; floor: Plant[] }

/** Formal zones line their one-tile walls up as colonnades. */
const formal = (z: number) => z === 5 || z === 9;
export function castleWall(st: { zone: number; kind: Uint8Array }, i: number): boolean {
  return st.zone === 5 && (st.kind[i - 1] === 1 || st.kind[i + 1] === 1);
}

export function plant(st: SceneMap, trail: Uint8Array, side: Uint8Array, cols: number): Scene {
  const { zone: z, kind, seed } = st, lk = lookOf(z), rows = kind.length / cols;
  const out: Scene = { rows: Array.from({ length: rows }, () => []), lights: [], floor: [] };
  const taken = new Uint8Array(kind.length);
  const add = (x: number, y: number, isBig: boolean, art: number, v: number, tile: number) => {
    const p = { x, y, tile, big: isBig, art, v, sway: isBig && lk.sway.includes(art) };
    out.rows[Math.max(0, Math.min(rows - 1, (y - 1) >> 4))].push(p);
    const glow = isBig ? (art === lk.lamp ? lk.lampGlow : lk.glow[art]) : undefined;
    if (glow && (art === lk.lamp || v % 2 === 0)) out.lights.push({ x, y: y - (art === lk.lamp ? 0 : 6), r: art === lk.lamp ? 34 : 26, col: glow, tile });
  };
  const rares: Point[] = [];
  for (let i = kind.length - 1; i >= 0; i--) {
    const x = i % cols, y = (i / cols) | 0, v = hash(i ^ seed);
    if (kind[i] !== 1 || taken[i] || st.magma?.cliff[i]) continue;
    const L1 = kind[i - 1] === 1, R1 = kind[i + 1] === 1, U = kind[i - cols] === 1, D = kind[i + cols] === 1;
    if (castleWall(st, i)) continue; // masonry is drawn by forest.ts
    if (formal(z) && !L1 && !R1 && (U || D)) {
      // Colonnade: column, low hedge, accent, low hedge.
      const k = (y % 12) - 3, accent = [...lk.rare, lk.grove[0]][hash(x * 31 + (y / 12 | 0) + seed) % (lk.rare.length + 1)];
      if (k % 4 === 0) add(x * 16 + 8, y * 16 + 15, true, lk.pair === 2 ? 11 : lk.pair, v, i);
      else if (k % 4 === 2) add(x * 16 + 8, y * 16 + 14, true, accent, v, i);
      else add(x * 16 + 8, y * 16 + 14, false, LOW[(x + (y / 12 | 0)) % 2], v, i);
      continue;
    }
    // A pair of blocked tiles can carry one large prop; the row above disappears behind it.
    if (L1 && !taken[i - 1] && (v % 8 !== 0 || (U && D))) {
      const px = x * 16, py = y * 16 + 14 + ((v >>> 5) % 3);
      const patch = noise(x / 5 + seed % 50, y / 5);
      let art = patch > 0.62 ? lk.grove[0] : patch > 0.42 ? lk.grove[1] : lk.grove[2 + (v % Math.max(1, lk.grove.length - 2))] ?? lk.grove[0];
      if (v % 100 < 34) art = lk.mix[(v >>> 8) % lk.mix.length];
      const front = !D;
      if (front && v % 5 === 0 && !rares.some(p => Math.hypot(p.x - x, p.y - y) < 10)) {
        art = lk.rare[rares.length % lk.rare.length];
        rares.push({ x, y });
      }
      add(px + ((v >>> 11) % 5) - 2, py, true, art, v, i);
      taken[i] = taken[i - 1] = 1;
      // Leave some back tiles free so groves keep a dense, uneven crown.
      if (v % 3) for (const j of [i - cols, i - cols - 1]) if (kind[j] === 1) taken[j] = 1;
      continue;
    }
    add(x * 16 + 8 + (v % 5) - 2, y * 16 + 14 + ((v >>> 5) % 2), false, LOW[(v >>> 8) % LOW.length], v >>> 12, i);
  }
  // The maze walls around the northern pass carry their own planting.
  if (z === 3 || z >= 7) for (let i = 15 * cols; i < 24 * cols; i++) {
    const v = hash(i * 3 ^ seed);
    if (kind[i] !== 3 || kind[i + cols] !== 3 || kind[i - cols] === 0 || i % cols < 2) continue;
    const wideOk = kind[i + 1] === 3 && kind[i - 1] === 3 && kind[i - 2 * cols] !== 0;
    if (wideOk && v % 9 === 0) add((i % cols) * 16 + 8, ((i / cols) | 0) * 16 + 14, true, lk.grove[(v >>> 4) % 2], v, i);
    else if (v % 4 === 0) add((i % cols) * 16 + 8, ((i / cols) | 0) * 16 + 14, false, LOW[(v >>> 8) % LOW.length], v >>> 12, i);
  }
  const busy = [...st.landmarks.map(l => ({ x: l.tx * 16 + 8, y: l.ty * 16 - 8, r: 74 })), ...st.events.map(e => ({ ...e, r: e.id >= 106 ? 66 : 22 })),
    ...st.warps.map(w => ({ ...w, r: 24 })), ...st.chests.map(w => ({ ...w, r: 18 })), { ...st.gate, r: 66 },
    ...(st.door ? [{ x: st.door.x, y: st.door.y, r: 74 }, ...st.door.parts.map(p => ({ x: p.x, y: p.y, r: 30 }))] : [])];
  const free = (x: number, y: number) => !busy.some(b => Math.hypot(b.x - x, (b.y - y) * 1.1) < b.r);
  const soft = (i: number) => !!(st.candy?.syrup[i] || st.magma?.hot[i] || st.floor?.keep[i]);
  // Lamps keep a steady beat along the avenue, alternating sides.
  let last = -99, flip = 1;
  const avenue = [];
  for (let i = 27 * cols; i < kind.length; i++) if (trail[i] && !kind[i] && st.dist[i] >= 0) avenue.push(i);
  avenue.sort((a, b) => st.dist[a] - st.dist[b]);
  for (const i of avenue) {
    if (st.dist[i] - last < 7) continue;
    for (const s of [flip, -flip]) {
      const j = i + s * 2;
      if (kind[j] || kind[i + s] || trail[j] || side[j] || trail[j + cols] || soft(j) || !free((j % cols) * 16 + 8, ((j / cols) | 0) * 16 + 8)) continue;
      add((j % cols) * 16 + 8, ((j / cols) | 0) * 16 + 12, true, lk.lamp, 0, j);
      last = st.dist[i];
      flip = -s;
      break;
    }
  }
  // Each site opens with a matching pair.
  const pairs = [...st.landmarks.filter(l => l.kind !== 'ruins').map(l => landmarkPoint(l.kind, l.tx, l.ty)), ...st.events.filter(e => e.id >= 106)];
  for (const p of pairs) for (const s of [-1, 1]) {
    const x = p.x + s * 52, y = p.y + 20, i = (y >> 4) * cols + (x >> 4);
    if (kind[i] === 0 && !trail[i] && !soft(i)) add(x, y, true, lk.pair, 0, i);
  }
  // Flowers, tracks and debris: thick at grove edges and path shoulders, sparse in the open.
  for (let i = 25 * cols; i < kind.length - cols; i++) {
    const x = (i % cols) * 16 + 8, y = ((i / cols) | 0) * 16 + 8, v = hash(i * 5 ^ seed);
    if (kind[i] === 2) {
      if (lk.float.length && v % 6 === 0 && [1, -1, cols, -cols].every(d => kind[i + d] === 2)) out.floor.push({ x, y: y + 12, tile: i, big: false, art: lk.float[(v >>> 4) % lk.float.length], v: v >>> 8, sway: false });
      continue;
    }
    if (kind[i] || trail[i] || side[i] || st.dist[i] < 0 || soft(i) || !free(x, y)) continue;
    const near = [1, -1, cols, -cols];
    const edge = near.some(d => kind[i + d] === 1), shoulder = near.some(d => side[i + d]) || [2, -2, 2 * cols, -2 * cols].some(d => trail[i + d]);
    const patch = noise((i % cols) / 4 + 11, y / 64);
    if (v % 100 < (edge ? 26 : shoulder ? 14 : patch > 0.66 ? 18 : 3) * (formal(z) ? 0.45 : 1))
      add(x + (v >>> 7) % 7 - 3, y + 6 + (v >>> 10) % 4, false, BITS[Math.floor(patch * 3.9 + (v >>> 13) % 3) % BITS.length], v >>> 16, i);
  }
  return out;
}

/** Contact shadows and floating pieces are baked into the ground. */
export function bakeScene(c: C, st: SceneMap, scene: Scene): void {
  const img = sceneArt(st.zone);
  if (!img) return;
  const shade = st.zone >= 3 && st.zone !== 5 && st.zone !== 7 && st.zone !== 10 ? '#07041c3d' : '#24305a33';
  for (const row of scene.rows) for (const p of row) oval(c, shade, p.x + 2, p.y - 1, p.big ? 19 : 9, p.big ? 5 : 3);
  for (const p of scene.floor) low(c, img, p.art, p.v, p.x, p.y);
}

const halos = new Map<string, HTMLCanvasElement>();
function halo(col: string, r: number): HTMLCanvasElement {
  const key = col + r;
  let cv = halos.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = r * 2; cv.height = Math.round(r * 1.3);
  const c = cv.getContext('2d')!;
  c.fillStyle = col;
  // Four dithered steps instead of a smooth blur.
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const d = Math.hypot((x - r) / r, (y - cv.height / 2) / (cv.height / 2)) + bayer[(x & 3) | ((y & 3) << 2)] * 0.22;
    const a = d < 0.3 ? 0.34 : d < 0.55 ? 0.23 : d < 0.78 ? 0.14 : d < 0.97 ? 0.07 : 0;
    if (a) { c.globalAlpha = a; c.fillRect(x, y, 1, 1); }
  }
  halos.set(key, cv);
  return cv;
}

export function drawLights(c: C, scene: Scene, explored: Uint8Array, cx: number, cy: number, w: number, h: number, t: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const l of scene.lights) {
    const x = Math.round(l.x - cx), y = Math.round(l.y - cy);
    if (x < -40 || x > w + 40 || y < -40 || y > h + 40 || !explored[l.tile]) continue;
    const g = halo(l.col, l.r);
    c.globalAlpha = 0.72 + 0.2 * Math.sin(t * 1.7 + l.x);
    c.drawImage(g, x - l.r, y - (g.height >> 1));
  }
  c.restore();
}

export function drawPlants(c: C, st: SceneMap & { hx: number; hy: number; explored: Uint8Array }, scene: Scene, q: { y: number; draw: () => void }[], cx: number, cy: number, w: number, h: number, t: number): void {
  const img = sceneArt(st.zone);
  if (!img) return;
  const lamp = lookOf(st.zone).lamp;
  const to = Math.min(scene.rows.length - 1, (cy + h + 66) >> 4);
  for (let r = Math.max(0, (cy >> 4) - 1); r <= to; r++) for (const p of scene.rows[r]) {
    const x = p.x - cx, y = p.y - cy;
    if (x < -34 || x > w + 34 || !st.explored[p.tile]) continue;
    q.push({ y: p.y - 7, draw: () => {
      if (!p.big) { low(c, img, p.art, p.v, x, y); return; }
      const behind = Math.abs(st.hx - p.x) < 28 && st.hy < p.y - 7 && st.hy > p.y - 58;
      if (behind) c.globalAlpha = 0.45;
      // Wind crosses the map as a slow wave, one pixel at a time.
      const gust = p.sway ? Math.round(Math.sin(t * (st.zone === 2 ? 2.6 : 1.3) - p.x / 46 + p.y / 90) * 0.9) : 0;
      big(c, img, p.art, x, y, gust);
      if (p.art === lamp && (Math.floor(t * 6) + p.x) % 11 === 0) box(c, '#ffffff', x, y - 40, 1, 2);
      if (behind) c.globalAlpha = 1;
    } });
  }
}

// ───────────────────────── landmarks and sites ─────────────────────────
const COLUMN: Record<number, number> = { 5: 11, 6: 11 };
/** Themed landmark. Returns false to keep the original art (Cookie Meadow, or while loading). */
export function themedLandmark(c: C, z: number, kind: LandmarkKind, x: number, y: number, t: number): boolean {
  const img = sceneArt(z);
  if (!img) return false;
  if (kind === 'ruins') {
    const col = COLUMN[z] ?? 12;
    for (const [dx, dy] of [[-1, -3], [1, -3], [-3, -2], [3, -2]]) big(c, img, col, x + dx * 16, y + dy * 16 + 7);
    return true;
  }
  const i = { hut: 0, tree: 1, spring: 2, pit: 3 }[kind];
  const foot = { hut: 1, tree: 2, spring: 6, pit: 20 }[kind];
  if (z === 1) { if (!drawMeadowMark(c, i, x, y + foot)) return false; }
  else c.drawImage(img, i * 96, 256, 96, 96, x - 48, y + foot - 94, 96, 96);
  if (kind === 'spring' || kind === 'pit') for (let j = 0; j < 4; j++) {
    const k = (t * 0.4 + j / 4) % 1;
    c.globalAlpha = Math.sin(k * Math.PI);
    box(c, lookOf(z).lampGlow, x - 18 + j * 12, Math.round(y - 30 - k * 20 + (kind === 'pit' ? 16 : 0)), 2, 2);
    c.globalAlpha = 1;
  }
  return true;
}
const SITES: Record<number, string[]> = { 8: ['winch', 'prism', 'mirror'], 9: ['harp', 'clock', 'mushroom'], 10: ['beacon', 'sled', 'tent'] };
export function themedSite(c: C, z: number, kind: string, x: number, y: number): boolean {
  const i = SITES[z]?.indexOf(kind) ?? -1, img = i < 0 ? null : sceneArt(z);
  if (!img) return false;
  c.drawImage(img, i * 96, SITE_ROW, 96, 96, x - 48, y - 102, 96, 96);
  return true;
}
