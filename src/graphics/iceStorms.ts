/**
 * The Ice Mage's two sky moves (PATCH 214, user: "grand, and different from the other skills").
 *  BLIZZARD    = WIND. The whole stage turns into a sideways storm; four walls of snow roll from the hero into the
 *                enemy, one per hit, and each leaves the drift against its body higher.
 *  POLAR NIGHT = LIGHT. Night falls, a moon rises, aurora curtains unroll across the sky, then fold together and pour
 *                down on the enemy, who stands frozen as a dark shape inside the turning light. No ice, no crystals.
 * One square = half a hero pixel, no outlines.
 */
import type { FxStage } from './classFx';

type C = CanvasRenderingContext2D;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const out = (v: number) => 1 - (1 - v) ** 3;
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 4.13) * 43758.5; return v - Math.floor(v); };
const SNOW = { white: '#ffffff', light: '#d3efff', mid: '#8ccbf5', deep: '#4c8fd6' };

// ───────── BLIZZARD ─────────
export const BLIZZARD_MS = 2600;
/** When each wall of snow reaches the enemy (fractions of BLIZZARD_MS; combat.ts deals the four hits here). */
export const BLIZZARD_HITS = [0.27, 0.42, 0.57, 0.74];

/** One rolling wall of driven snow. `x` = its crest at the floor, leaning forward and curling over at the top. */
function wall(c: C, u: number, x: number, ground: number, h: number, seed: number, t: number, a: number): void {
  for (let r = 0; r < h; r++) {
    const q = r / h, belly = Math.sin(q * Math.PI * 0.9) * 9 + q * q * 13;       // bulging front, the lip hangs over
    const lead = x + (belly + Math.round(rnd(seed + r + Math.floor(t * 26)) * 3)) * u, y = ground - (r + 1) * u;
    const len = (16 + rnd(seed * 3 + Math.floor(r / 2)) * 34) * (1 - q * 0.45);   // torn into streaks behind
    c.globalAlpha = a;
    c.fillStyle = SNOW.white; c.fillRect(Math.round(lead - len * 0.3 * u), y, Math.round(len * 0.3) * u, u);
    c.fillStyle = r % 3 ? SNOW.light : SNOW.mid; c.fillRect(Math.round(lead - len * 0.62 * u), y, Math.round(len * 0.33) * u, u);
    if (rnd(seed + r * 7) > 0.35) { c.globalAlpha = a * 0.6; c.fillStyle = SNOW.mid; c.fillRect(Math.round(lead - len * u), y, Math.round(len * 0.4) * u, u); }
  }
  c.globalAlpha = 1;
}
/** Snow packed against the enemy: a long slope on the windward side, a steep one behind. */
function drift(c: C, u: number, cx: number, w: number, ground: number, h: number, a: number): void {
  if (h < 1) return;
  c.globalAlpha = a;
  const L = Math.round(w * 1.15), R = Math.round(w * 0.75);
  for (let i = -L; i <= R; i++) {
    const q = i < 0 ? 1 + i / L : 1 - i / R, top = Math.round(h * Math.sin(clamp(q) * 1.571) ** 1.25 * (0.88 + 0.12 * Math.sin(i * 0.23 + 1)) + (q > 0.05 ? rnd(Math.floor(i / 3) + 60) * 1.4 : 0));
    if (top < 1) continue;
    const x = Math.round(cx + i * u);
    c.fillStyle = SNOW.white; c.fillRect(x, ground - top * u, u, Math.min(3, top) * u);
    if (top > 3) { c.fillStyle = SNOW.light; c.fillRect(x, ground - (top - 3) * u, u, (top - 3) * u); }
    const low = Math.round(top * 0.3 + Math.sin(i * 0.31) * 1.5 + Math.max(0, i) * 0.12); // soft blue in the hollows
    if (top > 5 && low > 0) { c.fillStyle = SNOW.mid; c.fillRect(x, ground - Math.min(low, top - 3) * u, u, Math.min(low, top - 3) * u); }
  }
  c.globalAlpha = 1;
}

