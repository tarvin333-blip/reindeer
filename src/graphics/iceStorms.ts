/**
 * The Ice Mage's two sky moves (PATCH 214 idea, PATCH 218 art; user: "make them beautiful animations").
 *  BLIZZARD    = WIND. The stage turns into a sideways storm; four curling waves of snow roll from the hero into the
 *                enemy, one per hit, break over it, and each leaves the drift against its body higher.
 *  POLAR NIGHT = LIGHT. Night falls, a moon rises, aurora curtains drop across the sky, then fold together and pour
 *                down on the enemy, who stands frozen as a dark shape inside the turning light. No ice, no crystals.
 * Waves, curtains, column and bursts are illustrated sprites (frost_storm.webp, PixelLab), one art px = one hero pixel.
 * Code times and moves them, and bends the curtains like cloth (`sway`, a rig on rows of the sprite).
 */
import type { FxStage } from './classFx';
import { makeAtlas, type Spr } from './spriteAtlas';
import { STORM } from './stormAtlas';

type C = CanvasRenderingContext2D;
export const STORM_PATH = `${import.meta.env.BASE_URL}assets/vfx/frost_storm.webp`;
export const storm = makeAtlas<keyof typeof STORM>(STORM_PATH, STORM);
const { put, at, spr } = storm;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };
const out = (v: number) => 1 - (1 - clamp(v)) ** 3;
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 4.13) * 43758.5; return v - Math.floor(v); };
const SNOW = { white: '#ffffff', light: '#d3efff', mid: '#8ccbf5' };

// ───────── BLIZZARD ─────────
export const BLIZZARD_MS = 2600;
/** When each wave of snow reaches the enemy (fractions of BLIZZARD_MS; combat.ts deals the four hits here). */
export const BLIZZARD_HITS = [0.27, 0.42, 0.57, 0.74];

export function drawBlizzard(p: number, s: FxStage | null): boolean {
  if (!s || !storm.ready()) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, hb, bb, ground } = s, U = u * 2, W = F.canvas.width, H = F.canvas.height, T = p * BLIZZARD_MS / 1000, floor = ground + U;
  // LV.1 a squall that reaches its knees, LV.3 waves as tall as it is, LV.5 a storm with a second sea behind it
  const lv = s.tier ?? 1, high = [0.42, 0.8, 1][lv];
  const power = smooth(p / 0.16) * (1 - smooth((p - 0.82) / 0.16));
  B.fillStyle = '#24548f'; B.globalAlpha = 0.22 * power * high; B.fillRect(0, 0, W, Math.round(H * 0.4)); B.globalAlpha = 0.5 * power * high; B.fillRect(0, Math.round(H * 0.4), W, H); B.globalAlpha = 1;

  // driven snow in three depths: slanting streaks that thin out towards the tail, wrapping round the stage
  for (let i = 0; i < [18, 42, 78][lv]; i++) {
    if (rnd(i + 800) > power * 1.1) continue;
    const depth = i % 3, c = depth === 0 ? B : F, sp = [0.9, 1.5, 2.4][depth] * (0.8 + rnd(i) * 0.5), len = [3, 5, 10][depth] * (0.7 + rnd(i + 200) * 0.7);
    const run = (rnd(i + 400) + T * sp) % 1.25, x = (run - 0.12) * W, y = (rnd(i + 600) * 1.15 - 0.1) * H + run * H * 0.2 + Math.sin(T * 5 + i) * 5 * u;
    for (let k = 0; k < len; k++) {
      const q = k / len; // 0 = tail
      c.globalAlpha = 0.25 + q * 0.65; c.fillStyle = q > 0.6 ? SNOW.white : depth ? SNOW.light : SNOW.mid;
      c.fillRect(Math.round(x - (len - k) * U), Math.round(y - (len - k) * 0.2 * U), U, U);
    }
  }
  F.globalAlpha = B.globalAlpha = 1;
  // ribbons of wind run through behind the fighters, a few in front of their feet, each curling up as it dies
  for (let i = 0; i < [2, 6, 9][lv]; i++) {
    const life = 0.62 + rnd(i + 910) * 0.25, t = T - 0.12 - i * 0.26, q = t / life;
    if (q <= 0 || q >= 1) continue;
    const near = i % 3 === 2, x = near ? hb.cx + hb.w * 0.8 + spr('gust')[2] * u + q * W * 0.4 : (0.05 + rnd(i + 900) * 0.45) * W + q * W * 0.55, y = near ? floor - 4 * u : H * (0.5 + rnd(i + 920) * 0.32);
    put(near ? F : B, u, at('gust', q ** 1.6), x, y, { a: Math.min(1, q * 6) * (near ? 0.9 : 0.75) });
  }

  // the drift climbs a step with each wave, then sinks away
  let pile = 0;
  BLIZZARD_HITS.forEach((h, k) => { pile += out((p - h - 0.01) / 0.07) * [0.3, 0.22, 0.2, 0.28][k]; });
  pile *= 1 - smooth((p - 0.87) / 0.12);
  if (pile > 0) put(F, u, spr('drift'), bb.cx - 2 * u, floor + 2 * u, { up: pile * high });

  const start = hb.cx + hb.w * 0.3 + spr('wall')[2] * u;
  BLIZZARD_HITS.forEach((h, k) => {
    const from = h - 0.17, q = (p - from) / (h - from), last = k === 3, stop = bb.cx - bb.w * 0.3;
    if (q > 0 && q < 1) {
      const e = q * q * 0.65 + q * 0.35; // gathers speed and height as it rolls
      const up = (last ? 1 : 0.8 + k * 0.05) * high * (0.25 + 0.75 * out(q * 1.4));
      if (lv > 1) put(B, u, spr('wall', Math.floor(T * 17) + 4), start + (stop - start) * e + 34 * u, floor - 14 * u, { up, a: Math.min(0.9, q * 5) });
      put(F, u, spr('wall', Math.floor(T * 17)), start + (stop - start) * e, floor, { up, a: Math.min(1, q * 5) });
    }
    // breaks over the enemy: the crest throws itself up, collapses and runs out along the floor
    const b = (p - h) / (last ? 0.2 : 0.15);
    if (b >= 0 && b < 1) {
      put(F, u, at('break', b, 3), stop + out(b) * 16 * u, floor + (last ? 0 : 10 - k * 2) * u, { up: lv ? 1 : 0.5 });
      if (lv && b < 0.75) put(B, u, at('snow', b / 0.75), bb.cx, bb.cy, { air: true });
    }
  });
  // the last wave is a whiteout for a moment
  const w = (p - BLIZZARD_HITS[3]) / 0.09;
  if (lv > 1 && w >= 0 && w < 1) { F.globalAlpha = 0.6 * (1 - w) ** 2; F.fillStyle = SNOW.white; F.fillRect(0, 0, W, H); F.globalAlpha = 1; }
  return true;
}

