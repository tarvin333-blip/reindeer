/**
 * ICE LANCE (PATCH 213, user reference: a mage draws back, the lance forms, cold air whirls round it at full
 * charge, it shoots out as one long needle and leaves a low ridge of slanted ice on the ground behind it).
 * Drawn in code on the screen-resolution layers, one square = half a hero pixel. No outlines.
 */
import type { FxStage } from './classFx';

export const LANCE_MS = 1350;
/** Marks as fractions of LANCE_MS. `hit` = the point goes through the body (combat.ts waits for it). */
export const LANCE = { form: 0.13, full: 0.3, go: 0.36, hit: 0.44, crack: 0.66 };
type C = CanvasRenderingContext2D;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out = (v: number) => 1 - (1 - v) ** 3;
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
const ICE = { deep: '#1f62b8', body: '#3f9ae6', light: '#8fd6ff', white: '#f4fdff' };

/** The lance, point at (x, y) aiming right. L, H in units; `from` hides the tail part that has not grown or has broken off. */
function lance(c: C, u: number, x: number, y: number, L: number, H: number, from = 0): void {
  for (let i = Math.floor(L * from); i < L; i++) {
    const t = i / L; // 0 tail, 1 point
    // a short barbed butt, the thickest part at a quarter, then one long needle
    const w = t < 0.24 ? 0.34 + 0.66 * (t / 0.24) : ((1 - t) / 0.76) ** 0.82;
    const barb = t < 0.3 ? (rnd(Math.floor(i / 3)) - 0.35) * 2.4 * (1 - t / 0.3) : 0;
    const up = Math.max(0.5, H * 0.46 * w + barb), dn = Math.max(0.5, H * 0.54 * w + barb * 0.7);
    const px = Math.round(x - (L - i) * u), a = Math.round(up), b = Math.round(dn);
    const facet = (i + 40) % 14; // slanted facets run along the shaft
    c.fillStyle = ICE.light; c.fillRect(px, Math.round(y - a * u), u, a * u);
    c.fillStyle = facet < 6 ? ICE.deep : ICE.body; c.fillRect(px, Math.round(y), u, b * u);
    if (a > 2 && facet > 9) { c.fillStyle = ICE.body; c.fillRect(px, Math.round(y - (a - 1) * u), u, (a - 2) * u); }
    c.fillStyle = ICE.white; c.fillRect(px, Math.round(y - (a > 3 ? 1 : 0) * u), u, u); // the bright ridge
    if (t > 0.72) c.fillRect(px, Math.round(y - a * u), u, u);
  }
}
/** Two turns of cold wind round the shaft: the far half goes behind it, the near half in front. */
function whirl(s: FxStage, u: number, x: number, y: number, L: number, turn: number, power: number): void {
  for (let r = 0; r < 3; r++) for (let i = 0; i < 46; i++) {
    const q = i / 45, a = turn * 6.28 + r * 2.1 + q * 5.2, near = Math.cos(a) > 0;
    const thick = Math.sin(q * Math.PI) * (near ? 3.4 : 2.4) * power;
    if (thick < 0.5) continue;
    const c = near ? s.front : s.back, px = x - L * u * (1.02 - q * 0.86), py = y + Math.sin(a) * (9 + 8 * Math.sin(q * 3.1)) * (0.5 + power * 0.5) * u;
    c.fillStyle = near ? ICE.white : ICE.light;
    c.fillRect(Math.round(px), Math.round(py), Math.ceil(L * u / 40), Math.round(thick) * u);
  }
}
/** One blade of ground ice leaning the way the lance flew. */
function blade(c: C, u: number, x: number, ground: number, h: number, w: number, lean: number): void {
  for (let r = 0; r < h; r++) {
    const n = Math.max(1, Math.round(w * (1 - r / h) ** 0.8)), px = Math.round(x + r * lean * u), py = ground - (r + 1) * u, lit = Math.max(1, Math.round(n * 0.4));
    c.fillStyle = ICE.light; c.fillRect(px, py, lit * u, u);
    if (n > lit) { c.fillStyle = r < 3 ? ICE.deep : ICE.body; c.fillRect(px + lit * u, py, (n - lit) * u, u); }
    if (r > h - 3) { c.fillStyle = ICE.white; c.fillRect(px, py, u, u); }
  }
}

