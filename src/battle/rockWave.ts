/**
 * Vanguard ULT, second beat (PATCH 210, user + reference picture): a wave of slanted rock spikes stabs up out of the
 * board floor from left to right, tall and short mixed. Tall spikes stand BEHIND the blocks (underlay), short ones and
 * rubble in front (overlay). They hold for a beat, then crumble in the same order and the stack falls.
 * Spikes are drawn by code, 1 art px = 2 CSS px, no outline. ultBoard.ts decides which blocks break and when.
 */
import { COLS, phys, registerBoardOverlay, registerBoardUnderlay, ROWS } from './physics';

type C = CanvasRenderingContext2D;
const ROCK = { hi: '#d2c2b6', light: '#9d8c84', body: '#72635f', shade: '#50454b', dark: '#352d38' };
const U = 2, RISE = 130, FALL = 460;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const hash = (n: number): number => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };

interface Art { cv: HTMLCanvasElement; h: number; lean: number; base: number }
/** One spike: wide foot, blunt tip leaning right, stepped facets lit from the left, deep shadow on the right. */
function spikeArt(h: number, w: number, seed: number): Art {
  const lean = Math.round(h * 0.52), pad = 6, cv = document.createElement('canvas');
  cv.width = lean + w + pad * 2 + 6; cv.height = h;
  const c = cv.getContext('2d')!, base = pad + w;
  const dot = (x: number, y: number, n: number, col: string): void => { if (n > 0) { c.fillStyle = col; c.fillRect(Math.round(x), y, Math.round(n), 1); } };
  const cut = [0, 0.3 + hash(seed) * 0.12, 0.62 + hash(seed + 1) * 0.12];
  for (let y = 0; y < h; y++) {
    const k = y / h, f = k >= cut[2] ? 2 : k >= cut[1] ? 1 : 0, into = y - cut[f] * h;
    const ax = base + lean * (1 - k);
    const bulge = f ? Math.min(2, into * 0.5) : 0; // each facet steps out a little
    const xl = Math.round(ax - w * 0.92 * k - bulge), xr = Math.round(ax + 2 + w * 0.2 * k);
    const dark = k < 0.24 ? 0 : Math.round(w * 0.34 * (k - 0.2)) + 1, shade = k < 0.12 ? 1 : 2;
    dot(xl, y, xr - xl, ROCK.body);
    dot(xr - dark, y, dark, ROCK.dark);
    dot(xr - dark - shade, y, shade, ROCK.shade);
    if (into < h * 0.2) dot(xr - dark - shade - 2 - Math.floor(into / 6), y, 2, ROCK.light); // lit ridge under each step
    if (into < 2.5) dot(xl, y, Math.max(2, (xr - xl) * 0.55), ROCK.light);
    if (f && into >= 2 && into < 7) dot(xr - dark - shade - 6 - into * 0.7, y, 2, ROCK.shade);
    if (y < 3) dot(xl, y, xr - xl, y < 2 ? ROCK.hi : ROCK.light);
  }
  // a vein of gold ore climbs the lit face, thick and thin, with short side branches (PATCH 216, user)
  const g = (x: number, y: number, n: number, col: string): void => { c.globalCompositeOperation = 'source-atop'; dot(x, y, n, col); };
  for (const [from, side, s2] of [[0.1, -0.42, 0], [0.45, -0.16, 7]]) {
    let wob = 0;
    for (let y = Math.round(h * from); y < h; y++) {
      const k = y / h;
      if (y % 3 === 0) wob += Math.round((hash(seed + y + s2) - 0.5) * 3.2);
      wob = Math.max(-4, Math.min(4, wob));
      const x = base + lean * (1 - k) + w * side * k + wob, n = hash(seed + Math.floor(y / 4) + s2) > 0.5 ? 2 : 1;
      g(x, y, n, '#f5a81c'); if (n > 1) g(x, y, 1, '#ffe27a');
      if (y % 9 === 4) for (let q = 1; q < 5; q++) g(x + q * (hash(seed + y) > 0.5 ? 1 : -1), y - q, 1, '#f5a81c');
    }
  }
  c.globalCompositeOperation = 'source-over';
  return { cv, h, lean, base };
}
/** Loose stones, drawn as little lit boulders (never bare squares). */
const STONES = [
  ['.hhh..', 'hhhll.', 'hllbb.', 'lbbbs.'],
  ['..hh.', '.hhll', 'hllbb', 'lbbss'],
  ['.gG.', 'gGGo', 'Gooo']
];
const SCOL: Record<string, string> = { h: ROCK.hi, l: ROCK.light, b: ROCK.body, s: ROCK.shade, g: '#fff6c8', G: '#ffd84e', o: '#f5a81c' }; // every third stone is a nugget
function stone(c: C, i: number, x: number, y: number): void {
  STONES[i % 3].forEach((row, j) => { for (let q = 0; q < row.length; q++) if (row[q] !== '.') { c.fillStyle = SCOL[row[q]]; c.fillRect(Math.round(x / U) * U + (q - 3) * U, Math.round(y / U) * U + (j - row_h(i)) * U, U, U); } });
}
const row_h = (i: number): number => STONES[i % 3].length;

