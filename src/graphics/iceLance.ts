/**
 * ICE LANCE (PATCH 213 idea, PATCH 218 art). Slivers of ice fly together into a lance at her staff hand (the shatter
 * animation, played backwards), cold wind winds round it, it shoots out as one long spear, runs THROUGH the enemy,
 * shivers and bursts. Illustrated sprites from frost_storm.webp, one art px = one hero pixel; code only times and moves.
 * No ice on the floor (the user found the spikes under it ugly).
 */
import type { FxStage } from './classFx';
import { storm } from './iceStorms';
import type { Spr } from './spriteAtlas';

export const LANCE_MS = 1350;
/** Marks as fractions of LANCE_MS. `hit` = the point goes through the body (combat.ts waits for it). */
export const LANCE = { form: 0.2, full: 0.3, go: 0.36, hit: 0.44, crack: 0.66 };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out = (v: number) => 1 - (1 - clamp(v)) ** 3;

export function drawIceLance(p: number, s: FxStage | null): boolean {
  if (!s || !storm.ready()) return false;
  if (p >= 1) return true;
  const { front: F, back: B, hb, bb } = s, u = s.half, U = u * 2, K = LANCE, { put, at, spr } = storm, art = spr('lance'), L = art[2] * U;
  // LV.1 a bare splinter without its hilt, LV.3 the snowflake lance in its wind, LV.5 two splinters fly beside it
  const lv = s.tier ?? 1, [ax, ay, aw, ah] = art, point: Spr = [ax + aw - 15, ay, 15, ah]; // pointed at both ends
  const needle = (c: CanvasRenderingContext2D, x: number, y: number, a = 1): void => { put(c, u, point, x + 7.5 * U, y, { air: true, a }); put(c, u, point, x - 7.5 * U, y, { air: true, a, flip: true }); };
  const x0 = hb.cx + hb.w * 0.5 + L * 0.42, y0 = hb.top + hb.h * 0.66, x1 = bb.cx - bb.w * 0.05, y1 = bb.cy;
  if (p < K.go) {
    const form = clamp(p / K.form), pull = Math.sin(clamp((p - K.form) / (K.go - K.form)) * 1.57) * 12 * u, full = clamp((p - K.form) / (K.full - K.form));
    const x = x0 - pull, y = y0 + Math.sin(p * 40) * u * full;
    // wind winds round it: ribbons pass behind and in front in turn
    if (lv) for (let i = 0; i < 4; i++) { const q = (p - 0.06 - i * 0.065) / 0.17; if (q > 0 && q < 1) put(i % 2 ? F : B, u, at('gust', q), x + L * (i % 2 ? 0.14 : 0.02) + q * 12 * u, y + (i % 2 ? 24 : 2) * u, { a: i % 2 ? 0.85 : 0.7, flip: false }); }
    if (!lv) { if (form > 0.25) needle(F, x - 5 * U, y, form); }
    else if (form < 1) put(F, u, at('crack', 1 - form ** 1.4), x, y, { air: true });
    else put(F, u, art, x, y, { air: true });
    // the point takes the light just before it goes
    if (p > K.full) put(F, u, at('star', (p - K.full) / (K.go - K.full)), x + L * 0.46, y, { air: true });
    return true;
  }
  const from = x0 - 12 * u, end = x1 + L * 0.12, fly = clamp((p - K.go) / (K.hit - K.go)), e = fly * fly * 0.7 + fly * 0.3;
  const x = from + (end - from) * e, y = y0 + (y1 - y0) * e;
  // its wake: torn ribbons of cold air that stay where it passed
  for (let i = 0; i < [1, 3, 4][lv]; i++) {
    const w = 0.12 + i * 0.27, born = K.go + (K.hit - K.go) * Math.sqrt(w), q = (p - born) / 0.24;
    if (q > 0 && q < 1) put(i % 2 ? B : F, u, at('gust', q, 1), from + (end - from) * w + q * 16 * u, y0 + (y1 - y0) * w + 13 * u, { a: 0.9 });
  }
  if (lv > 1) for (const d of [-1, 1]) { // the two splinters, a beat later, coming in from above and below
    const g = clamp((p - K.go - 0.035) / (K.hit - K.go)), k = g * g * 0.7 + g * 0.3;
    if (g > 0 && p < K.crack) needle(d < 0 ? B : F, from + (end - from) * k - 8 * u, y0 + (y1 - y0) * k + d * (24 - k * 4) * u);
  }
  if (p < K.hit) for (const [d, a] of [[0.24, 0.2], [0.12, 0.4]]) { if (lv) put(F, u, art, x - (end - from) * d * fly, y, { air: true, a }); else needle(F, x - (end - from) * d * fly, y, a); }
  if (p >= K.hit) { const q = (p - K.hit) / 0.3; if (q < 1) put(p < K.hit + 0.05 ? F : B, lv ? u : Math.max(1, Math.round(u * 0.55)), at('ice', q), bb.cx - bb.w * 0.12, y1, { air: true }); }
  if (p < K.crack) {
    const shiver = p > K.hit ? Math.sin(p * 260) * 3 * u * (1 - out((p - K.hit) / 0.1)) + (p > K.crack - 0.06 ? Math.sin(p * 300) * u : 0) : 0;
    if (lv) put(F, u, art, x, y + shiver, { air: true }); else needle(F, x, y + shiver);
  } else if (!lv) {
    const q = (p - K.crack) / 0.12;
    if (q < 1) needle(F, x + q * 3 * U, y + q * q * 8 * u, 1 - q);
  } else {
    const q = (p - K.crack) / (1 - K.crack);
    put(F, u, at('crack', q), x + out(q) * 8 * u, y + q * q * 14 * u, { air: true });
  }
  return true;
}