export function drawBlizzard(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, hb, bb, ground } = s, W = F.canvas.width, H = F.canvas.height, T = p * BLIZZARD_MS / 1000;
  const power = smooth(clamp(p / 0.16)) * (1 - smooth(clamp((p - 0.82) / 0.16)));
  B.fillStyle = '#24548f'; B.globalAlpha = 0.22 * power; B.fillRect(0, 0, W, Math.round(H * 0.4)); B.globalAlpha = 0.5 * power; B.fillRect(0, Math.round(H * 0.4), W, H); B.globalAlpha = 1;

  // driven snow in three depths: long tapered streaks, slanting down, wrapping round the stage
  const n = 132;
  for (let i = 0; i < n; i++) {
    const depth = i % 3, c = depth === 0 ? B : F, sp = [0.9, 1.5, 2.5][depth] * (0.8 + rnd(i) * 0.5), len = [7, 13, 26][depth] * (0.6 + rnd(i + 200) * 0.8);
    const run = (rnd(i + 400) + T * sp) % 1.25, x = (run - 0.12) * W, y = (rnd(i + 600) * 1.15 - 0.1) * H + run * H * 0.2 + Math.sin(T * 5 + i) * 3 * u;
    if (rnd(i + 800) > power * 1.1) continue;
    for (let k = 0; k < len; k++) {
      const q = k / len; // 0 = tail
      c.globalAlpha = (0.25 + q * 0.7) * (depth === 2 ? 0.85 : 0.7);
      c.fillStyle = q > 0.6 ? SNOW.white : depth ? SNOW.light : SNOW.mid;
      const th = depth === 2 && q > 0.45 && q < 0.9 ? 2 : 1;
      c.fillRect(Math.round(x - (len - k) * u), Math.round(y - (len - k) * 0.2 * u), u, th * u);
    }
  }
  F.globalAlpha = 1;

  // long ribbons of wind snake through behind the fighters, each with a curl at its head
  for (let i = 0; i < 9; i++) {
    const run = (rnd(i + 900) + T * (0.75 + rnd(i + 910) * 0.5)) % 1.5, head = (run - 0.1) * W, y0 = (0.42 + rnd(i + 920) * 0.52) * H, len = 60 + rnd(i + 930) * 50, c = i % 3 ? B : F;
    for (let k = 0; k < len; k++) {
      const q = k / len, th = Math.max(1, Math.round(Math.sin(q * Math.PI) * 3));
      c.globalAlpha = power * (0.25 + 0.6 * q); c.fillStyle = q > 0.7 ? SNOW.white : SNOW.light;
      c.fillRect(Math.round(head - (len - k) * u), Math.round(y0 + Math.sin(k * 0.075 + i * 2 + T * 4) * 6 * u), u, th * u);
    }
    const hy = y0 + Math.sin(len * 0.075 + i * 2 + T * 4) * 6 * u; // the curl
    for (let k = 0; k < 26; k++) { const a = 1.57 - k * 0.2, r = 7 - k * 0.2; c.globalAlpha = power * (0.85 - k * 0.02); c.fillRect(Math.round(head + Math.cos(a) * r * u), Math.round(hy + (Math.sin(a) * r - 7) * u), u, u); }
  }
  F.globalAlpha = B.globalAlpha = 1;

  // the drift climbs a step with each wall, then slides away
  const start = hb.cx + hb.w * 0.2, bodyU = bb.w / u;
  let pile = 0;
  BLIZZARD_HITS.forEach((h, k) => { pile += out(clamp((p - h) / 0.05)) * [0.12, 0.1, 0.1, 0.14][k]; });
  const melt = smooth(clamp((p - 0.88) / 0.12)), high = pile * (bb.h / u) * (1 - melt);
  drift(F, u, bb.cx, bodyU, ground + u, high, 1);

  BLIZZARD_HITS.forEach((h, k) => {
    const from = h - 0.13, q = (p - from) / (h - from), last = k === 3;
    const tall = (last ? 1.35 : 0.8 + k * 0.12) * (bb.h / u);
    if (q > 0 && q < 1) {
      const e = q * q * 0.75 + q * 0.25; // gathers speed
      wall(F, u, start + (bb.cx - bb.w * 0.5 - start) * e, ground, Math.round(tall * (0.35 + 0.65 * out(q))), k * 50, T, Math.min(1, q * 4));
    }
    // breaks over the enemy: the wall tears open and streams past on both sides
    const b = (p - h) / 0.1;
    if (b >= 0 && b < 1) for (let i = 0; i < (last ? 40 : 24); i++) {
      const a = -1.35 + rnd(i + k * 40) * 1.75, far = out(b) * (26 + rnd(i + 90) * (last ? 62 : 40)), len = (5 + rnd(i + 20) * 12) * (1 - b);
      const x = bb.cx - bb.w * 0.4 + Math.cos(a) * far * u, y = bb.cy + bb.h * 0.15 + (Math.sin(a) * far + b * b * 14) * u;
      for (let r = 0; r < len; r++) { F.fillStyle = r < len * 0.4 ? SNOW.white : i % 2 ? SNOW.light : SNOW.mid; const th = r < len * 0.35 ? 2 : 1; F.fillRect(Math.round(x - Math.cos(a) * r * u), Math.round(y - Math.sin(a) * r * u), th * u, th * u); }
    }
  });
  // the last wall is a whiteout for a moment
  const w = (p - BLIZZARD_HITS[3]) / 0.09;
  if (w >= 0 && w < 1) { F.globalAlpha = 0.75 * (1 - w) ** 2; F.fillStyle = SNOW.white; F.fillRect(0, 0, W, H); F.globalAlpha = 1; }
  return true;
}

