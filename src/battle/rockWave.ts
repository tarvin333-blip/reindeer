/**
 * Vanguard ULT, second beat (PATCH 210, user + reference picture): a wave of slanted rock spikes stabs up out of the
 * board floor from left to right, tall and short mixed. Tall spikes stand BEHIND the blocks (underlay), short ones and
 * rubble in front (overlay). They hold for a beat, then crumble in the same order and the stack falls.
 * The rock is the illustrated vanguard_earth.webp (PATCH 217), 1 art px = 3 CSS px, the hero's own pixel (PATCH 218). ultBoard.ts decides which blocks break and when.
 */
import { earthImage, earthReady, spr } from '../graphics/goldEarth';
import { COLS, phys, registerBoardOverlay, registerBoardUnderlay, ROWS } from './physics';

type C = CanvasRenderingContext2D;
const U = 3, RISE = 130, FALL = 460;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const hash = (n: number): number => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };

interface Art { h: number; lean: number; base: number; w: number; sx: number; sy: number }
/** An illustrated spike (vanguard_earth.webp): the top `h` rows show, the rest of it is still under the floor. */
function spikeArt(h: number, seed: number): Art {
  const [sx, sy, w, full] = spr('tall', seed), H = Math.min(h, full), lean = Math.round(H * 0.3);
  return { h: H, w, sx, sy, lean, base: Math.round(w * 0.84) - lean };
}
/** What stands in front of the blocks: small ore and boulders, whole. */
function footArt(i: number): Art {
  const [sx, sy, w, h] = i % 2 ? spr('ore', i) : spr('boulder', i);
  return { h, w, sx, sy, lean: 0, base: Math.round(w / 2) };
}
/** Loose stones: pebbles, amethyst splinters and nuggets. */
function stone(c: C, i: number, x: number, y: number): void {
  const [sx, sy, w, h] = i % 5 === 4 ? spr('nugget', i) : i % 3 === 2 ? spr('shard', i) : spr('pebble', i * 5);
  c.imageSmoothingEnabled = false;
  c.drawImage(earthImage, sx, sy, w, h, Math.round(x - (w * U) / 2), Math.round(y - h * U), w * U, h * U);
}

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
  spikes.push({ art: spikeArt(tall, col), x, t0: now, end: Infinity, front: false });
  spikes.push({ art: footArt(col), x: x - cs * (0.25 + hash(seed + 6) * 0.2), t0: now + 50, end: Infinity, front: true });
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
  const e = p < 1 ? 1.08 * (1 - (1 - p) ** 3) : 1.08 - 0.08 * clamp((p - 1) / 0.7), d = clamp((now - s.end) / FALL), { h, lean, base, w, sx, sy } = s.art;
  if (d >= 1) return;
  const shake = d > 0 && d < 0.25 ? (Math.floor(now / 30) % 2 ? U : -U) : 0, sink = d * d * h * 0.5;
  const hid = h * (1 - e) + sink, x = s.x - (base + lean * (1 - e)) * U + shake, y = floorY() - h * U + hid * U;
  const lost = Math.round(h * clamp((d - 0.15) / 0.85)); // it breaks from the tip downwards
  const top = Math.max(lost, 0), rows = h - Math.max(0, hid) - top;
  if (rows <= 0) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(earthImage, sx, sy + top, w, rows, Math.round(x), Math.round(y + top * U), w * U, Math.round(rows * U));
  c.restore();
}
function draw(c: C, front: boolean): void {
  if ((!spikes.length && !chips.length) || !earthReady()) return;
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
