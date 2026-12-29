/**
 * Buffs, heals and shields go ROUND the body (PATCH 241, user: "part of it must cover the sprite and part must be behind it,
 * then it says: this protects"). `ring` bends a strip of art into a circle: its far half is drawn on the layer behind the
 * fighters, its near half in front, low enough to keep the face clear. `orbit` lets things circle the same way, turning
 * from their face to their edge. Every class has its own material. The Cleric's light spells live here too.
 * Art: buff_fx.webp (buffAtlas.ts), one art pixel = one hero pixel; everything moves in single screen pixels.
 */
import type { FxStage } from './classFx';
import type { BUFF } from './buffAtlas';
import { cel, clamp, easeIn, easeOut, frames, play, sheetOf, smooth, type CelOpt, type Draw } from './hitFx';

type C = CanvasRenderingContext2D;
type N = keyof typeof BUFF;
const TAU = Math.PI * 2;
const mod = (a: number, b: number): number => ((a % b) + b) % b;
const mix = (a: number, b: number, q: number): number => a + (b - a) * q;
/** Shoots past its mark once, then settles. */
const pop = (v: number): number => { const t = clamp(v) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
const rnd = (i: number): number => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

interface RingOpt {
  r: number;
  /** how far we look down on it: 0 = a line, 1 = a circle */
  tilt?: number;
  rot?: number;
  /** art rows standing out of the floor behind / in front of the body */
  far?: number;
  near?: number;
  /** show the strip's lower rows instead of letting it grow out of the floor */
  hang?: boolean;
  aFar?: number;
  aNear?: number;
  /** only this part of the circle, from angle `from` (0 = in front of us, a quarter turn = right) */
  from?: number;
  sweep?: number;
  farArt?: N;
  glow?: number;
}
/** One ring half is put together here in art pixels, then stretched onto the stage in a single draw (cheap on a phone). */
let bench: CanvasRenderingContext2D | null = null;
const pixels = new Map<string, Uint32Array>();
/** The pixels of one strip, read once (warmBuffs does it behind the loading screen). */
function strip(n: N, i: number): Uint32Array {
  const k = n + i, had = pixels.get(k);
  if (had) return had;
  const [sx, sy, w, h] = frames(n)[i], cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true })!;
  cv.width = w; cv.height = h;
  c.drawImage(sheetOf(n), sx, sy, w, h, 0, 0, w, h);
  const d = new Uint32Array(c.getImageData(0, 0, w, h).data.buffer);
  pixels.set(k, d);
  return d;
}
/** A strip of art bent round the body. `y` = the floor under its middle. */
export function ring(s: FxStage, n: N, f: number, x: number, y: number, o: RingOpt): void {
  const U = s.half * 2, R = Math.max(1, Math.round(o.r)), tilt = o.tilt ?? 0.24, rot = o.rot ?? 0, sweep = o.sweep ?? TAU, W = 2 * R + 1, bow = Math.round(R * tilt);
  if (sweep <= 0) return;
  bench ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!bench) return;
  for (const near of [false, true]) {
    const art = !near && o.farArt ? o.farArt : n, i = mod(Math.floor(f), frames(art).length), [, , w, h] = frames(art)[i];
    const c = near ? s.front : s.back, a = (near ? o.aNear : o.aFar) ?? 1, up = Math.min(h, (near ? o.near : o.far) ?? h), rows = Math.ceil(up), H = rows + bow;
    if (a <= 0 || up <= 0) continue;
    const src = strip(art, i), top = o.hang ? h - rows : 0, out = new ImageData(W, H), px = new Uint32Array(out.data.buffer);
    for (let X = -R; X <= R; X++) {
      const q = Math.asin(X / (R + 0.5)), th = near ? q : Math.PI - q;
      if (sweep < TAU && mod(th - (o.from ?? 0), TAU) > sweep) continue;
      const u = Math.min(w - 1, Math.floor((mod(th + rot, TAU) / TAU) * w)), arch = Math.round(Math.cos(q) * R * tilt), down = near ? arch : bow - arch;
      for (let r = 0; r < rows; r++) { const v = src[(top + r) * w + u]; if (v >>> 24) px[(down + r) * W + X + R] = v; }
    }
    const cv = bench.canvas;
    if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W, 64); cv.height = Math.max(cv.height, H, 64); }
    bench.putImageData(out, 0, 0);
    // it grows out of the floor in single screen pixels
    const left = Math.round(x - U / 2) - R * U, Y = Math.round(y - up * U) - (near ? 0 : bow * U);
    c.save();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = Math.min(1, a);
    c.drawImage(cv, 0, 0, W, H, left, Y, W * U, H * U);
    if (o.glow) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= clamp(o.glow); c.drawImage(cv, 0, 0, W, H, left, Y, W * U, H * U); }
    c.restore();
  }
}
/** Read every strip once behind the loading screen. */
export function warmBuffs(): void {
  if (!sheetOf('flames').naturalWidth) return;
  for (const n of ['flames', 'lowFlames', 'wind', 'windb', 'curtain', 'gem', 'gemFar', 'iceRing', 'iceRingFar', 'script', 'scriptFar'] as const) frames(n).forEach((_f, i) => strip(n, i));
}

