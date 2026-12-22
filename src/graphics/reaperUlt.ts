/**
 * Winter Reaper ultimate "Winter Harvest" (PATCH 194, user picked: one giant frost reaper, one single cut).
 * The stage darkens, the spirit rises behind the hero, glides in front of the enemy, swings once, and falls apart
 * into motes that become the violet tide on the board (boardFlow.ts).
 * Atlas reaper_ult.webp, 96px cells: row 0 idle x9, row 1 swing x9 (blade lands on frame 4), row 2 dissolve x9.
 */
import { sharedImage } from './assetLoader';
import { CLASS_FX_PATH, ROW, type FxStage } from './classFx';

export const REAPER_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/reaper_ult.webp`;
const img = sharedImage(REAPER_ULT_PATH), fx = sharedImage(CLASS_FX_PATH);
export const REAPER_ULT_MS = 2700;
/** rise: it appears, glide: it moves in, swing: blade starts, hit: the cut, fade: it falls apart. */
export const HARVEST = { rise: 0.03, glide: 0.26, swing: 0.34, hit: 0.44, fade: 0.62 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - (1 - v) ** 3;
type C = CanvasRenderingContext2D;

function cel(c: C, src: HTMLImageElement, S: number, f: number, row: number, x: number, bottom: number, u: number, a: number, show = 1): void {
  if (a <= 0 || show <= 0) return;
  const h = Math.round(S * clamp(show));
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.drawImage(src, f * S, row * S, S, h, Math.round(x - S * u / 2), Math.round(bottom - h * u), S * u, h * u);
  c.restore();
}

export function drawReaperUlt(p: number, s: FxStage | null): boolean {
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half, hb, bb, ground } = s, H = HARVEST;
  const u = half, foot = ground + 5 * half;
  // night falls behind the fighters while the spirit is here
  const night = smooth(clamp(p / 0.12)) * (1 - smooth(clamp((p - H.fade) / 0.2)));
  B.save(); B.globalAlpha = night * 0.62; B.fillStyle = '#150b3a'; B.fillRect(0, 0, B.canvas.width, B.canvas.height); B.restore();
  // it rises out of the floor behind the hero, hovers, then glides in front of the enemy
  const home = hb.cx + 6 * half, there = bb.cx - 27 * u, g = smooth(clamp((p - H.glide) / (H.hit - H.glide - 0.02)));
  const x = home + (there - home) * g, bob = Math.round(Math.sin(p * 22) * 1.5) * half * (p < H.swing ? 1 : 0);
  const rise = easeOut(clamp((p - H.rise) / 0.14));
  if (p < H.fade) {
    const c = p < H.glide ? B : F;
    const q = (p - H.swing) / (H.hit - H.swing);
    const row = q < 0 ? 0 : 1, f = q < 0 ? Math.floor(p * 40) % 9 : q < 1 ? Math.floor(q * q * 4) : Math.min(8, 4 + Math.floor((p - H.hit) / (H.fade - H.hit) * 5));
    // echoes of the glide
    if (g > 0 && g < 1) for (const [lag, a] of [[0.26, 0.18], [0.13, 0.32]]) cel(F, img, 96, f, row, home + (there - home) * Math.max(0, g - lag), foot, u, a);
    cel(c, img, 96, f, row, x, foot + bob, u, clamp((p - H.rise) / 0.05), rise);
  } else cel(F, img, 96, Math.min(8, Math.floor((p - H.fade) / 0.26 * 9)), 2, there, foot, u, 1);
  // the cut: one enormous crescent goes through the enemy, ice and violet fire answer it
  const q = (p - H.hit + 0.02) / 0.3;
  if (q > 0 && q < 1 && fx.complete) {
    const k = Math.min(8, Math.floor(q ** 0.8 * 9)), big = half * 2;
    cel(F, fx, 64, k, ROW.reap, bb.cx + easeOut(q) * bb.w * 0.22, bb.cy + 32 * big, big, 1);
  }
  const r = (p - H.hit) / 0.5;
  if (r > 0 && r < 1 && fx.complete) {
    const f = Math.min(8, Math.floor(r * 9)), show = easeOut(clamp(r / 0.16)), a = (1 - r) / 0.35;
    cel(B, fx, 64, f, ROW.lotus, bb.cx, ground + 4 * half, half * 2, a);
    for (const d of [-0.75, 0.75]) cel(B, fx, 64, f, ROW.flame, bb.cx + d * bb.w, ground + 4 * half, half, a, show);
  }
  return true;
}
