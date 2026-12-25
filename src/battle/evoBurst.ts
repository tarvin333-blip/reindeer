/**
 * The burst of an evolved unit (PATCH 287): it leaps out of its breaking block, its own emblem flares up behind it, and small emblems
 * fly the way that suits the unit. Everything is a sprite, moved by code; figures fade by falling apart into pixels, never by blur.
 */
import { EVOS } from '../data/evolution';
import { fly, out } from './evoFlight';
import { EMBLEM_SHEET, UNIT_ORDER, UNIT_SHEET } from '../graphics/blockArt';
import { sharedImage } from '../graphics/assetLoader';
import { COLS, phys, registerBoardOverlay, registerEvoBurst } from './physics';

type C = CanvasRenderingContext2D;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 0 = whole, 1-3 = more and more pixels gone, 4 = white. */
const kit = new Map<string, HTMLCanvasElement[]>();
function forms(sheet: string, col: number, row: number): HTMLCanvasElement[] | undefined {
  const key = `${sheet}|${col}|${row}`, hit = kit.get(key), img = sharedImage(sheet);
  if (hit) return hit;
  if (!img.complete || !img.naturalWidth) return undefined;
  const out = [0, 1, 2, 3, 4].map(n => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(img, col * 32, row * 32, 32, 32, 0, 0, 32, 32);
    if (n === 4) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fffdf0'; c.fillRect(0, 0, 32, 32); }
    else if (n) { const d = c.getImageData(0, 0, 32, 32); for (let i = 0; i < 1024; i++) if (BAYER[(i % 4) + ((i >> 5) % 4) * 4] < n * 4) d.data[i * 4 + 3] = 0; c.putImageData(d, 0, 0); }
    return cv;
  });
  kit.set(key, out);
  return out;
}
/** Build the pictures of the deck behind the loading screen. */
export function warmEvo(units: string[]): void { for (const id of units) { const k = UNIT_ORDER.indexOf(id); if (k >= 0) { forms(UNIT_SHEET, k, 1); forms(EMBLEM_SHEET, k, 0); } } }

interface Show { unit: string; x: number; y: number; t0: number; n: number }
let shows: Show[] = [];
export const EVO_MS = 1250;
registerEvoBurst((unit, x, y, blocks, nth) => { shows.push({ unit, x: x + nth * phys.cellSize, y, t0: performance.now() + nth * 90, n: Math.min(12, 6 + blocks) }); });

const put = (c: C, cv: HTMLCanvasElement, x: number, y: number, s: number): void => { c.drawImage(cv, Math.round(x - 16 * s), Math.round(y - 16 * s), 32 * s, 32 * s); };
function paint(c: C, s: Show, now: number): void {
  const p = (now - s.t0) / EVO_MS, col = UNIT_ORDER.indexOf(s.unit), hero = forms(UNIT_SHEET, col, 1), mark = forms(EMBLEM_SHEET, col, 0), boom = EVOS[s.unit]?.boom;
  if (p < 0 || p >= 1 || !hero || !mark || !boom) return;
  const cs = phys.cellSize, x0 = phys.gridX, x1 = x0 + cs * COLS, X = Math.max(x0 + 40, Math.min(x1 - 40, s.x));
  // the hero of the moment jumps out, high enough to leave the damage number free
  const jump = p < 0.3 ? out(p / 0.3) : 1, lift = jump * Math.min(cs * 1.95, s.y - phys.gridY - 40) + (p > 0.76 ? (p - 0.76) * cs * 1.4 : 0);
  // the emblem flares up behind: white for a moment, then in colour, then it falls apart
  const q = (p - 0.08) / 0.5, big = cs > 40 ? 3 : 2;
  if (q > 0 && q < 1) {
    const drop = boom === 'slam' ? (q < 0.25 ? -(1 - (q / 0.25) ** 2) * cs * 2.4 : 0) : 0;
    put(c, mark[q < 0.12 ? 4 : q < 0.6 ? 0 : 1 + Math.min(2, Math.floor((q - 0.6) / 0.14))], X, s.y - lift + drop, q < 0.1 ? big - 1 : big);
  }
  const r = (p - 0.14) / 0.78;
  if (r > 0 && r < 1) for (let i = 0; i < s.n; i++) { const q = fly(boom, i, s.n, r); if (q) put(c, mark[r < 0.62 ? 0 : 1 + Math.min(2, Math.floor((r - 0.62) / 0.13))], X + q[0] * cs, s.y + q[1] * cs, 1); }
  put(c, hero[p < 0.07 ? 4 : p < 0.76 ? 0 : 1 + Math.min(2, Math.floor((p - 0.76) / 0.08))], X, s.y - lift, 2);
}
registerBoardOverlay(c => {
  if (!shows.length) return;
  const now = performance.now();
  shows = shows.filter(s => now - s.t0 < EVO_MS);
  c.save(); c.imageSmoothingEnabled = false;
  for (const s of shows) paint(c, s, now);
  c.restore();
});
/** The same burst anywhere else (evolution scene, DEV viewer): time in ms, `cs` = size of a cell. */
export function paintEmblem(c: C, unit: string, x: number, y: number, r: number, cs: number, n = 10): void {
  const mark = forms(EMBLEM_SHEET, UNIT_ORDER.indexOf(unit), 0), boom = EVOS[unit]?.boom;
  if (mark && boom && r > 0 && r < 1) for (let i = 0; i < n; i++) { const q = fly(boom, i, n, r); if (q) put(c, mark[r < 0.62 ? 0 : 1 + Math.min(2, Math.floor((r - 0.62) / 0.13))], x + q[0] * cs, y + q[1] * cs, 1); }
}
export const evoForm = (unit: string, row: number, n: number): HTMLCanvasElement | undefined => forms(UNIT_SHEET, UNIT_ORDER.indexOf(unit), row)?.[n];
