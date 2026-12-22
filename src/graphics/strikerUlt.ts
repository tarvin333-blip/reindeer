/**
 * Striker ultimate "Dash Rush" (PATCH 191): a spirit stag of golden fire rises behind the hero, charges
 * through the enemy, the hero dashes in behind it and cuts three times, and the last cross bursts.
 * Fractions of STRIKER_ULT_MS; combat.ts moves the hero and shakes the enemy on the same marks.
 */
import { sharedImage } from './assetLoader';
import type { FxStage } from './classFx';

export const STRIKER_ULT_PATH = `${import.meta.env.BASE_URL}assets/vfx/striker_ult.webp`;
const img = sharedImage(STRIKER_ULT_PATH);
const cuts = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/flurry_slash.png`);
export const STRIKER_ULT_MS = 2200;
/** rise: stag appears, charge: it leaps, ram: it hits, cut: three slashes, burst: finisher, home: hero returns. */
export const RUSH = { rise: 0.03, charge: 0.24, ram: 0.35, cut: [0.43, 0.51, 0.59], burst: 0.68, home: 0.82 };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
type C = CanvasRenderingContext2D;

function cel(c: C, src: HTMLImageElement, f: number, row: number, x: number, y: number, u: number, a = 1, flip = false): void {
  if (a <= 0) return;
  const S = 64 * u;
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.translate(Math.round(x), Math.round(y));
  if (flip) c.scale(-1, 1);
  c.drawImage(src, f * 64, row * 64, 64, 64, -S / 2, -S / 2, S, S);
  c.restore();
}

export function drawStrikerUlt(p: number, s: FxStage | null): boolean {
  if (!s || !img.complete || !img.naturalWidth) return false;
  if (p >= 1) return true;
  const { front: F, back: B, half: u, hb, bb, ground } = s;
  const big = Math.max(1, Math.round(u * 1.5)), tall = u * 2, y = ground - 22 * tall, gallop = Math.floor(p * 34) % 8;
  if (p < RUSH.charge) {
    // the spirit gathers behind the hero, a little taller than them, and paws the ground
    const k = smooth(clamp((p - RUSH.rise) / 0.13)), crouch = smooth(clamp((p - 0.18) / 0.06));
    cel(B, img, 0, 0, hb.cx - crouch * 10 * u, y + (1 - k) * 16 * u, tall, k * 0.95);
  } else if (p < RUSH.ram + 0.12) {
    // charge: ease-in through the enemy and off the screen, echoes behind it
    const q = (p - RUSH.charge) / (RUSH.ram - RUSH.charge), x0 = hb.cx - 10 * u;
    for (const [lag, a] of [[0.3, 0.22], [0.15, 0.45], [0, 1]]) {
      const e = Math.max(0, q - lag);
      cel(F, img, gallop, 0, x0 + (bb.cx - x0) * e * e, y - Math.sin(Math.min(1, e) * Math.PI) * 5 * u, tall, a * (q > 1 ? 1 - (q - 1) / 1.1 : 1));
    }
  }
  // three crossed cuts, each in a new place, mirrored in turn
  if (cuts.complete && cuts.naturalWidth) RUSH.cut.forEach((t, i) => {
    const q = (p - t) / 0.14;
    if (q < 0 || q >= 1) return;
    cel(F, cuts, Math.min(3, Math.floor(q * 4)), 0, bb.cx + [-0.16, 0.18, 0][i] * bb.w, bb.cy + [0.1, -0.12, 0][i] * bb.h, i === 2 ? big : u, 1, i === 1);
  });
  const q = (p - RUSH.burst) / (1 - RUSH.burst);
  if (q >= 0) cel(F, img, Math.min(7, Math.floor(q ** 0.9 * 8)), 1, bb.cx, bb.cy, u * 2, (1 - q) / 0.3);
  return true;
}