/** Something circling the body, seen face-on in front, edge-on at the sides. */
function orbit(s: FxStage, n: N, x: number, y: number, r: number, an: number, o: CelOpt & { tilt?: number; frame?: number; glow?: number; behind?: boolean } = {}): void {
  const U = s.half * 2, sn = Math.sin(an), cs = Math.cos(an), c = cs >= 0 && !o.behind ? s.front : s.back, turn = Math.abs(sn);
  const f = o.frame ?? (turn < 0.55 ? 0 : turn < 0.9 ? 1 : 2), X = x + sn * r * U, Y = y + cs * r * (o.tilt ?? 0.24) * U;
  cel(c, U, n, f, X, Y, { flip: sn > 0, ...o });
  if (o.glow) { c.save(); c.globalCompositeOperation = 'lighter'; cel(c, U, n, f, X, Y, { flip: sn > 0, ...o, a: o.glow }); c.restore(); }
}

/** One picture shared by both layers: what lies beyond the line `y` behind the body, the rest in front of it. */
function split(s: FxStage, n: N, f: number, x: number, y: number, o: CelOpt = {}): void {
  for (const [c, from, to] of [[s.back, 0, y], [s.front, y, s.front.canvas.height]] as [C, number, number][]) {
    c.save();
    c.beginPath();
    c.rect(0, Math.round(from), c.canvas.width, Math.round(to - from));
    c.clip();
    cel(c, s.half * 2, n, f, x, y, o);
    c.restore();
  }
}

/** Things that whirl upwards round a body and tumble on the way. */
function swirl(s: FxStage, n: N, count: number, ms: number, o: { x: number; y: number; r: number; up: number; life: number; gap?: number; turn?: number; frame?: (i: number, q: number) => number; every?: number }): void {
  const U = s.half * 2;
  for (let i = 0; i < count; i++) {
    const q = (ms - i * (o.gap ?? 60)) / (o.life * (0.8 + rnd(i) * 0.4));
    if (q <= 0 || q >= 1) continue;
    const an = i * 2.4 + q * (o.turn ?? 5), f = o.frame ? o.frame(i, q) : Math.floor(ms / (o.every ?? 90) + i);
    const h = easeOut(q) * o.up * (0.6 + rnd(i + 9) * 0.6);
    // at the height of the face they pass behind the head
    orbit(s, n, o.x, o.y - h * U, o.r * (0.8 + rnd(i + 4) * 0.35) * (1 + q * 0.2), an, { frame: f, a: q > 0.8 ? (1 - q) * 5 : 1, behind: h > 8 && h < 26 && Math.abs(Math.sin(an)) < 0.62 });
  }
}

const at = (s: FxStage): number => s.hx ?? s.hb.cx;
/** The floor under the middle of a ring: its front edge must stay on the stage. */
const floor = (s: FxStage, r = 19, tilt = 0.24): number => Math.min(s.ground + s.half * 2, s.front.canvas.height - Math.round((r * tilt + 1) * s.half * 2));

