/**
 * Class effects (PATCH 183): one atlas, one 64px strip per effect, drawn on the screen-resolution layers.
 * Timings are fractions of the effect; `CLASS_HIT` is the frame where the damage lands (combat.ts waits for it).
 */
import { sharedImage } from './assetLoader';
import type { BodyBox } from './bodyAnchor';

type C = CanvasRenderingContext2D;
export const CLASS_FX_PATH = `${import.meta.env.BASE_URL}assets/vfx/class_fx.webp`;
const img = sharedImage(CLASS_FX_PATH);
/** Atlas rows. `arrow` holds a single still frame, the others nine. */
export const ROW = { reap: 0, scythe: 1, skull: 2, chain: 3, trap: 4, rain: 5, star: 6, twist: 7, claw: 8, lotus: 9, flame: 10, eagle: 11, arrow: 12 };
export type ClassFx = 'skill_reap' | 'skill_execute' | 'skill_chain' | 'skill_snare' | 'skill_pierce' | 'skill_volley' | 'skill_barrage'
  | 'reap_hit' | 'arrow_hit' | 'skill_freeze' | 'boss_hit' | 'archer_skill' | 'scythe_skill';
export const CLASS_MS: Record<string, number> = {
  skill_reap: 1050, skill_execute: 1500, skill_chain: 1200, skill_snare: 1200, skill_pierce: 950, skill_volley: 1250, skill_barrage: 1400
};
export const CLASS_HIT: Record<string, number> = {
  skill_reap: 0.3, skill_execute: 0.44, skill_chain: 0.36, skill_snare: 0.24, skill_pierce: 0.34, skill_volley: 0.36
};
export const classFxImage = img;
export interface FxStage { front: C; back: C; half: number; hb: BodyBox; bb: BodyBox; ground: number }

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeIn = (v: number) => v * v * v;
const easeOut = (v: number) => 1 - (1 - v) ** 3;
const smooth = (v: number) => v * v * (3 - 2 * v);

interface Opt { a?: number; flip?: boolean; k?: number; foot?: boolean; show?: number }
/** Frame `f` of a row centred on x / y (or standing on y). `k` scales the hero half-pixel, `show` reveals from the bottom. */
function cel(c: C, s: FxStage, row: number, f: number, x: number, y: number, o: Opt = {}): void {
  const u = Math.max(1, Math.round(s.half * (o.k ?? 1))), S = 64 * u, a = o.a ?? 1, show = Math.round(64 * clamp(o.show ?? 1));
  if (a <= 0 || !show) return;
  c.save();
  c.globalAlpha *= Math.min(1, a);
  c.translate(Math.round(x), Math.round(o.foot ? y - S : y - S / 2));
  if (o.flip) c.scale(-1, 1);
  c.drawImage(img, Math.min(8, Math.max(0, f)) * 64, row * 64, 64, show, -S / 2, o.foot ? S - show * u : 0, S, show * u);
  c.restore();
}
/** Frames `from`..8 spread over q = 0..1, easing out so the bright frames hold longest. */
const play = (q: number, from = 0) => from + Math.floor(clamp(q) ** 1.25 * (8.99 - from));

function arrowFlight(s: FxStage, q: number, dy = 0, k = 1): void {
  if (q <= 0 || q >= 1) return;
  const e = easeIn(q) * 0.75 + q * 0.25, x0 = s.hb.cx + s.hb.w * 0.6, y0 = s.hb.cy;
  const x = x0 + (s.bb.cx - s.bb.w * 0.1 - x0) * e, y = y0 + (s.bb.cy + dy - y0) * e - Math.sin(q * Math.PI) * 5 * s.half;
  // Two fading echoes keep the fast flight readable.
  for (const [lag, a] of [[0.16, 0.2], [0.08, 0.45]]) if (q > lag) {
    const g = easeIn(q - lag) * 0.75 + (q - lag) * 0.25;
    cel(s.front, s, ROW.arrow, 0, x0 + (s.bb.cx - x0) * g, y + 2 * s.half, { a, k });
  }
  cel(s.front, s, ROW.arrow, 0, x, y, { k });
}
/** A bundle of arrows drops along its own slope and stays stuck in the floor. */
function volley(s: FxStage, q: number, dx: number, k = 1): void {
  if (q <= 0 || q >= 1) return;
  const land = 0.26, x = s.bb.cx + dx * s.bb.w, foot = s.ground + 8 * s.half;
  if (q < land) {
    const e = 1 - easeIn(q / land), up = foot + 20 * s.half;
    cel(s.front, s, ROW.rain, 0, x - up * e * 0.55, foot - up * e, { foot: true, flip: true, k, a: 0.95 });
  } else cel(s.front, s, ROW.rain, play((q - land) / (1 - land)), x, foot, { foot: true, flip: true, k, a: (1 - q) / 0.18 });
}

