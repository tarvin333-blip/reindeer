/** Magic pools of the Wilds (PATCH 285): three per fresh trip, two catches each. The fishing itself is src/ui/deepFishing.ts. */
import { sharedImage } from '../graphics/assetLoader';

export interface Pool { id: number; tx: number; ty: number; /** middle of the picture */ x: number; /** its lower edge = where the hero stands */ y: number; left: number }
export const POOLS = 3, POOL_TRIES = 2, POOL_ID = 570;
export const poolArt = (): string => `${import.meta.env.BASE_URL}assets/maps/pools.webp`;

/** Clear places far from each other, near water when the zone has some; tighter places only when nothing better is left. */
export function placePools(rnd: () => number, spots: number[], width: number, roomy: (tx: number, ty: number, tight: boolean) => boolean, wet: (tx: number, ty: number) => boolean, count = POOLS): Pool[] {
  const out: Pool[] = [], order = [...spots];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const good = order.filter(i => roomy(i % width, (i / width) | 0, false)), rest = order.filter(i => roomy(i % width, (i / width) | 0, true)), shore = good.filter(i => wet(i % width, (i / width) | 0));
  for (const [list, far] of [[shore, 20], [good, 16], [rest, 12], [rest, 7]] as [number[], number][]) for (const i of list) {
    const tx = i % width, ty = (i / width) | 0;
    if (out.length >= count) return out;
    if (out.every(p => Math.hypot(p.tx - tx, p.ty - ty) >= far)) out.push({ id: POOL_ID + out.length * POOL_TRIES, tx, ty, x: tx * 16 + 8, y: (ty + 1) * 16, left: POOL_TRIES });
  }
  return out;
}
/** Ids of the tries already used up, for `expedition.used`. */
export const poolsUsed = (pools: Pool[]): number[] => pools.flatMap(p => Array.from({ length: POOL_TRIES - p.left }, (_, k) => p.id + k));
export function resumePools(pools: Pool[], used: number[]): void { for (const p of pools) p.left = POOL_TRIES - Array.from({ length: POOL_TRIES }, (_, k) => p.id + k).filter(i => used.includes(i)).length; }

/** The pool lies flat; while something lives in it, light climbs out and now and then a back breaks the surface. */
export function drawPool(c: CanvasRenderingContext2D, zone: number, p: Pool, x: number, y: number, t: number): void {
  const i = sharedImage(poolArt());
  if (!i.complete || !i.naturalWidth) return;
  if (!p.left) c.globalAlpha = 0.72;
  c.drawImage(i, (Math.min(10, zone) - 1) * 64, 0, 64, 64, x - 32, y - 62, 64, 64);
  c.globalAlpha = 1;
  if (!p.left) return;
  const hue = GLOW[Math.min(10, zone) - 1], k = (t * 0.45 + p.id * 0.37) % 1;
  // rings spread on the water
  c.fillStyle = hue;
  const w = Math.round(5 + k * 13), h = Math.max(1, Math.round(w * 0.42));
  if (k < 0.8) for (let a = 0; a < 26; a++) { const q = (a / 26) * 6.283; if (k > 0.5 && a % 2) continue; c.fillRect(Math.round(x + Math.cos(q) * w), Math.round(y - 21 + Math.sin(q) * h), 1, 1); }
  // a fin goes round
  const f = t * 0.8 + p.id, fx = Math.round(x + Math.cos(f) * 12), fy = Math.round(y - 21 + Math.sin(f) * 4), s = Math.sin(f) > 0 ? 1 : -1;
  if (Math.sin(t * 0.7 + p.id) > -0.2) { c.fillStyle = 'rgba(20,16,50,.62)'; c.fillRect(fx - 4, fy, 8, 2); c.fillRect(fx - s, fy - 3, 2, 3); c.fillRect(fx + s, fy - 1, 2, 1); }
  // lights rise and swing
  for (let n = 0; n < 4; n++) { const q = (t * 0.3 + n * 0.27 + p.id * 0.1) % 1, X = Math.round(x + Math.sin(t * 1.3 + n * 2) * 5 + (n - 1.5) * 8), Y = Math.round(y - 22 - q * 26); c.fillStyle = q > 0.7 ? hue : '#ffffff'; c.fillRect(X, Y, 1, 1); if (q < 0.5) { c.fillStyle = hue; c.fillRect(X - 1, Y, 1, 1); c.fillRect(X + 1, Y, 1, 1); c.fillRect(X, Y - 1, 1, 1); c.fillRect(X, Y + 1, 1, 1); } }
}
const GLOW = ['#ffd3e4', '#d8f2ff', '#b8fff0', '#d8b4ff', '#bcdcff', '#ffd24a', '#ffd8ee', '#9cb8ff', '#ffe9a0', '#a8ffd8'];