// ───────── POLAR NIGHT ─────────
export const POLAR_MS = 3000;
export const POLAR = { night: 0.1, sky: 0.26, fold: 0.29, hit: 0.4, lift: 0.88 };
const AURORA = [['#c9ffe9', '#3fe3ae', '#2f9fd8', '#7a55e8'], ['#d6fff4', '#38d6c8', '#4c7fe8', '#a04fe0'], ['#e6ffd9', '#6cf0a0', '#2fb8c8', '#5a62ee']];
let wrap = true;
/** The enemy was already locked in a crystal: the light falls, but does not wrap it a second time. */
export function polarWrap(on: boolean): void { wrap = on; }

/** One ray of a curtain: bright hem at the bottom, fading through green and blue to violet. */
function ray(c: C, u: number, x: number, foot: number, h: number, pal: string[], a: number): void {
  const parts = [[0, 0.07, 1], [0.07, 0.42, 0.72], [0.42, 0.72, 0.46], [0.72, 1, 0.24]];
  parts.forEach(([f, t, al], i) => {
    const y1 = Math.round(foot - f * h) , y0 = Math.round(foot - t * h);
    c.globalAlpha = a * al; c.fillStyle = pal[i];
    c.fillRect(Math.round(x), y0 * u, u, Math.max(1, y1 - y0) * u);
  });
}