// ───────── STRIKER ─────────
/** ADRENALINE RUSH: a crown of fire stands up behind him, low flames run round his feet, then he draws it all in. */
const adrenaline: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s, 18, 0.22), up = pop(ms / 210), suck = easeIn((ms - 800) / 260), f = ms / 70;
  if (suck >= 1) return;
  // LV.1 embers round his boots, LV.3 the crown of fire, LV.5 three crowns and sparks climbing in it
  const lv = s.tier ?? 1, crown = up * (1 - suck * 0.75);
  if (lv > 1) for (const d of [-1, 1]) cel(s.back, U, 'aura', Math.floor(ms / 75) + 3, x + d * 17 * (1 - suck) * U, s.ground, { up: crown * 0.72, flip: d < 0 });
  if (lv) cel(s.back, U, 'aura', Math.floor(ms / 75), x, s.ground - suck * 6 * U, { up: crown });
  if (lv > 1) swirl(s, 'star', 9, ms - 120, { x, y: y - 3 * U, r: 22, up: 32, life: 620, gap: 60, turn: 6, frame: (i, q) => (q < 0.3 && i % 2 ? 0 : 1) });
  if (lv) ring(s, 'lowFlames', f, x, y, { r: mix(18, 7, suck), rot: ms * 0.0035 + suck * 3, far: 24 * up * (1 - suck * 0.5), near: 16 * up * (1 - suck * 0.7), farArt: 'flames', sweep: TAU * smooth(ms / 200), from: Math.PI, tilt: 0.22 });
  else ring(s, 'lowFlames', f, x, y, { r: mix(16, 6, suck), rot: ms * 0.0035 + suck * 3, far: 7 * up, near: 7 * up * (1 - suck * 0.5), sweep: TAU * smooth(ms / 200), from: Math.PI, tilt: 0.22 });
};
/** WIND VEIL: ribbons of wind race round him at the knees and over his head, red leaves caught in them. */
const windVeil: Draw = (s, ms) => {
  const x = at(s), y = floor(s), open = easeOut(ms / 260), out = smooth((ms - 780) / 300), a = 1 - out, spin = ms * 0.011 - (ms > 500 ? (ms - 500) * 0.004 : 0);
  const lv = s.tier ?? 1; // LV.1 one breeze at his knees, LV.3 the veil, LV.5 a whirl of red leaves
  if (a > 0) {
    ring(s, 'wind', 0, x, y, { r: 19 + out * 12, rot: -spin, far: (lv ? 30 : 12) * open, near: (lv ? 13 : 9) * open, hang: true, aFar: 0.95 * a, aNear: a, sweep: TAU * easeOut(ms / 300), from: 2.2 });
    if (lv > 1) ring(s, 'wind', 0, x, y + s.half * 2, { r: 31 + out * 14, rot: -spin * 0.8 + 1, far: 20 * open, near: 8 * open, hang: true, aFar: 0.8 * a, aNear: 0.9 * a, sweep: TAU * easeOut((ms - 90) / 300), from: 0.6 });
    if (lv) ring(s, 'windb', 0, x, y - 4 * s.half * 2, { r: 16 + out * 16, rot: -spin * 1.35 + 2, far: 30 * open, near: 30 * open, aFar: 0.6 * a, aNear: 0.15 * a, sweep: TAU * easeOut((ms - 60) / 300), from: 5 });
  }
  swirl(s, 'maple', [3, 8, 20][lv], ms, { x, y: y - 2 * s.half, r: lv > 1 ? 24 : 20, up: [12, 26, 32][lv], life: 820, gap: [90, 42, 22][lv], turn: 7.5 });
};