// ───────── POLAR NIGHT ─────────
export const POLAR_MS = 3000;
export const POLAR = { night: 0.1, sky: 0.26, fold: 0.29, hit: 0.4, lift: 0.88 };
let wrap = true;
/** The enemy was already locked in a crystal: the light falls, but does not wrap it a second time. */
export function polarWrap(on: boolean): void { wrap = on; }

/** A curtain hung from the sky and bent like cloth: every row leans a little later than the one above it. */
function sway(c: C, u: number, [sx, sy, w, h]: Spr, x: number, top: number, t: number, drop: number, a: number, wide = 1): void {
  const U = u * 2, rows = Math.min(h, Math.ceil(h * drop)), W = w * U * wide;
  if (rows <= 0 || a <= 0) return;
  c.save(); c.imageSmoothingEnabled = false; c.globalAlpha *= a;
  for (let r = 0; r < rows; r += 2) {
    const q = r / h, dx = (Math.sin(t * 2.1 - q * 3.4) * 7 + Math.sin(t * 3.7 - q * 6) * 2.5) * q * u;
    // the hem is always the last thing seen: while it drops, the sprite slides down from above the stage
    const src = h - rows + r, n = Math.min(2, h - src);
    c.drawImage(storm.img, sx, sy + src, w, n, Math.round(x - W / 2 + dx), Math.round(top) + r * U, Math.round(W), n * U);
  }
  c.restore();
}