export function drawPolarNight(p: number, s: FxStage | null): boolean {
  if (!s) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, bb, ground } = s, K = POLAR, W = B.canvas.width, H = B.canvas.height, T = p * POLAR_MS / 1000;
  const lift = 1 - smooth(clamp((p - K.lift) / (1 - K.lift))), dark = smooth(clamp(p / K.night));

  // night comes down from the top with a dithered edge
  const edge = dark * (H / u + 8), rows = Math.ceil(H / u);
  B.fillStyle = '#0c1036';
  const solid = Math.max(0, Math.min(rows, Math.floor(edge - 8)));
  // lighter over the HP panels so they stay readable, full night below them
  for (let r = 0; r < solid; r++) { B.globalAlpha = lift * (0.42 + 0.46 * smooth(clamp((r / rows - 0.3) / 0.16))); B.fillRect(0, r * u, W, u); }
  B.globalAlpha = 0.86 * lift;
  if (solid < rows) for (let r = solid; r < Math.min(rows, solid + 8); r++) for (let x = (r % 2) * 2; x < W / u; x += r - solid < 4 ? 2 : 4) B.fillRect(x * u, r * u, u, u);

  // stars, each with its own blink
  for (let i = 0; i < 44; i++) {
    const on = clamp((p - 0.05 - rnd(i) * 0.14) / 0.04) * lift, tw = 0.45 + 0.55 * Math.abs(Math.sin(T * (1.5 + rnd(i + 3) * 3) + i)), x = Math.round(rnd(i + 10) * W), y = Math.round((0.3 + rnd(i + 30) * 0.55) * H);
    B.globalAlpha = on * tw; B.fillStyle = i % 4 ? '#dfe9ff' : '#ffe9b8';
    B.fillRect(x, y, u, u);
    if (i % 7 === 0 && tw > 0.8) { B.fillRect(x - u, y, 3 * u, u); B.fillRect(x, y - u, u, 3 * u); }
  }
  // the moon rises between the two fighters
  const rise = out(clamp((p - 0.04) / 0.22)), R = 17, mx = W * 0.5, my = ground - (6 + rise * 34) * u;
  for (let r = -R; r <= R; r++) {
    const w = Math.round(Math.sqrt(R * R - r * r)), y = Math.round(my + r * u);
    if (y > ground - 6 * u) break;
    B.globalAlpha = rise * lift;
    B.fillStyle = '#c3d3f5'; B.fillRect(Math.round(mx - w * u), y, w * 2 * u, u);
    const lit = Math.round(w * 2 * 0.76); B.fillStyle = '#f4f7ff'; B.fillRect(Math.round(mx - w * u), y, lit * u, u);
  }
  B.fillStyle = '#d5e0f8';
  if (rise > 0.6) for (const [dx, dy, d] of [[-7, -5, 4], [2, 3, 5], [-4, 8, 3], [5, -8, 3]]) for (let r = 0; r < d; r++) { const cut = r === 0 || r === d - 1 ? 1 : 0; B.fillRect(Math.round(mx + (dx + cut) * u), Math.round(my + (dy + r) * u), (d - cut * 2) * u, u); }

  // aurora: three curtains unroll, sway, then fold together over the enemy and pour down
  const fold = clamp((p - K.fold) / (K.hit - K.fold)), f = fold * fold, open = smooth(clamp((p - K.night * 0.7) / (K.sky - K.night * 0.7)));
  const cols = Math.ceil(W / u), gone = clamp((p - K.hit) / 0.07), cx = bb.cx / u, floor = ground / u;
  if (gone < 1) AURORA.forEach((pal, k) => {
    for (let i = 0; i < cols; i++) {
      const at = k === 1 ? 1 - i / cols : i / cols;
      if (at > open * 1.05) continue;
      const wave = Math.sin(i * 0.045 + T * 1.7 + k * 2.1) * 9 + Math.sin(i * 0.12 - T * 2.3 + k) * 3.5;
      const thread = 0.55 + 0.45 * Math.sin(i * 0.5 + Math.sin(i * 0.07 + T * 2) * 5 + k); // folds of the cloth
      const foot = rows * (0.56 + k * 0.075) + wave, h = (34 + 16 * Math.sin(i * 0.06 + T * 2.6 + k * 1.7)) * (0.7 + thread * 0.45);
      const x = i + (cx + (i - cx) * 0.1 - i) * f, y = foot + (floor - foot) * f;
      ray(fold > 0.55 && i % 2 ? F : B, u, x * u, y, h * (1 + f * 1.1), pal, (0.3 + thread * 0.6) * (1 - gone) * Math.min(1, (open * 1.05 - at) * 9));
    }
  });
  // the light lands: a flash along the floor, spreading out and dying
  const ring = clamp((p - K.hit) / 0.12);
  if (p >= K.hit && ring < 1) for (let i = 0; i < 90; i++) {
    const a = (i / 90) * 6.283, d = out(ring) * 62, c = Math.sin(a) > 0 ? F : B;
    c.globalAlpha = (1 - ring) * 0.95; c.fillStyle = AURORA[i % 3][ring < 0.4 ? 0 : 1];
    c.fillRect(Math.round(bb.cx + Math.cos(a) * d * u), Math.round(ground + Math.sin(a) * d * 0.16 * u), 3 * u, u);
  }
  // frozen inside a slowly turning veil of light; the far half behind the dark shape, the near half in front
  if (p >= K.hit && wrap) {
    const up = out(clamp((p - K.hit) / 0.06)), off = clamp((p - K.lift) / 0.09), RX = bb.w * 0.72 / u, tall = bb.h * 1.12 / u;
    for (let i = 0; i < 270; i++) {
      const a = (i / 270) * 6.283 + T * 0.9, near = Math.sin(a) > 0, thread = 0.5 + 0.5 * Math.sin(i * 0.5 + Math.sin(T * 2 + i * 0.07) * 3), pal = AURORA[Math.floor(i / 90)];
      const h = tall * up * (0.62 + 0.38 * thread) * (1 + 0.12 * Math.sin(i * 0.14 - T * 3)), foot = floor + Math.sin(a) * 5 - off * 34;
      ray(near ? F : B, u, bb.cx + Math.cos(a) * RX * (1 + off * 0.5) * u, foot, h, pal, (near ? 0.34 : 0.8) * (0.35 + thread * 0.65) * (1 - off));
    }
    // the night sky shows inside the frozen shape
    for (let i = 0; i < 12; i++) {
      const tw = Math.sin(T * 4 + i * 1.9); if (tw < 0) continue;
      F.globalAlpha = tw * (1 - off) * up; F.fillStyle = '#ffffff';
      const x = Math.round(bb.cx + (rnd(i + 70) - 0.5) * bb.w * 0.62), y = Math.round(bb.top + bb.h * (0.2 + rnd(i + 80) * 0.7));
      F.fillRect(x, y, u, u);
      if (i % 3 === 0) { F.fillRect(x - u, y, 3 * u, u); F.fillRect(x, y - u, u, 3 * u); }
    }
  }
  F.globalAlpha = 1; B.globalAlpha = 1;
  return true;
}