// ───────── ICE MAGE ─────────
/** AURORA WARD: a curtain of northern light closes round her, four plates of ice circle in it and lock. */
const auroraWard: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s), up = pop(ms / 320), out = smooth((ms - 900) / 320), a = 1 - out, lock = easeOut((ms - 120) / 520), flash = clamp(1 - Math.abs(ms - 660) / 110);
  // LV.1 two plates of ice, LV.3 four inside a curtain, LV.5 an outer ring of plates and a second light
  const lv = s.tier ?? 1, n = lv ? 4 : 2;
  if (lv > 1 && a > 0) ring(s, 'curtain', ms / 80 + 4, x, y + out * 5 * U, { r: 26 + out * 3, rot: -ms * 0.0012, far: 34 * up, near: 0, hang: true, aFar: 0.7 * a, aNear: 0, sweep: TAU * smooth(ms / 330), from: 0 });
  if (lv && a > 0) ring(s, 'curtain', ms / 80, x, y + out * 5 * U, { r: 19 + out * 3, rot: ms * 0.0016, far: 31 * up, near: 17 * up, hang: true, aFar: 0.95 * a, aNear: 0.5 * a, sweep: TAU * smooth(ms / 330), from: Math.PI });
  if (ms > 120) for (let i = 0; i < n; i++) {
    const an = Math.PI / 4 + i * (TAU / n) - (1 - lock) * 5.5, gone = easeIn((ms - 860 - i * 45) / 240);
    if (gone < 1) orbit(s, 'plate', x, y - (12 - (1 - lock) * 8 + gone * 14) * U, mix(26, 17, lock), an, { tilt: 0.2, a: Math.min(1, (ms - 120) / 90) * (1 - gone), glow: flash * 0.8 });
    if (lv > 1 && gone < 1) orbit(s, 'plate', x, y - (6 + gone * 14) * U, mix(38, 28, lock), -an, { tilt: 0.2, a: Math.min(1, (ms - 120) / 90) * (1 - gone), glow: flash * 0.8 });
  }
};
/** GLACIER ARMOR: when a blow lands, ice stands up all round her and takes it. */
const glacierArmor: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s, 19, 0.2) - U, up = pop(ms / 150), down = easeIn((ms - 560) / 280), k = up * (1 - down), jolt = ms < 260 ? Math.round(Math.sin(ms / 14) * (1 - ms / 260)) * s.half : 0;
  if (k <= 0) return;
  ring(s, 'iceRing', 0, x + jolt, y + U, { r: 19, rot: 0.8, far: 34 * k, near: 15 * k, farArt: 'iceRingFar', tilt: 0.2, glow: clamp(1 - ms / 200) * 0.7 });
  if (ms < 640) orbit(s, 'plate', x + jolt, y - 14 * U, 17, 1.05, { tilt: 0.12, a: 1 - smooth((ms - 480) / 160), glow: clamp(1 - ms / 260) });
};

