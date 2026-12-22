/**
 * Archer ultimate "Rain of Arrows" (PATCH 193): the bow is raised, a golden eagle spirit forms on it and
 * shoots into the sky, a holly rune gate opens above the enemy, light arrows pour out of it, and one giant
 * arrow ends it in a burst of light. Fractions of ARCHER_ULT_MS; combat.ts uses the same marks.
 */
import { sharedImage } from './assetLoader';
import { ultLevel } from '../data/skills';
import { classFxImage, ROW, type FxStage } from './classFx';

export const ARCHER_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/archer_ult.webp`;
const img = sharedImage(ARCHER_ULT_PATH);
export const ARCHER_ULT_MS = 2700;
/** fly: the eagle leaves the bow, gate: it opens, rain: first and last arrow, drop: giant arrow falls, hit: it lands. */
export const RAIN = { form: 0.02, fly: 0.15, gate: 0.23, rain: [0.31, 0.6], drop: 0.64, hit: 0.7 };

/** Centre row of the gate's ellipse in its frame. */
const GATE_ROW = 18;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - (1 - v) ** 3;
type C = CanvasRenderingContext2D;

/** One 64px cell centred on x / y, turned by quarter turns (lossless for pixel art). */
function cel(c: C, src: HTMLImageElement, f: number, row: number, x: number, y: number, u: number, a = 1, turn = 0): void {
  if (a <= 0) return;
  const S = 64 * u;
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.translate(Math.round(x), Math.round(y));
  if (turn) c.rotate(turn * Math.PI / 2);
  c.drawImage(src, f * 64, row * 64, 64, 64, -S / 2, -S / 2, S, S);
  c.restore();
}

/** A slim arrow of light with its tip at x / y; `trail` = length of the tapered streak behind it, in pixels. */
function lightArrow(c: C, x: number, y: number, u: number, a: number, trail: number): void {
  if (a <= 0) return;
  const X = Math.round(x / u) * u, Y = Math.round(y / u) * u;
  const box = (dx: number, dy: number, w: number, h: number, col: string): void => { c.fillStyle = col; c.fillRect(X + dx * u, Y + dy * u, w * u, h * u); };
  c.save();
  for (let i = 0; i < trail; i += 2) {
    c.globalAlpha = Math.min(1, a) * 0.7 * (1 - i / trail);
    box(i < trail * 0.4 ? -1 : 0, -25 - i, i < trail * 0.4 ? 3 : 1, 2, i < trail * 0.5 ? '#ffe27a' : '#ffb52e');
  }
  c.globalAlpha = Math.min(1, a);
  box(-1, -23, 3, 20, '#f2a21c'); box(0, -23, 1, 20, '#fff6c8');                                   // shaft
  box(-3, -25, 2, 7, '#27b35a'); box(2, -25, 2, 7, '#27b35a'); box(-2, -23, 1, 7, '#8df29a'); box(2, -23, 1, 7, '#8df29a'); // feathers
  box(-3, -8, 7, 2, '#ffcf3f'); box(-2, -6, 5, 3, '#ffe88a'); box(-1, -3, 3, 2, '#fffbe0'); box(0, -1, 1, 1, '#ffffff');       // head
  c.restore();
}

export function drawArcherUlt(p: number, s: FxStage | null): boolean {
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p >= 1) return true;
  const { front: F, half: u, hb, bb, ground } = s;
  const fx = classFxImage, ready = fx.complete && fx.naturalWidth > 0;
  const big = u * 2, wide = Math.max(1, Math.round(u * 1.5)), gateY = 13 * wide;
  // 1. the eagle spirit gathers on the raised bow, dips, then shoots up out of the picture
  if (ready && p < RAIN.gate + 0.04) {
    const k = smooth(clamp((p - RAIN.form) / 0.08)), dip = smooth(clamp((p - 0.1) / 0.05)), q = clamp((p - RAIN.fly) / 0.09);
    const x = hb.cx + hb.w * 0.55, y = hb.cy - 12 * u + dip * 5 * u, wing = Math.floor(p * 60) % 9;
    for (const [lag, a] of [[0.3, 0.2], [0.15, 0.45], [0, 1]]) {
      if (lag && q <= lag) continue;
      const e = Math.max(0, q - lag);
      cel(F, fx, wing, ROW.eagle, x + (bb.cx - x) * 0.45 * e * e, y - (y + 40 * u) * e * e, wide, k * a);
    }
  }
  // 2. the rune gate opens sideways from a slit, flares as the giant arrow comes, and crumbles after the hit
  if (p > RAIN.gate) {
    const open = easeOut(clamp((p - RAIN.gate) / 0.07)), end = clamp((p - RAIN.hit) / 0.2);
    if (end < 1) {
      const flare = p > RAIN.drop - 0.05 ? (p > RAIN.drop - 0.02 ? 2 : 1) : 0;
      const f = end > 0 ? Math.min(8, 3 + Math.floor(end * 6)) : flare, w = Math.round(64 * open / 2) * 2;
      F.save();
      F.globalAlpha = Math.min(1, (1 - end) / 0.3);
      F.drawImage(img, f * 64 + (64 - w) / 2, 0, w, 64, Math.round(bb.cx) - w / 2 * wide, Math.round(gateY - GATE_ROW * wide), w * wide, 64 * wide);
      F.restore();
    }
  }
  // 3. the rain: slim arrows fall with ease-in, stay stuck in the floor for a beat, then blink out
  {
    const lv = ultLevel('archer') >= 2, n = lv ? 20 : 14, [t0, t1] = RAIN.rain;
    for (let i = 0; i < n; i++) {
      const born = t0 + (t1 - t0) * i / (n - 1), q = (p - born) / 0.055, h = ((i * 7) % n) / (n - 1) - 0.5;
      if (q < 0) continue;
      const x = Math.round(bb.cx + h * bb.w * 1.35), tip = i % 3 === 1 && Math.abs(h) < 0.27 ? bb.cy + h * bb.h * 0.4 : ground + ((i * 5) % 4) * 2 * u;
      if (q < 1) lightArrow(F, x, gateY + (tip - gateY) * q * q, u, 1, 26);
      else {
        const r = (p - born - 0.055) / 0.17;
        if (r >= 1) continue;
        // the shaft quivers once as it bites
        lightArrow(F, x + (r < 0.24 ? (Math.floor(r * 25) % 2 ? u : -u) : 0), tip, u, (1 - r) / 0.3, 0);
        if (ready && r < 0.6) cel(F, fx, Math.min(8, 1 + Math.floor(r / 0.6 * 8)), ROW.star, x, tip - 2 * u, Math.max(1, Math.round(u / 2)));
      }
    }
  }
  // 4. the giant arrow: hangs in the gate for a held breath, drops, and the light bursts
  if (p > RAIN.drop - 0.05 && p < RAIN.hit + 0.1) {
    const show = smooth(clamp((p - RAIN.drop + 0.05) / 0.04)), q = clamp((p - RAIN.drop) / (RAIN.hit - RAIN.drop));
    const y0 = 2 * u, y1 = ground - 26 * wide, stuck = p - RAIN.hit; // tip in the floor, right through the enemy
    if (stuck >= 0) cel(F, img, 0, 1, bb.cx, y1, wide, (0.1 - stuck) / 0.05);
    else for (const [lag, a] of [[0.36, 0.2], [0.18, 0.45], [0, 1]]) if (!lag || q > lag) {
      const e = Math.max(0, q - lag);
      cel(F, img, 0, 1, bb.cx, y0 + (y1 - y0) * e * e * e, wide, a * show);
    }
  }
  const q = (p - RAIN.hit) / (1 - RAIN.hit);
  if (q >= 0) cel(F, img, Math.min(8, Math.floor(q ** 0.9 * 9)), 2, bb.cx, bb.cy, big, (1 - q) / 0.3);
  return true;
}