interface Spike { art: Art; x: number; t0: number; end: number; front: boolean }
interface Chip { i: number; x: number; y: number; vx: number; vy: number; t0: number; rest: boolean; end: number }
let spikes: Spike[] = [], chips: Chip[] = [];
const floorY = (): number => phys.gridY + ROWS * phys.cellSize;

/** The ground opens under a column: one tall spike behind the blocks, a short one in front, stones thrown aside. */
export function raiseSpike(col: number, rows: number): void {
  const cs = phys.cellSize, a = cs / U, now = performance.now(), seed = col * 13 + Math.floor(now / 1000) % 50;
  // heights rise and dip like a wave, never two alike
  const swell = [0.62, 1, 0.74, 1.28, 0.86, 1.12][col % 6] + (hash(seed) - 0.5) * 0.2;
  const tall = Math.round(a * (rows + 1.1) * swell), x = phys.gridX + (col + 0.45) * cs;
  spikes.push({ art: spikeArt(tall, Math.round(a * 0.95), seed), x, t0: now, end: Infinity, front: false });
  spikes.push({ art: spikeArt(Math.round(a * (0.7 + hash(seed + 4) * 0.7)), Math.round(a * 0.5), seed + 5), x: x - cs * (0.25 + hash(seed + 6) * 0.2), t0: now + 50, end: Infinity, front: true });
  for (let i = 0; i < 8; i++) chips.push({ i: i + col, x: x + (i - 2.5) * cs * 0.16, y: floorY(), vx: (hash(seed + i) - 0.35) * 190, vy: -130 - hash(seed + i + 9) * 230, t0: now, rest: i < 4, end: Infinity });
}
/** The spikes give way one after the other, left to right. Returns ms until the last one is down. */
export function crumbleSpikes(): number {
  const now = performance.now(), cs = phys.cellSize;
  let last = 0;
  for (const s of spikes) {
    const c = clamp((s.x - phys.gridX) / (COLS * cs)) * COLS, at = c * 55;
    s.end = now + at;
    last = Math.max(last, at);
    if (s.front) continue;
    for (let i = 0; i < 5; i++) {
      const k = (i + 0.5) / 5;
      chips.push({ i: i + Math.floor(c), x: s.x + s.art.lean * U * k, y: floorY() - s.art.h * U * k, vx: (hash(c * 7 + i) - 0.4) * 150, vy: -40 - hash(i + c) * 80, t0: s.end + (1 - k) * 170, rest: false, end: 0 });
    }
  }
  for (const c of chips) if (c.end === Infinity) c.end = now + last + 260;
  return last + 260;
}
export function resetSpikes(): void { spikes = []; chips = []; }

function drawSpike(c: C, s: Spike, now: number): void {
  const p = (now - s.t0) / RISE;
  if (p <= 0) return;
  // thrusts along its own slant: overshoots a little, then settles
  const e = p < 1 ? 1.08 * (1 - (1 - p) ** 3) : 1.08 - 0.08 * clamp((p - 1) / 0.7), d = clamp((now - s.end) / FALL), { cv, h, lean, base } = s.art;
  if (d >= 1) return;
  const shake = d > 0 && d < 0.25 ? (Math.floor(now / 30) % 2 ? U : -U) : 0, sink = d * d * h * 0.5;
  const hid = Math.round(h * (1 - e) + sink), x = s.x - (base + lean * (1 - e)) * U + shake, y = floorY() - h * U + hid * U;
  const lost = Math.round(h * clamp((d - 0.15) / 0.85)); // it breaks from the tip downwards
  const top = Math.max(lost, 0), rows = h - Math.max(0, hid) - top;
  if (rows <= 0) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(cv, 0, top, cv.width, rows, Math.round(x / U) * U, Math.round(y / U) * U + top * U, cv.width * U, rows * U);
  c.restore();
}
function draw(c: C, front: boolean): void {
  if (!spikes.length && !chips.length) return;
  const now = performance.now(), fl = floorY();
  c.save();
  c.beginPath(); c.rect(0, 0, phys.cw, fl + 1); c.clip();
  for (const s of spikes) if (s.front === front) drawSpike(c, s, now);
  if (front) {
    for (const q of chips) {
      const t = (now - q.t0) / 1000;
      if (t < 0) continue;
      const y = q.y + q.vy * t + 520 * t * t, land = y >= fl, tl = (-q.vy + Math.sqrt(q.vy * q.vy + 2080 * (fl - q.y))) / 1040;
      if (land && !q.rest) continue; // bursts into the dust
      if (now > q.end && Math.floor(now / 40) % 2) continue;
      stone(c, q.i, q.x + q.vx * (land ? tl : t), land ? fl : y);
    }
    chips = chips.filter(q => now < q.end + 200 || (!q.rest && now < q.t0 + 1200));
    spikes = spikes.filter(s => now < s.end + FALL);
  }
  c.restore();
}
registerBoardUnderlay(c => draw(c, false));
registerBoardOverlay(c => draw(c, true));