// ───────── CLERIC ─────────
export const HOLY_MS = 1500, HOLY_HIT = 0.34, DAWN_MS = 1350, DAWN_HIT = 0.36;
/** HOLY LIGHT: a halo draws itself round her feet, wings of light open at her back, the halo passes up over her. */
const holyLight: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s), hit = HOLY_MS * HOLY_HIT, back = s.ground - 10 * U;
  const draw = smooth(ms / 300), rise = clamp((ms - hit) / 520), gone = smooth((ms - 1180) / 240);
  // light springs up behind her as the wings snap open
  const lv = s.tier ?? 1; // LV.1 a halo and a few feathers, LV.3 her wings, LV.5 fountains of light on both sides
  if (lv && ms > hit - 60) for (const d of lv > 1 ? [-1, 0, 1] : [0]) { const f = Math.floor((ms - hit + 60 - Math.abs(d) * 90) / 65); if (f >= 0 && f < 9) cel(s.back, U, 'geyser', f, x + d * 25 * U, s.ground); }
  if (lv && ms > 170 && gone < 1) {
    const q = (ms - 170) / (hit - 170 + 60), beat = q >= 1;
    cel(s.back, U, beat ? 'wingBeat' : 'wingOpen', beat ? Math.floor((ms - hit - 60) / 80) : Math.min(8, Math.floor(easeIn(q) * 5 + q * 4)), x, back - gone * 4 * U, { a: Math.min(1, (ms - 170) / 90) * (1 - gone) });
  }
  // one halo stays on the floor, a second one climbs her body with the healing
  halo(s, x, y, 19 + gone * 9, draw, 1 - gone, ms);
  if (lv > 1) halo(s, x, y, 28 + gone * 9, smooth((ms - 120) / 320), 1 - gone, -ms);
  if (rise > 0 && rise < 1) halo(s, x, y - smooth(rise) * 34 * U, 18 - rise * 3, 1, rise > 0.75 ? (1 - rise) * 4 : 1, ms);
  // feathers let go and rock down, some in front of her, some behind
  if (ms > hit) for (let i = 0; i < [3, 7, 14][lv]; i++) {
    const t = (ms - hit - i * 55) / (700 + rnd(i) * 260);
    if (t <= 0 || t >= 1) continue;
    const side = i % 2 ? 1 : -1, fx = x + side * (9 + rnd(i + 3) * 17 + Math.sin(t * 7 + i) * 4) * U, fy = back - (20 * (1 - rnd(i + 6) * 0.5) - t * 30) * U;
    cel(i % 3 ? s.front : s.back, U, 'feather', Math.floor(t * 9 + i), fx, fy, { flip: side < 0, a: t > 0.75 ? (1 - t) * 4 : 1 });
  }
};
/** A ring of light that draws itself: chunky gold with a white heart, a spark on its running end. */
function halo(s: FxStage, x: number, y: number, r: number, drawn: number, a: number, ms: number): void {
  const U = s.half * 2;
  if (a <= 0 || drawn <= 0) return;
  const R = Math.round(r), from = Math.PI * 0.75, end = from + drawn * TAU;
  for (const near of [false, true]) {
    const c = near ? s.front : s.back;
    c.save();
    c.globalAlpha = Math.min(1, a);
    for (let X = -R; X <= R; X++) {
      const q = Math.asin(X / (R + 0.5)), th = near ? q : Math.PI - q;
      if (drawn < 1 && mod(th - from, TAU) > drawn * TAU) continue;
      const Y = Math.round(y + Math.cos(th) * R * 0.24 * U), px = Math.round(x - U / 2) + X * U, w = 0.5 + 0.5 * Math.sin(th * 3 - ms * 0.012), side = Math.abs(X) > R - 2 ? 1 : 0;
      c.fillStyle = near ? '#f0a020' : '#c8801c';
      c.fillRect(px, Y - U - side * U, U, U * (3 + side * 2));
      c.fillStyle = w > 0.6 ? '#ffffff' : near ? '#fff0a8' : '#ffdc78';
      c.fillRect(px, Y - side * U, U, U * (1 + side * 2));
    }
    c.restore();
  }
  if (drawn < 1) cel(Math.cos(end) >= 0 ? s.front : s.back, U, 'star', 0, x + Math.sin(end) * R * U, y + Math.cos(end) * R * 0.24 * U);
}
/** DAWN HALO: the sun comes up behind her and a band of stars, suns and snow crystals settles round her. */
const dawnHalo: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s, 18, 0.2) + U, up = easeOut(ms / 420), out = smooth((ms - 1020) / 300), fall = smooth((ms - 200) / 460), a = Math.min(1, (ms - 200) / 110) * (1 - out);
  if (out < 1) cel(s.back, U, 'sun', [0, 1, 2, 1, 0, 3][Math.floor(ms / 110) % 6], x, y - (10 + up * 21) * U, { a: Math.min(1, ms / 130) * (1 - out) });
  if (a > 0) ring(s, 'script', 0, x, y - (1 - fall) * 34 * U, { r: 18 + out * 10, rot: ms * 0.0022, farArt: 'scriptFar', aFar: a, aNear: a, tilt: 0.2, glow: clamp(1 - Math.abs(ms - DAWN_MS * DAWN_HIT - 120) / 140) * 0.5 });
  if (ms > DAWN_MS * DAWN_HIT) swirl(s, 'star', 8, ms - DAWN_MS * DAWN_HIT, { x, y: y - 4 * U, r: 17, up: 28, life: 640, gap: 40, frame: (i, q) => q < 0.3 && i % 2 ? 0 : 1 });
};