/** Returns false until the atlas is ready, so the caller can fall back to code-drawn shapes. */
export function drawClassFx(type: string, p: number, s: FxStage | null): boolean {
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p < 0 || p >= 1) return true;
  const { front: F, back: B, hb, bb, ground, half } = s, hit = CLASS_HIT[type] ?? 0.3, q = (p - hit) / (1 - hit);
  switch (type) {
    case 'reap_hit': // Winter Reaper's plain strike
      cel(F, s, ROW.reap, play(p / 0.95), bb.cx - bb.w * 0.15 + easeOut(p) * bb.w * 0.25, bb.cy, { k: 1 });
      return true;
    case 'arrow_hit':
      cel(F, s, ROW.star, play(p), bb.cx, bb.cy);
      return true;
    case 'boss_hit': // three crimson rakes tear across the hero
      cel(F, s, ROW.claw, play((p - 0.06) / 0.94), hb.cx, hb.cy, { show: p < 0.12 ? p / 0.12 : 1, a: (1 - p) / 0.4 });
      return true;
    case 'skill_reap': // the crescent leaves the blade, grows and cuts through
      if (q < 0) {
        const e = easeIn(p / hit);
        for (const lag of [0.18, 0]) cel(F, s, ROW.reap, 0, hb.cx + hb.w * 0.5 + (bb.cx - hb.cx - hb.w * 0.5) * Math.max(0, e - lag), bb.cy, { a: lag ? 0.35 : 0.4 + 0.6 * e, k: 1 });
      } else {
        cel(F, s, ROW.reap, play(q), bb.cx + easeOut(q) * bb.w * 0.35, bb.cy, { k: 1.5 });
        if (q > 0.14) cel(F, s, ROW.reap, play((q - 0.14) / 0.86, 1), bb.cx - easeOut(q) * bb.w * 0.25, bb.cy, { k: 1, flip: true, a: 0.85 });
      }
      return true;
    case 'skill_execute': { // a laughing skull marks the enemy, then the ghost scythe falls
      const loom = clamp(p / 0.24), f = Math.min(8, Math.floor(p * 13));
      cel(F, s, ROW.skull, f, bb.cx, bb.top + half * (16 - 12 * easeOut(loom)), { k: 1.5, a: Math.min(smooth(loom) * 0.88, (hit + 0.08 - p) / 0.1) });
      if (p > 0.26 && q < 0) {
        const e = 1 - easeIn((p - 0.26) / (hit - 0.26));
        cel(F, s, ROW.scythe, 0, bb.cx - e * bb.w * 0.9, bb.cy - e * (bb.cy + 32 * half), { k: 1.5 });
      } else if (q >= 0) {
        cel(F, s, ROW.reap, play(q * 1.15), bb.cx, bb.cy, { k: 1.5 });
        cel(F, s, ROW.scythe, play(q), bb.cx, bb.cy, { k: 1.5 });
        cel(F, s, ROW.flame, play(q), bb.cx, ground + 3 * half, { foot: true, show: easeOut(clamp(q / 0.2)), a: (1 - q) / 0.35 });
      }
      return true;
    }
    case 'skill_chain': { // chains shoot in from both sides, pull tight, then burst
      const size = 1.5, w = 64 * Math.max(1, Math.round(half * size));
      if (q < 0) {
        const open = easeOut(clamp(p / 0.2)) * w / 2, x0 = Math.round(bb.cx - w / 2), pull = p > 0.2 ? Math.round(Math.sin(p * 190)) * half : 0;
        F.save(); F.beginPath(); F.rect(x0, 0, open, 9999); F.rect(x0 + w - open, 0, open + 1, 9999); F.clip();
        cel(F, s, ROW.chain, 0, bb.cx + pull, bb.cy, { k: size });
        F.restore();
      } else cel(F, s, ROW.chain, play(q, 1), bb.cx, bb.cy, { k: size });
      return true;
    }
    case 'skill_snare': { // the trap bites the feet: spikes behind, jaws in front
      const show = easeOut(clamp(p / 0.14)), jolt = Math.abs(q) < 0.06 ? 2 * half : 0;
      cel(F, s, ROW.trap, q < 0 ? 6 : play(q), bb.cx, ground + 16 * half - jolt, { foot: true, show, a: (1 - p) / 0.18, k: 1.75 });
      if (q >= 0) cel(B, s, ROW.lotus, play(q, 1), bb.cx, ground + 4 * half, { foot: true, k: 1.25, a: (1 - q) / 0.3 });
      return true;
    }
    case 'skill_pierce': {
      const draw = 0.12;
      if (p < draw) cel(F, s, ROW.star, 0, hb.cx + hb.w * 0.6, hb.cy, { a: smooth(p / draw), k: 0.5 });
      else if (q < 0) arrowFlight(s, (p - draw) / (hit - draw), 0, 1.25);
      else cel(F, s, ROW.star, play(q), bb.cx, bb.cy, { k: 1.25 });
      return true;
    }
    case 'skill_barrage': // six arrows; combat.ts lands them every 120 ms from 320 ms
      for (let i = 0; i < 6; i++) {
        const ms = p * CLASS_MS.skill_barrage - (320 + i * 120), dy = ((i * 5) % 7 - 3) * 0.1 * bb.h;
        if (ms < 0) arrowFlight(s, 1 + ms / 260, dy);
        else if (ms < 380) cel(F, s, ROW.star, play(ms / 380), bb.cx + ((i * 3) % 5 - 2) * 0.1 * bb.w, bb.cy + dy, { k: i === 5 ? 1.5 : 1 });
      }
      return true;
    case 'skill_volley':
      volley(s, (p - 0.1) / 0.9, -0.5);
      volley(s, (p - 0.14) / 0.86, 0.05);
      volley(s, (p - 0.18) / 0.82, 0.55);
      if (q >= 0) cel(F, s, ROW.star, play(q * 1.8), bb.cx, bb.cy, { a: q < 0.55 ? 0.85 : 0 });
      return true;
    case 'skill_freeze': // ice lotus closes around the feet as the crystal forms
      cel(B, s, ROW.lotus, p < 0.5 ? Math.floor(p * 4) : play((p - 0.5) * 2, 2), bb.cx, ground + 5 * half, { foot: true, show: easeOut(clamp(p / 0.2)), k: 1.5, a: (1 - p) / 0.25 });
      cel(F, s, ROW.lotus, p < 0.5 ? Math.floor(p * 4) : play((p - 0.5) * 2, 2), bb.cx, ground + 8 * half, { foot: true, show: easeOut(clamp((p - 0.08) / 0.2)) * 0.62, a: (1 - p) / 0.25 });
      return true;
    case 'archer_skill': { // a golden eagle rises, dives, and the storm of arrows follows
      const dive = clamp((p - 0.3) / 0.14), rise = easeOut(clamp(p / 0.22)), wing = Math.floor(p * 26) % 9;
      if (dive < 1) {
        const x0 = hb.cx, y0 = hb.cy - half * 14 * rise, e = easeIn(dive);
        cel(dive ? F : B, s, ROW.eagle, wing, x0 + (bb.cx - x0) * e, y0 + (bb.cy - y0) * e, { k: 1.5 + 0.5 * rise, a: smooth(clamp(p / 0.1)) });
      }
      cel(B, s, ROW.twist, Math.floor(p * 40) % 9, bb.cx, ground + 4 * half, { foot: true, k: 1.75, a: Math.min((p - 0.42) / 0.06, (0.94 - p) / 0.12) });
      for (let i = 0; i < 4; i++) volley(s, (p - 0.42 - i * 0.07) / 0.36, [-0.6, 0.5, -0.1, 0.8][i]);
      cel(F, s, ROW.star, play((p - 0.44) / 0.24), bb.cx, bb.cy, { k: 2, a: p >= 0.44 && p < 0.68 ? 1 : 0 });
      return true;
    }
    case 'scythe_skill': { // Winter Harvest: skull mark, two crossing crescents, the scythe, then violet fire
      const f = Math.min(8, Math.floor(p * 12));
      cel(F, s, ROW.skull, f, bb.cx, bb.top + half * (16 - 14 * easeOut(clamp(p / 0.16))), { k: 1.5, a: Math.min(smooth(clamp(p / 0.12)) * 0.85, (0.58 - p) / 0.08) });
      for (const [t, flip] of [[0.14, false], [0.26, true]] as const) {
        const r = (p - t) / 0.26;
        if (r > 0 && r < 1) cel(F, s, ROW.reap, play(r), bb.cx + (flip ? -1 : 1) * easeOut(r) * bb.w * 0.3, bb.cy, { k: 1.5, flip });
      }
      if (p > 0.4 && p < 0.54) {
        const e = 1 - easeIn((p - 0.4) / 0.14);
        cel(F, s, ROW.scythe, 0, bb.cx - e * bb.w, bb.cy - e * (bb.cy + 40 * half), { k: 2 });
      } else if (p >= 0.54) {
        const r = (p - 0.54) / 0.46;
        cel(F, s, ROW.scythe, play(r), bb.cx, bb.cy, { k: 2 });
        cel(B, s, ROW.lotus, play(r), bb.cx, ground + 4 * half, { foot: true, k: 2, a: (1 - r) / 0.3 });
        for (const d of [-0.7, 0.7, 0]) cel(F, s, ROW.flame, play(r), bb.cx + d * bb.w, ground + 4 * half, { foot: true, show: easeOut(clamp(r / 0.18)), a: (1 - r) / 0.35, k: d ? 0.75 : 1 });
      }
      return true;
    }
  }
  return false;
}
