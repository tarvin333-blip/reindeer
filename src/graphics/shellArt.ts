/**
 * Shells round MERGED blocks (PATCH 247, user: "did you forget that special blocks merge?"). One rock or ice frame that fits a
 * block of any size, built from the 32px frames we already have (stone_coat.png 0-1, ice_rim.png 1): the corners stay, and
 * for every extra cell a stretch of the frame's own edge is laid in, back and forth, so the joints always meet.
 */
import type { ClassBlock } from '../data/classBlocks';
import { sharedImage } from './assetLoader';

const V = `${import.meta.env.BASE_URL}assets/vfx/`;
const SHEET: Record<ClassBlock, HTMLImageElement> = { stone: sharedImage(V + 'stone_coat.png'), ice: sharedImage(V + 'ice_rim.png') };
const run = (a: number, b: number): number[] => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (b > a ? i : -i));
/** Behind art line `at` - 1 come the lines `ins` (one cell's worth). */
interface Cut { at: number; ins: number[] }
const ROCK: Cut = { at: 16, ins: [...run(16, 21), ...run(21, 10), ...run(10, 15)] };
const CUTS: Record<ClassBlock, { x: Cut; y: Cut }> = {
  stone: { x: ROCK, y: ROCK },
  ice: { x: { at: 18, ins: [...run(17, 13), ...run(13, 17), ...run(17, 13), ...run(13, 17)] }, y: { at: 18, ins: [...run(17, 15), ...run(15, 20), ...run(20, 15), ...run(15, 17)] } }
};
/** Source line and frame of every line of a frame that is `extra` art pixels longer. Neighbouring stretches use different rocks. */
function lines(cut: Cut, extra: number): [number, number][] {
  const out: [number, number][] = run(0, cut.at - 1).map(s => [s, 1]), n = Math.max(1, Math.round(extra / 22));
  for (let i = 0; i < n && extra > 0; i++) {
    const len = Math.round((extra * (i + 1)) / n) - Math.round((extra * i) / n), a = Math.ceil(len / 2), I = cut.ins, m = I.length / 2;
    for (let k = 0; k < len; k++) out.push([k < a ? I[Math.min(k, m - 1)] : I[Math.max(m, I.length - (len - k))], i % 2]);
  }
  return [...out, ...run(cut.at, 31).map((s): [number, number] => [s, 1])];
}
const pixels: Partial<Record<ClassBlock, Uint32Array>> = {};
function source(kind: ClassBlock): Uint32Array | null {
  const im = SHEET[kind];
  if (pixels[kind] || !im.naturalWidth) return pixels[kind] ?? null;
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true })!;
  cv.width = 64; cv.height = 32;
  g.drawImage(im, 0, 0, 64, 32, 0, 0, 64, 32);
  return (pixels[kind] = new Uint32Array(g.getImageData(0, 0, 64, 32).data.buffer));
}
const made = new Map<string, HTMLCanvasElement>();
/** The frame for a block `nx` x `ny` art pixels bigger than one cell (canvas = 32 + nx by 32 + ny). */
export function shellFrame(kind: ClassBlock, nx: number, ny: number): HTMLCanvasElement | null {
  const key = `${kind}${nx},${ny}`, old = made.get(key), src = old ? null : source(kind);
  if (old || !src) return old ?? null;
  const X = lines(CUTS[kind].x, nx), Y = lines(CUTS[kind].y, ny), cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  cv.width = X.length; cv.height = Y.length;
  const img = g.createImageData(cv.width, cv.height), out = new Uint32Array(img.data.buffer), top = CUTS[kind].x.at, left = CUTS[kind].y.at;
  Y.forEach(([sy, fy], y) => X.forEach(([sx, fx], x) => {
    const inX = x >= top && x < top + nx, inY = y >= left && y < left + ny;
    if (inX && inY) return; // the middle stays open
    const f = kind === 'ice' ? 1 : inX ? fx : inY ? fy : 1;
    out[y * cv.width + x] = src[sy * 64 + f * 32 + sx];
  }));
  g.putImageData(img, 0, 0);
  if (made.size > 90) made.clear();
  made.set(key, cv);
  return cv;
}

const GEM: Record<ClassBlock, string[]> = { stone: ['#27182b', '#fcedfd', '#e0a4f7', '#a45fd0', '#6a3a8c'], ice: ['#17305c', '#ffffff', '#a8ecff', '#43b4ff', '#1f6fd0'] };
const CUTGEM = ['.000.', '01230', '02340', '03440', '.000.'];
/** One gem per Stone or Ice Block inside a merged block, set in its frame. */
export function drawGem(c: CanvasRenderingContext2D, kind: ClassBlock, x: number, y: number, k: number): void {
  CUTGEM.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = GEM[kind][+ch]; c.fillRect(x + i * k, y + j * k, k, k); } }));
}