// ───────── everyone ─────────
/** A plain heal: a wreath of leaves and blossoms climbs to the waist, green crosses circle up with it. */
const wreath: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s, 7, 1), up = smooth(ms / 420), out = smooth((ms - 600) / 240);
  if (out < 1) split(s, 'wreath', [0, 1, 2, 3][Math.floor(ms / 90) % 4], x, y - (up * 9 + out * 5) * U, { a: Math.min(1, ms / 90) * (1 - out) });
  swirl(s, 'plus', 6, ms - 60, { x, y: y - 3 * U, r: 17, up: 30, life: 620, gap: 55, turn: 4, frame: () => 0 });
  swirl(s, 'leaf', 5, ms - 90, { x, y, r: 20, up: 22, life: 640, gap: 70, turn: 5 });
};
/** COOKIE WALL (Gingerbread set): five biscuits roll round the hero and stop shoulder to shoulder. */
const cookieWall: Draw = (s, ms) => {
  const U = s.half * 2, x = at(s), y = floor(s), lock = easeOut(ms / 620), flash = clamp(1 - Math.abs(ms - 620) / 110);
  for (let i = 0; i < 5; i++) {
    const an = 0.63 + i * (TAU / 5) - (1 - lock) * 6.5, gone = easeIn((ms - 880 - i * 40) / 200), hop = Math.abs(Math.sin(ms / 95 + i)) * (1 - lock) * 4;
    if (gone < 1) orbit(s, 'biscuit', x, y - (8 + hop + gone * 10) * U, 18, an, { tilt: 0.22, a: Math.min(1, ms / 80) * (1 - gone), glow: flash * 0.7 });
  }
};
/** An enemy guards itself: dark stones with red runes close round it. */
const runes = (heal: boolean): Draw => (s, ms) => {
  const U = s.half * 2, { bb } = s, x = bb.cx, y = floor(s), r = Math.max(17, bb.w / U / 2 + 3), lock = easeOut(ms / 560), flash = clamp(1 - Math.abs(ms - 560) / 120);
  for (let i = 0; i < 6; i++) {
    const an = Math.PI / 6 + i * (TAU / 6) + (1 - lock) * 5, gone = easeIn((ms - 820 - i * 30) / 200);
    if (gone < 1) orbit(s, 'rune', x, y - (Math.min(12, bb.h / U * 0.24) - 3 + easeOut(ms / 300) * 3 + gone * 9) * U, r + (1 - lock) * 8, an, { tilt: 0.2, a: Math.min(1, ms / 80) * (1 - gone), glow: flash * 0.6 });
  }
  if (heal) swirl(s, 'plus', 7, ms - 200, { x, y: y - 3 * U, r: r - 2, up: bb.h / U + 4, life: 640, gap: 50, turn: -4, frame: () => 0 });
};

