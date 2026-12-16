/**
 * Simple, readable pixel VFX (style of the user's bara-duel game): square sparks that burst out and
 * ease to a stop, flat dust that stays ON the ground line, plain pixel outlines — no meshes, no target rings.
 * All drawn on the 240×120 stage canvas with eased motion (never linear).
 */
type Ctx = CanvasRenderingContext2D;

const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeOutBack = (t: number): number => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
/** deterministic 0..1 noise so an effect does not flicker between frames */
const rnd = (i: number, k: number): number => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const INK = '#3d3347';
/** Pixel square with a 1px ink outline so it reads on the pale stage. */
function sq(c: Ctx, x: number, y: number, s: number, col: string, ink = true): void {
  if (s <= 0) return;
  if (ink && s >= 2) {
    c.fillStyle = INK;
    c.fillRect(Math.round(x - s / 2) - 1, Math.round(y - s / 2) - 1, Math.round(s) + 2, Math.round(s) + 2);
  }
  c.fillStyle = col;
  c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s));
}

/** Radial burst of square sparks (colour alternating with white), easing out and shrinking. */
export function sparks(c: Ctx, x: number, y: number, p: number, col: string, n = 12, spread = 26, seed = 1, gravity = 10): void {
  if (p >= 1) return;
  const e = easeOut(p);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(i, seed) * 0.6;
    const d = spread * (0.45 + rnd(i, seed + 3) * 0.55) * e;
    const sx = x + Math.cos(a) * d;
    const sy = y + Math.sin(a) * d * 0.8 + gravity * p * p;
    const s = (rnd(i, seed + 7) < 0.3 ? 6 : 4) * (1 - p * 0.7);
    sq(c, sx, sy, s, i % 3 === 0 ? '#ffffff' : col);
  }
}

/** Short bright impact star at the hit point (2 frames of white then colour). */
export function hitStar(c: Ctx, x: number, y: number, p: number, col: string, size = 10): void {
  if (p > 0.35) return;
  const k = p / 0.35;
  const r = size * easeOutBack(Math.min(1, k * 1.6)) * (1 - k * 0.5);
  const cc = k < 0.3 ? '#ffffff' : col;
  c.fillStyle = INK;
  c.fillRect(Math.round(x - r) - 1, Math.round(y - 2) - 1, Math.round(r * 2) + 2, 6);
  c.fillRect(Math.round(x - 2) - 1, Math.round(y - r) - 1, 6, Math.round(r * 2) + 2);
  c.fillStyle = cc;
  c.fillRect(Math.round(x - r), Math.round(y - 2), Math.round(r * 2), 4);
  c.fillRect(Math.round(x - 2), Math.round(y - r), 4, Math.round(r * 2));
  const d = Math.round(r * 0.55);
  sq(c, x - d, y - d, 3, cc); sq(c, x + d, y - d, 3, cc); sq(c, x - d, y + d, 3, cc); sq(c, x + d, y + d, 3, cc);
}

/** Dust + rock chips that stay on the ground line, spreading left/right. */
export function groundDust(c: Ctx, x: number, groundY: number, p: number, col = '#d8c8b0', width = 46, seed = 5): void {
  if (p >= 1) return;
  const e = easeOut(p);
  const fade = 1 - p;
  // flat puffs hugging the floor
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const dx = side * width * (0.25 + rnd(i, seed) * 0.75) * e;
    const rise = 6 * Math.sin(Math.min(1, p * 1.4) * Math.PI) * rnd(i, seed + 2);
    const s = (4 + rnd(i, seed + 4) * 3) * (0.6 + e * 0.6) * fade;
    c.globalAlpha = 0.85 * fade;
    sq(c, x + dx, groundY - 2 - rise, s, i % 4 === 0 ? '#fffaf0' : col, false);
  }
  c.globalAlpha = 1;
  // chips hop in short arcs and land back on the floor
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const dx = side * (10 + rnd(i, seed + 9) * 22) * e;
    const hop = 14 * (0.6 + rnd(i, seed + 11) * 0.6) * Math.sin(Math.min(1, p * 1.3) * Math.PI);
    sq(c, x + dx, groundY - 2 - hop, 3, '#a08060');
  }
  // floor crack line: drawn ON the ground, grows then fades
  if (p < 0.7) {
    const w = Math.round(width * 1.1 * easeOut(Math.min(1, p * 2.5)));
    c.globalAlpha = 1 - p / 0.7;
    c.fillStyle = '#5a4636';
    c.fillRect(Math.round(x - w / 2), groundY, w, 2);
    c.globalAlpha = 1;
  }
}