export function drawPolarNight(p: number, s: FxStage | null): boolean {
  if (!s || !storm.ready()) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, bb, ground } = s, U = u * 2, K = POLAR, W = B.canvas.width, H = B.canvas.height, T = p * POLAR_MS / 1000, floor = ground + U;
  const lift = 1 - smooth((p - K.lift) / (1 - K.lift)), dark = smooth(p / K.night);

  // night comes down from the top with a dithered edge; lighter over the HP panels so they stay readable
  const rows = Math.ceil(H / U), edge = dark * (rows + 4), solid = Math.max(0, Math.min(rows, Math.floor(edge - 4)));
  B.fillStyle = '#0c1036';
  for (let r = 0; r < solid; r++) { B.globalAlpha = lift * (0.42 + 0.46 * smooth((r / rows - 0.3) / 0.16)); B.fillRect(0, r * U, W, U); }
  B.globalAlpha = 0.86 * lift;
  if (solid < rows) for (let r = solid; r < Math.min(rows, solid + 4); r++) for (let x = (r % 2) * 2; x < W / U; x += r - solid < 2 ? 2 : 4) B.fillRect(x * U, r * U, U, U);
  B.globalAlpha = 1;

  // stars, each with its own blink
  for (let i = 0; i < 26; i++) {
    const on = clamp((p - 0.05 - rnd(i) * 0.14) / 0.04) * lift, tw = Math.abs(Math.sin(T * (1.5 + rnd(i + 3) * 3) + i)), x = rnd(i + 10) * W, y = (0.3 + rnd(i + 30) * 0.5) * H;
    if (i % 6 === 0) put(B, u, at('star', tw * 0.99), x, y, { air: true, a: on });
    else { B.globalAlpha = on * (0.4 + tw * 0.6); B.fillStyle = i % 5 ? '#dfe9ff' : '#ffe9b8'; B.fillRect(Math.round(x), Math.round(y), U, U); B.globalAlpha = 1; }
  }
  // the moon rises between the two fighters
  const rise = out((p - 0.04) / 0.24);
  if (rise > 0) put(B, u, spr('moon'), W * 0.47, ground - (10 + rise * 38) * u, { air: true, a: rise * lift });

  // aurora: curtains drop across the sky, sway, then gather over the enemy and pour down
  const f = clamp((p - K.fold) / (K.hit - K.fold)) ** 2, gone = smooth((p - K.hit) / 0.06), n = 5, frame = Math.floor(T * 12);
  if (gone < 1) for (let i = 0; i < n; i++) {
    const open = out((p - K.night * 0.6 - i * 0.025) / 0.17), cw = spr('aurora')[2] * U, x = ((i + 0.5) / n) * W + Math.sin(T * 1.3 + i) * 6 * u;
    const far = i % 2 === 0, tx = x + (bb.cx - x) * f, top = -(far ? 26 : 10) * u + f * 6 * u;
    sway(f > 0.6 && !far ? F : B, u, spr('aurora', frame + i * 5), tx, top, T + i * 1.7, open, (far ? 0.62 : 0.88) * (1 - gone), Math.max(0.5, (W / n / cw) * 1.25 * (1 - f * 0.45)));
  }
  // the light falls in one column; the enemy stands frozen inside it, the far side behind the dark shape, a veil in front
  const fall = clamp((p - K.hit + 0.035) / 0.035);
  if (fall > 0 && p < K.lift + 0.1) {
    const off = clamp((p - K.lift) / 0.1), art = off > 0 ? at('end', off) : spr('beam', Math.floor(T * 14)), hold = wrap || p < K.hit + 0.12;
    if (hold) for (const [c, a] of [[B, 1], [F, 0.3]] as [C, number][]) {
      if (fall < 1) { // it comes down from the top of the stage
        c.save(); c.beginPath(); c.rect(0, 0, W, Math.round(floor * fall * fall)); c.clip();
        put(c, u, art, bb.cx, floor, { a }); c.restore();
      } else put(c, u, art, bb.cx, floor, { a: a * (1 - off * off) });
    }
  }
  if (p >= K.hit) {
    const q = (p - K.hit) / 0.2;
    if (q < 1) { put(F, u, at('land', q), bb.cx - bb.w * 0.42, floor); put(F, u, at('land', q), bb.cx + bb.w * 0.42, floor, { flip: true }); }
    const w = (p - K.hit) / 0.05;
    if (w < 1) { F.globalAlpha = 0.45 * (1 - w) ** 2; F.fillStyle = '#d6fff0'; F.fillRect(0, 0, W, H); F.globalAlpha = 1; }
    // the night sky shows inside the frozen shape
    if (wrap) for (let i = 0; i < 7; i++) {
      const tw = Math.sin(T * 4 + i * 1.9); if (tw < 0) continue;
      put(F, u, at('star', tw * 0.7), bb.cx + (rnd(i + 70) - 0.5) * bb.w * 0.6, bb.top + bb.h * (0.2 + rnd(i + 80) * 0.7), { air: true, a: tw * lift });
    }
  }
  return true;
}

/** Draw every sprite once behind the loading screen, so the first cast does not hitch. */
export function warmStorm(): void {
  if (!storm.ready()) return;
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 100;
  const c = cv.getContext('2d')!;
  for (const n of Object.keys(STORM) as (keyof typeof STORM)[]) put(c, 1, spr(n), 100, 90);
}