// ───────── the Cleric's light on the enemy ─────────
export const SMITE_MS = 1200, SMITE_HIT = 0.36, JUDGE_HIT = 0.38, JUDGE_GAP = 300, JUDGE_MS = SMITE_MS + JUDGE_GAP * 2;
type Key = readonly [frame: number, from: number];
const key = (l: readonly Key[], ms: number): number => { let f = l[0][0]; for (const [n, t] of l) if (ms >= t) f = n; return f; };
const SMITE_KEYS: readonly Key[] = [[0, 0], [1, 60], [3, 120], [4, 170], [14, 380], [15, 404], [16, 430], [17, 465], [18, 505], [19, 600], [20, 660], [21, 720], [22, 780], [23, 840], [24, 895], [25, 960], [26, 1025], [27, 1090], [28, 1145]];
const JUDGE_KEYS: readonly Key[] = [[0, 0], [1, 90], [3, 440], [4, 475], [5, 510], [6, 545], [7, 585], [8, 640], [9, 700], [10, 750], [11, 805], [12, 860], [13, 915], [14, 965], [15, 1015], [16, 1065], [17, 1115], [18, 1160]];
/** Something falls out of the sky and is where it should be exactly at `land`. */
function drop(s: FxStage, n: 'beam' | 'lance', ms: number, from: number, land: number, x: number, y: number): void {
  const q = (ms - from) / (land - from);
  if (q <= 0 || q > 1) return;
  const c = s.front, U = s.half * 2, h = frames(n)[0][3], tip = y - (1 - q * q) * (s.ground + 10 * U);
  if (n === 'beam') { // the light has no end: it goes on up to the sky
    const [sx, sy, w] = frames(n)[0], left = Math.round(x - (w * U) / 2), top = tip - (h - 4) * U;
    if (top > 0) c.drawImage(sheetOf(n), sx, sy + 6, w, 1, left, 0, w * U, Math.ceil(top) + U);
  }
  cel(c, U, n, 0, x, tip);
}
const inside = (s: FxStage, x: number, m = 18): number => { const g = m * s.half * 2; return Math.max(g, Math.min(s.front.canvas.width - g, x)); };
/** SMITE: a halo opens under the enemy, the light comes down and bursts. LV.3 and LV.5 add light on both sides. */
const smite: Draw = (s, ms) => {
  const U = s.half * 2, x = s.bb.cx, y = floor(s, 6, 1), f = key(SMITE_KEYS, ms);
  drop(s, 'beam', ms, 190, 385, x, y);
  split(s, 'smite', f, x, y); // the far side of the halo and the rays behind the enemy ...
  if (f >= 14 && f < 24) cel(s.front, U, 'smite', f, x, y, { a: f < 19 ? 0.86 : 0.6 }); // ... whose shape stays visible in the light
  for (let i = 1; i <= (s.tier ?? 0); i++) for (const side of [-1, 1]) {
    const X = x + side * (12 + i * 15) * U, t = ms - 30 - i * 45;
    if (X < 8 * U || X > s.front.canvas.width - 8 * U) continue;
    if (t > 260 && t < 400) cel(s.front, U, 'sliver', 0, X, y - (1 - ((t - 260) / 140) ** 2) * s.ground - 7 * U);
    const g = Math.floor((t - 400) / 60);
    if (g >= 0 && g < 9) cel(s.front, U, 'geyser', g, X, y + U, { flip: side < 0 });
  }
};
/** JUDGEMENT: three lances of light, one after another. */
const judgement: Draw = (s, ms) => {
  const w = s.bb.w;
  [-0.42, 0.34, 0].forEach((sh, i) => {
    const t = ms - i * JUDGE_GAP;
    if (t < 0 || t >= SMITE_MS) return;
    const x = inside(s, s.bb.cx + sh * w), y = floor(s, 5, 1) - (i === 2 ? 0 : s.half * 2), f = key(JUDGE_KEYS, t);
    split(s, 'judge', f, x, y);
    drop(s, 'lance', t, 210, 440, x, y + s.half * 2);
    // LV.3 light springs up beside each lance, LV.5 smaller lances come down with it
    const U = s.half * 2, lv = s.tier ?? 1, g = Math.floor((t - 440) / 60);
    if (lv) for (const d of lv > 1 ? [-1, 1, -1.8, 1.8] : [-1, 1]) {
      const X = x + d * 22 * U;
      if (g >= 0 && g < 9) cel(lv > 1 ? s.front : s.back, U, 'geyser', g, X, y + U, { flip: d < 0 });
      if (lv > 1 && t > 330 && t < 460) cel(s.front, U, 'sliver', 0, X, y - (1 - ((t - 330) / 130) ** 2) * s.ground - 7 * U);
    }
    if (lv > 1 && i === 2 && t > 440) cel(s.front, U, 'starRing', Math.min(10, Math.floor((t - 440) / 48)), s.bb.cx, s.bb.cy, { a: t > 960 ? 0 : 1 });
    if (f >= 3 && f < 14) cel(s.front, s.half * 2, 'judge', f, x, y, { a: f < 10 ? 0.9 : 0.6 });
  });
};