/** Plain pixel dome outline (no mesh) that pops in with overshoot, holds, then fades. */
export function shieldDome(c: Ctx, x: number, groundY: number, p: number, col = '#9fe0ff', r = 22): void {
  const pop = easeOutBack(Math.min(1, p / 0.22));
  const fade = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
  if (fade <= 0) return;
  const rr = r * pop;
  c.globalAlpha = fade;
  for (let a = 0; a <= 32; a++) {
    const t = Math.PI + (a / 32) * Math.PI; // upper half only, standing on the ground
    const sx = x + Math.cos(t) * rr;
    const sy = groundY + Math.sin(t) * rr * 1.25;
    sq(c, sx, sy, 3, a % 6 === 0 ? '#ffffff' : col);
  }
  // single shine sweep across the dome
  const sweep = Math.min(1, p / 0.5);
  const sxx = x - rr + sweep * rr * 2;
  sq(c, sxx, groundY - rr * 0.9 * Math.sin(sweep * Math.PI) - 4, 3, '#ffffff');
  // rising light squares
  for (let i = 0; i < 6; i++) {
    const lp = (p * 1.4 + rnd(i, 21)) % 1;
    sq(c, x + (rnd(i, 23) - 0.5) * rr * 1.6, groundY - 4 - easeOut(lp) * rr * 1.3, lp < 0.8 ? 3 : 2, col);
  }
  c.globalAlpha = 1;
}

/** Green "+" crosses rising and slowing (heal). */
export function healCrosses(c: Ctx, x: number, y: number, p: number, col = '#7ee08a', n = 6): void {
  for (let i = 0; i < n; i++) {
    const d = i * 0.08;
    const lp = Math.max(0, Math.min(1, (p - d) / 0.75));
    if (lp <= 0 || lp >= 1) continue;
    const cx = x + (rnd(i, 31) - 0.5) * 30 + Math.sin(lp * 5 + i) * 2;
    const cy = y + 12 - easeOut(lp) * 34;
    const s = lp < 0.15 ? 2 : lp > 0.8 ? 2 : 3;
    c.globalAlpha = lp > 0.7 ? (1 - lp) / 0.3 : 1;
    const bx = Math.round(cx), by = Math.round(cy);
    c.fillStyle = INK;
    c.fillRect(bx - s * 2 - 1, by - Math.ceil(s / 2) - 1, s * 4 + 2, s + 2);
    c.fillRect(bx - Math.ceil(s / 2) - 1, by - s * 2 - 1, s + 2, s * 4 + 2);
    c.fillStyle = i % 3 === 0 ? '#ffffff' : col;
    c.fillRect(bx - s * 2, by - Math.ceil(s / 2), s * 4, s);
    c.fillRect(bx - Math.ceil(s / 2), by - s * 2, s, s * 4);
  }
  c.globalAlpha = 1;
}

/** Thin vertical light column that opens fast and narrows away (holy). */
export function lightColumn(c: Ctx, x: number, groundY: number, p: number, col = '#fff0b3'): void {
  if (p > 0.7) return;
  const k = p / 0.7;
  const w = Math.max(1, Math.round(10 * easeOutBack(Math.min(1, k * 3)) * (1 - k)));
  c.globalAlpha = 1 - k * 0.6;
  c.fillStyle = col;
  c.fillRect(Math.round(x - w / 2), 0, w, groundY);
  c.fillStyle = '#ffffff';
  c.fillRect(Math.round(x - Math.max(1, w / 4)), 0, Math.max(1, Math.round(w / 2)), groundY);
  c.globalAlpha = 1;
}

/** Ice shards: little diamonds bursting out, then falling. */
export function iceShards(c: Ctx, x: number, y: number, p: number, n = 10, seed = 41): void {
  if (p >= 1) return;
  const e = easeOut(p);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(i, seed) * 0.5;
    const d = 26 * (0.4 + rnd(i, seed + 1) * 0.6) * e;
    const sx = x + Math.cos(a) * d;
    const sy = y + Math.sin(a) * d * 0.7 + 18 * p * p;
    const col = i % 3 === 0 ? '#ffffff' : '#9fd8f4';
    c.fillStyle = INK;
    c.fillRect(Math.round(sx) - 2, Math.round(sy - 3) - 1, 5, 8);
    c.fillStyle = col;
    c.fillRect(Math.round(sx) - 1, Math.round(sy - 3), 3, 6);
    c.fillStyle = '#ffffff';
    c.fillRect(Math.round(sx) - 1, Math.round(sy - 3), 1, 2);
  }
}

/** Sparks pulled INTO the target (freeze / charge), then a small burst. */
export function implode(c: Ctx, x: number, y: number, p: number, col: string, seed = 61): void {
  if (p < 0.5) {
    const k = easeOut(p / 0.5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(i, seed);
      const d = 32 * (1 - k);
      sq(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 2 + (1 - k) * 2, i % 3 === 0 ? '#ffffff' : col);
    }
  } else {
    sparks(c, x, y, (p - 0.5) / 0.5, col, 8, 16, seed, 4);
  }
}