export function drawIceLance(p: number, s: FxStage | null, lv = 1): boolean {
  if (!s) return false;
  if (p >= 1) return true;
  const { front: F, hb, bb, ground } = s, u = s.half, K = LANCE;
  const x0 = hb.cx + hb.w * 0.36, y0 = hb.top + hb.h * 0.62, x1 = bb.cx, y1 = bb.top + bb.h * 0.5;
  const LEN = 62 + lv * 3, H = 8 + lv * 0.6;

  // ground: a ridge of slanted ice rises under the flight, a beat behind the point, and crumbles in the same order
  const fly = clamp((p - K.go) / (K.hit - K.go)), n = 15, gx0 = hb.cx + hb.w * 0.75;
  if (p > K.go) for (let i = 0; i < n; i++) {
    const at = i / (n - 1), born = K.go + 0.015 + at * (K.hit - K.go + 0.05), gone = 0.72 + at * 0.16;
    const grow = p < gone ? out(clamp((p - born) / 0.05)) : 1 - clamp((p - gone) / 0.09) ** 2;
    if (grow <= 0) continue;
    const tall = (5 + 15 * at ** 1.4) * (0.6 + rnd(i) * 0.7) * grow, x = gx0 + (bb.cx + bb.w * 0.25 - gx0) * at;
    blade(i % 3 === 1 ? s.back : F, u, x, ground + Math.round(rnd(i + 9) * 3) * u, Math.round(tall), 4 + rnd(i + 4) * 4, 0.75 + rnd(i + 2) * 0.35);
  }

  if (p < K.go) {
    // draws back while the shaft grows out of the staff hand, then thickens at full charge
    const form = out(clamp(p / K.form)), full = clamp((p - K.form) / (K.full - K.form)), pull = Math.sin(clamp(p / K.go) * 1.57) * 7;
    const L = LEN * (0.55 * form + 0.45 * full), h = H * (0.45 * form + 0.55 * full ** 2);
    const shake = p > K.full ? (Math.floor(p * 160) % 2 ? u : 0) : 0, tip = x0 + (L * 0.72 - pull) * u;
    whirl(s, u, tip, y0 + shake, L, p * 5.5, full);
    lance(F, u, tip, y0 + shake, L, h, 1 - form);
    if (p > K.full) { F.fillStyle = ICE.white; const g = Math.round(3 + 4 * clamp((p - K.full) / (K.go - K.full))); F.fillRect(tip - u, y0 - g * u, u, g * 2 * u); F.fillRect(tip - g * u, y0 - u, g * 2 * u, u); }
    return true;
  }
  const start = x0 + (LEN * 0.72 - 7) * u, end = x1 + LEN * 0.4 * u; // the point comes out behind the enemy
  const e = fly * fly * 0.7 + fly * 0.3, tip = start + (end - start) * e, y = y0 + (y1 - y0) * e;
  // the needle-thin line it leaves in the air
  const fade = clamp((p - K.hit) / 0.1);
  if (fade < 1) {
    const xs = x0 + (tip - x0) * fade;
    for (let q = 0; q < 1; q += 0.02) {
      const px = xs + (tip - LEN * 0.8 * u - xs) * q, py = y0 + (y - y0) * q, th = Math.max(1, Math.round(q * 3 * (1 - fade)));
      F.fillStyle = q > 0.5 ? ICE.white : ICE.light;
      F.fillRect(Math.round(px), Math.round(py - th * u / 2), Math.ceil(Math.abs(tip - xs) * 0.02) + 1, th * u);
    }
  }
  if (p < K.crack) {
    const shiver = p > K.hit && p < K.hit + 0.09 ? (Math.floor(p * 220) % 2 ? u : -u) : 0;
    lance(F, u, tip, y + shiver, LEN, H);
    if (p >= K.hit) { // cold bites at the wound: short needles stand off the shaft
      const g = out(clamp((p - K.hit) / 0.05)), k = 1 - clamp((p - K.crack + 0.06) / 0.06) * 0.4;
      for (let i = 0; i < 7; i++) {
        const a = -2.75 + i * 0.86 + rnd(i) * 0.4, len = (13 + rnd(i + 3) * 13) * g * k, bx = x1 - bb.w * 0.32;
        for (let r = 3; r < len; r++) { const th = r < len * 0.4 ? 2 : 1; F.fillStyle = r > len - 4 ? ICE.white : i % 2 ? ICE.light : ICE.body; F.fillRect(Math.round(bx + Math.cos(a) * r * u), Math.round(y1 + Math.sin(a) * r * u), th * u, th * u); }
      }
    }
  } else {
    // breaks into its own facets: slanted slivers that fly on past the enemy, turning and falling
    const q = clamp((p - K.crack) / (1 - K.crack));
    for (let i = 0; i < 16; i++) {
      const at = i / 15, sp = 14 + rnd(i) * 30, sx = end - (1 - at) * LEN * u + sp * q * u, sy = y1 + ((rnd(i + 5) - 0.6) * 34 * q + 46 * q * q) * u, len = (4 + rnd(i + 7) * 6) * (1 - q * 0.7), a = -0.3 + (rnd(i + 8) - 0.5) * 1.2 + q * (rnd(i + 6) - 0.5) * 5;
      if (sy > ground || q > 0.55 + rnd(i + 2) * 0.45) continue;
      for (let r = -len; r < len; r++) { const th = Math.abs(r) < len * 0.5 ? 2 : 1; F.fillStyle = r > len * 0.4 ? ICE.white : i % 2 ? ICE.light : ICE.body; F.fillRect(Math.round(sx + Math.cos(a) * r * u), Math.round(sy + Math.sin(a) * r * u), th * u, th * u); }
    }
  }
  return true;
}