export const STAR_BOLT_HIT = 0.45;
/** Her strike: a star is born at the staff, flies in an arc with its light streaming behind, and bursts into a ring of stars. */
const starBolt = (big: boolean, dur: number): Draw => (s, ms) => {
  const F = s.front, U = s.half * 2, hit = STAR_BOLT_HIT * dur, go = hit * 0.5, { hb, bb } = s, sx = hb.cx + hb.w * 0.5 + (big ? 5 : 2) * U, sy = hb.top + hb.h * 0.4, tx = bb.cx - bb.w * 0.12, ty = bb.cy;
  const path = (q: number): [number, number] => [mix(sx, tx, q), mix(sy, ty, q) - Math.sin(q * Math.PI) * (big ? 9 : 7) * U];
  if (ms < go) {
    const q = ms / go;
    if (big && q < 0.4) cel(F, U, 'starIn', Math.floor(q * 9), sx, sy);
    else if (!big && q < 0.5) for (let i = 0; i < 4; i++) { const e = 1 - easeOut(q * 2), an = i * 1.7 + q * 5; cel(F, U, 'star', 1, sx + Math.cos(an) * (3 + e * 11) * U, sy + Math.sin(an) * (3 + e * 9) * U); }
    if (q > 0.35) { if (big) cel(F, U, 'spin', Math.floor(ms / 45), sx, sy); else { cel(F, U, 'orb8', 0, sx, sy); cel(F, U, 'star', 1, sx + Math.cos(ms / 40) * 9 * U, sy + Math.sin(ms / 40) * 4 * U); } }
    return;
  }
  if (ms < hit) {
    const q = ((ms - go) / (hit - go)) ** 1.7, len = Math.min(q, 0.34), n = Math.round((len * Math.abs(tx - sx)) / U), fat = big ? 6 : 4;
    for (let i = n; i > 0; i--) { // the tail follows the same arc and thins out
      const k = i / n, [px, py] = path(q - k * len), wob = Math.sin(i * 0.5 - ms * 0.05) * k * 1.5, h = Math.max(1, Math.round(fat * (1 - k) * 1.6));
      F.fillStyle = k < 0.35 ? '#fff6c8' : k < 0.7 ? '#ffc93c' : '#f08a1c';
      if (k > 0.5 && (i % 5 === 0)) continue;
      F.fillRect(Math.round(px), Math.round(py + (wob - h / 2) * U), U, h * U);
      if (h > 3) { F.fillStyle = '#ffb52e'; F.fillRect(Math.round(px), Math.round(py + (wob - h / 2) * U), U, U); F.fillRect(Math.round(px), Math.round(py + (wob + h / 2 - 1) * U), U, U); }
    }
    const [px, py] = path(q);
    if (big) cel(F, U, 'spin', Math.floor(ms / 30), px, py); else cel(F, U, 'orb8', 0, px, py);
    return;
  }
  const t = ms - hit;
  play(F, s, 'holy', t, tx, ty);
  if (big) { const f = key([[0, 0], [1, 45], [2, 85], [3, 130], [4, 180], [5, 230], [6, 280], [7, 330], [8, 380], [9, 430], [10, 470]], t); if (t < 510) cel(F, U, 'starRing', f, tx, ty); return; }
  const e = easeOut(t / 380);
  if (t < 380) for (let i = 0; i < 7; i++) cel(F, U, 'star', i % 2 && t < 160 ? 0 : 1, tx + Math.cos(i * 0.9 + 0.3) * (6 + e * 20) * U, ty + (Math.sin(i * 0.9 + 0.3) * (6 + e * 17) + e * e * 5) * U, { a: t > 280 ? (380 - t) / 100 : 1 });
};
/** ZEAL: her healing strikes the enemy too. */
const zeal: Draw = (s, ms) => { play(s.front, s, 'holy', ms, s.bb.cx, s.bb.cy); };

/** The drawn effect for a buff, heal, shield or light spell; null = not one of these. */
export function buff(target: 'hero' | 'boss', type: string, dur: number): { ms: number; draw: Draw } | null {
  switch (type) {
    case 'skill_adrenaline': return { ms: 1080, draw: adrenaline };
    case 'skill_wind': return { ms: 1180, draw: windVeil };
    case 'skill_ward': return { ms: 1260, draw: auroraWard };
    case 'glacier_armor': return { ms: 860, draw: glacierArmor };
    case 'skill_holylight': return { ms: HOLY_MS, draw: holyLight };
    case 'skill_holy': return target === 'hero' ? { ms: DAWN_MS, draw: dawnHalo } : { ms: 900, draw: zeal };
    case 'heal': return target === 'hero' ? { ms: 900, draw: wreath } : { ms: 1050, draw: runes(true) };
    case 'rune_guard': return { ms: 1050, draw: runes(false) };
    case 'cookie_wall': return { ms: 1250, draw: cookieWall };
    case 'skill_smite': return { ms: SMITE_MS, draw: smite };
    case 'skill_judgement': return { ms: JUDGE_MS, draw: judgement };
    case 'star_bolt': return { ms: STAR_BOLT_HIT * dur + 520, draw: starBolt(false, dur) };
    case 'star_bolt_big': return { ms: STAR_BOLT_HIT * dur + 620, draw: starBolt(true, dur) };
  }
  return null;
}
