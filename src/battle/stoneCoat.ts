/**
 * Vanguard ULT (PATCH 236, user: "coat the blocks in stone, another layer, cracks in it, and it only breaks when the rock hits").
 * A shell of rock creeps over the bottom blocks, hairline cracks run through it, they fill with gold, and each shell bursts
 * when its spike arrives. `stone_coat.png`: 13 x 32px: 0-1 rim closing in, 2-4 whole, 5-6 hairline, 7-9 molten, 10-12 bursting.
 * Registered before the spikes (rockWave.ts), so the spikes always stand in FRONT. ultBoard.ts decides when.
 */
import { sharedImage } from '../graphics/assetLoader';
import { COLS, phys, registerBoardOverlay, ROWS } from './physics';

type C = CanvasRenderingContext2D;
export const STONE_MS = 260;
const img = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/stone_coat.png`);
interface Coat { t0: number; crack: number; n: number }
const coats = new Map<number, Coat>();
let bursts: { x: number; y: number; t0: number; n: number }[] = [];

/** Rock grows over a block, `delay` ms from now. */
export function coat(id: number, delay: number, n: number): void { coats.set(id, { t0: performance.now() + delay, crack: Infinity, n }); }
/** The cracks open on a block `delay` ms from now (0-150 ms hairline, then molten gold). */
export function crackCoat(id: number, delay: number): void { const c = coats.get(id); if (c) c.crack = performance.now() + delay; }
export function burstCoat(r: number, c: number, n: number): void {
  bursts.push({ x: phys.gridX + (c + 0.5) * phys.cellSize, y: phys.gridY + (r + 0.5) * phys.cellSize, t0: performance.now(), n });
}
export function resetCoats(): void { coats.clear(); bursts = []; }

function cell(c: C, f: number, cx: number, cy: number): void {
  const s = 32 * Math.max(1, Math.round(phys.cellSize / 22));
  c.drawImage(img, f * 32, 0, 32, 32, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
}
registerBoardOverlay(c => {
  if ((!coats.size && !bursts.length) || !img.naturalWidth) return;
  const now = performance.now(), cs = phys.cellSize, seen = new Set<number>();
  c.save();
  c.imageSmoothingEnabled = false;
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    const b = phys.grid[r][q], k = b && coats.get(b.id);
    if (!b || !k) continue;
    seen.add(b.id);
    const t = (now - k.t0) / STONE_MS;
    if (t < 0) continue;
    const x = phys.gridX + (q + 0.5) * cs, y = phys.gridY + (r + 0.5) * cs + (b.animY || 0), w = now - k.crack;
    const f = w >= 150 ? 7 + k.n % 3 : w >= 0 ? 5 + k.n % 2 : t < 0.4 ? 0 : t < 0.8 ? 1 : 2 + k.n % 3;
    // the shell trembles as the gold comes up
    cell(c, f, x + (w > 0 && w < 260 && Math.floor(w / 40) % 2 ? 1 : 0), y);
  }
  for (const id of coats.keys()) if (!seen.has(id)) coats.delete(id);
  bursts = bursts.filter(b => now - b.t0 < 260);
  for (const b of bursts) { const t = (now - b.t0) / 260; cell(c, 10 + Math.min(2, Math.floor(t * 3)), b.x, b.y + t * t * cs * 0.35); }
  c.restore();
});
