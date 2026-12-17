/**
 * ULT effects on the puzzle board (PATCH 42). Each class ultimate also reshapes the blocks:
 *  - Ice Mage  "Snowfall": pixel snowflakes drift down, encase the top blocks of every column in ice,
 *                          then the ice shatters from the top row downwards.
 *  - Striker   "X-Slash":  two sword slashes cross the board diagonally; blocks on the X explode.
 *  - Vanguard  "Ground Pound": a crack races along the floor, the bottom 2 rows smash, the board drops.
 *  - Cleric    "Sanctify": light pillars fall into the 3 fullest columns and turn their blocks into the
 *                          board's most common colour (big groups) + the next piece is that colour's Crash Orb.
 * Pixel squares only, no outlines, eased motion (see .claude/skills/pixel-game-juice).
 */
import { SFX } from '../audio/sfx';
import { sharedImage } from '../graphics/assetLoader';
import { getUnitById, getUnitColorGroup } from '../data/units';
import {
  applyGravity,
  battle,
  COLS,
  getDeckUnitId,
  phys,
  registerBoardOverlay,
  ROWS,
  shatterBoardCells,
  spawnParticles,
  spawnShockwave,
  triggerAppShake
} from './physics';

interface Fx {
  t0: number;
  dur: number;
  draw: (ctx: CanvasRenderingContext2D, k: number, now: number) => void;
}
const fxs: Fx[] = [];
/** cell id -> time (ms) the ice started forming on it */
const frozen = new Map<number, number>();

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const unit = () => Math.max(2, Math.round(phys.cellSize / 12));
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

function posOf(id: number): { r: number; c: number } | null {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (phys.grid[r][c]?.id === id) return { r, c };
  return null;
}
function cellXY(r: number, c: number): { x: number; y: number } {
  return { x: phys.gridX + c * phys.cellSize, y: phys.gridY + r * phys.cellSize };
}
function addFx(dur: number, draw: Fx['draw']): void {
  fxs.push({ t0: performance.now(), dur, draw });
}

export function resetUltBoard(): void {
  fxs.length = 0;
  frozen.clear();
}

// ─────────────────────────── drawing ───────────────────────────
// User art, 4 x 32px frames each. ice_block: sprout, frame, full ice cube, shards.
// snowflake: small, medium, big, sparkle dust.
function sheet(name: string): HTMLImageElement {
  return sharedImage(`${import.meta.env.BASE_URL}assets/vfx/${name}.png`);
}
const iceBlockImg = sheet('ice_block');
const flakeImg = sheet('snowflake');
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
/** Draw frame f of a 32px sheet centred on (cx, cy) at an integer scale k. */
function frame(ctx: CanvasRenderingContext2D, im: HTMLImageElement, f: number, cx: number, cy: number, k: number, alpha = 1): void {
  const s = 32 * k;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(im, f * 32, 0, 32, 32, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
  ctx.restore();
}
/** Integer scale so the ice cube (22px of its 32px frame) covers one board cell. */
const iceK = () => Math.max(1, Math.round(phys.cellSize / 22));
const flakeK = () => Math.max(1, Math.round((phys.cellSize * 0.55) / 20));

function drawIce(ctx: CanvasRenderingContext2D, r: number, c: number, p: number, now: number): void {
  const cs = phys.cellSize;
  const u = unit();
  const { x, y } = cellXY(r, c);
  const cell = phys.grid[r][c];
  const yy = y + (cell?.animY || 0);
  if (ready(iceBlockImg)) {
    // sprout -> frame -> full cube; the block stays visible INSIDE, tinted ice-blue (trap rule)
    const f = p < 0.4 ? 0 : p < 0.8 ? 1 : 2;
    if (f === 2) {
      ctx.fillStyle = 'rgba(70, 150, 225, 0.5)';
      ctx.fillRect(x, yy, cs, cs);
    }
    frame(ctx, iceBlockImg, f, x + cs / 2, yy + cs / 2, iceK(), f === 2 ? 0.62 : 1);
    if (f === 2 && Math.sin(now / 140 + c * 1.7 + r) > 0.75) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + cs - u * 4, yy + u * 3, u, u);
    }
    return;
  }
  // Ice grows from the top of the block downwards (where the flake landed)
  const h = Math.round((cs * easeOut(Math.min(1, p))) / u) * u;
  ctx.fillStyle = 'rgba(96, 180, 240, 0.62)';
  ctx.fillRect(x, yy, cs, h);
  // Frosted dithered rim (no outline): denser near the edges
  ctx.fillStyle = 'rgba(235, 248, 255, 0.85)';
  const n = Math.floor(cs / u);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (j * u >= h) continue;
      const edge = Math.min(i, j, n - 1 - i, n - 1 - j);
      if (edge > 1) continue;
      if (BAYER[(i % 4) * 4 + (j % 4)] < (edge === 0 ? 9 : 4)) ctx.fillRect(x + i * u, yy + j * u, u, u);
    }
  }
  // Glossy highlight: a short diagonal of 3 squares near the top-left
  if (h > cs * 0.5) {
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 3; k++) ctx.fillRect(x + u * (2 + k), yy + u * (4 - k), u, u);
    // twinkle
    if (Math.sin(now / 140 + c * 1.7 + r) > 0.6) ctx.fillRect(x + cs - u * 3, yy + u * 2, u, u);
  }
}

function drawFlake(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, big: boolean): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - u / 2, y - u / 2, u, u);
  ctx.fillStyle = big ? '#e6f6ff' : 'rgba(230,246,255,0.8)';
  const arm = big ? 2 : 1;
  for (let k = 1; k <= arm; k++) {
    ctx.fillRect(x - u / 2 + k * u, y - u / 2, u, u);
    ctx.fillRect(x - u / 2 - k * u, y - u / 2, u, u);
    ctx.fillRect(x - u / 2, y - u / 2 + k * u, u, u);
    ctx.fillRect(x - u / 2, y - u / 2 - k * u, u, u);
  }
  if (big) {
    ctx.fillStyle = '#9fd4f5';
    ctx.fillRect(x - u / 2 + u, y - u / 2 + u, u, u);
    ctx.fillRect(x - u / 2 - u, y - u / 2 - u, u, u);
    ctx.fillRect(x - u / 2 + u, y - u / 2 - u, u, u);
    ctx.fillRect(x - u / 2 - u, y - u / 2 + u, u, u);
  }
}

/** Tapered pixel band from (ax,ay) to (bx,by): fat in the middle, needle-sharp at both ends. */
function taperBand(
  ctx: CanvasRenderingContext2D,
  ax: number, ay: number, bx: number, by: number,
  maxW: number, core: string, body: string, rim: string
): void {
  const u = unit();
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 1) return;
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const steps = Math.ceil(len / u);
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const w = Math.sin(Math.PI * s) * maxW;
    const px = ax + (bx - ax) * s;
    const py = ay + (by - ay) * s;
    for (let o = -w; o <= w; o += u) {
      const f = Math.abs(o) / Math.max(1, w);
      ctx.fillStyle = f < 0.3 ? core : o > 0 && f > 0.7 ? rim : body;
      ctx.fillRect(Math.round((px + nx * o) / u) * u, Math.round((py + ny * o) / u) * u, u, u);
    }
  }
}


// ─────────────────────────── hard, one-by-one block breaks ───────────────────────────
/**
 * Break blocks ONE AT A TIME so they feel solid (user rule): a tiny hitch,
 * then the block gives way with a white impact frame, hit-stop, a heavy clack and chunks.
 * The gap shrinks for long lists so a full ULT never drags past ~1.2 s.
 */
async function crunchCells(cells: [number, number][], shard: string, perCellDmg: number, after?: (r: number, c: number, i: number) => void): Promise<void> {
  const live = cells.filter(([r, c]) => phys.grid[r]?.[c]);
  if (!live.length) return;
  const gap = Math.max(45, Math.min(90, Math.round(1100 / live.length)));
  const cs = phys.cellSize;
  for (let i = 0; i < live.length; i++) {
    const [r, c] = live[i];
    const cell = phys.grid[r][c];
    if (!cell) continue;
    await sleep(Math.round(gap * 0.45));
    if (phys.grid[r][c]?.id !== cell.id) continue;
    const { x, y } = cellXY(r, c);
    addFx(70, (ctx, k) => {
      ctx.fillStyle = `rgba(255,255,255,${0.95 * (1 - k)})`;
      ctx.fillRect(x, y, cs, cs);
    });
    spawnParticles(x + cs / 2, y + cs / 2, '#3a2a30', 3); // dark chunks read as weight
    shatterBoardCells([[r, c]], shard, perCellDmg);
    phys.hitStop = Math.max(phys.hitStop, 0.045);
    phys.canvasShake = Math.max(phys.canvasShake, Math.min(9, 3 + i * 0.4));
    SFX.crunch(i);
    after?.(r, c, i);
    await sleep(Math.round(gap * 0.55));
  }
}

function drawOverlay(ctx: CanvasRenderingContext2D): void {
  const now = performance.now();
  if (frozen.size) {
    for (const [id, t0] of frozen) {
      const p = posOf(id);
      if (!p) {
        frozen.delete(id);
        continue;
      }
      drawIce(ctx, p.r, p.c, (now - t0) / 220, now);
    }
  }
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i];
    const k = (now - f.t0) / f.dur;
    if (k >= 1) {
      fxs.splice(i, 1);
      continue;
    }
    if (k >= 0) f.draw(ctx, k, now);
  }
}
registerBoardOverlay(drawOverlay);

// ─────────────────────────── Ice Mage: Snowfall ───────────────────────────
export async function frostSnowfall(perCol: number, perCellDmg: number): Promise<void> {
  const cs = phys.cellSize;
  const u = unit();
  // Targets: the top `perCol` blocks of every column
  const targets: { id: number; col: number }[] = [];
  for (let c = 0; c < COLS; c++) {
    let got = 0;
    for (let r = 0; r < ROWS && got < perCol; r++) {
      const cell = phys.grid[r][c];
      if (cell) {
        targets.push({ id: cell.id, col: c });
        got++;
      }
    }
  }
  // Ambient flurry over the whole board for the effect's lifetime
  const flurry = Array.from({ length: 22 }, () => ({
    x: Math.random(), d: Math.random() * 0.5, sp: 0.7 + Math.random() * 0.6, ph: Math.random() * 6, big: Math.random() < 0.25
  }));
  addFx(1900, (ctx, k) => {
    const top = phys.gridY - cs;
    const bottom = phys.gridY + ROWS * cs;
    const fade = k < 0.12 ? k / 0.12 : k > 0.85 ? (1 - k) / 0.15 : 1;
    ctx.globalAlpha = fade;
    for (const f of flurry) {
      const t = ((k * f.sp + f.d) % 1);
      const y = top + (bottom - top) * t;
      const x = phys.gridX + f.x * COLS * cs + Math.sin(t * 9 + f.ph) * u * 3;
      drawFlake(ctx, Math.round(x / u) * u, Math.round(y / u) * u, u, false);
      if (f.big) {
        if (ready(flakeImg)) frame(ctx, flakeImg, 0, x + u * 5, y - u * 7, flakeK());
        else drawFlake(ctx, Math.round(x / u) * u + u * 5, Math.round(y / u) * u - u * 7, u, false);
      }
    }
    ctx.globalAlpha = 1;
  });
  if (!targets.length) return;

  // One big flake per target, columns staggered; it sways down (ease in-out) and lands on its block
  const FALL = 560;
  const order = [...new Set(targets.map(t => t.col))].sort(() => Math.random() - 0.5);
  let lastLand = 0;
  targets.forEach(t => {
    const delay = order.indexOf(t.col) * 70 + (targets.filter(o => o.col === t.col).indexOf(t)) * 120;
    lastLand = Math.max(lastLand, delay + FALL);
    const ph = Math.random() * 6;
    setTimeout(() => {
      addFx(FALL, (ctx, k) => {
        const p = posOf(t.id);
        if (!p) return;
        const { x, y } = cellXY(p.r, p.c);
        const e = easeInOut(k);
        const fx = x + cs / 2 + Math.sin(k * 7 + ph) * u * 3 * (1 - k);
        const fy = phys.gridY - cs * 0.8 + (y + u * 2 - (phys.gridY - cs * 0.8)) * e;
        if (ready(flakeImg)) frame(ctx, flakeImg, k > 0.85 ? 2 : 1, fx, fy, flakeK());
        else drawFlake(ctx, Math.round(fx / u) * u, Math.round(fy / u) * u, u, true);
      });
      setTimeout(() => {
        const p = posOf(t.id);
        if (!p) return;
        frozen.set(t.id, performance.now());
        const { x, y } = cellXY(p.r, p.c);
        if (ready(flakeImg)) addFx(260, (ctx, k) => frame(ctx, flakeImg, 3, x + cs / 2, y + u * 2, flakeK(), 1 - k * k));
        spawnParticles(x + cs / 2, y + u * 2, '#e6f6ff', 4);
      }, FALL);
    }, delay);
  });

  await sleep(lastLand + 380);
  // Shatter from the TOP row downwards
  const rows = new Map<number, [number, number][]>();
  for (const t of targets) {
    const p = posOf(t.id);
    if (!p) continue;
    if (!rows.has(p.r)) rows.set(p.r, []);
    rows.get(p.r)!.push([p.r, p.c]);
  }
  // Shatter from the TOP row downwards, one ice block at a time (hard, stuttering breaks)
  const breakOrder: [number, number][] = [];
  for (const r of [...rows.keys()].sort((a, b) => a - b)) breakOrder.push(...rows.get(r)!.sort((a, b) => a[1] - b[1]));
  await crunchCells(breakOrder, '#ffffff', perCellDmg, (r, c, i) => {
    const { x, y } = cellXY(r, c);
    if (ready(iceBlockImg)) addFx(300, (ctx, k) => frame(ctx, iceBlockImg, 3, x + cs / 2, y + cs / 2 + k * u * 3, iceK(), 1 - k * k));
    spawnParticles(x + cs / 2, y + cs / 2, '#d6eeff', 8);
    spawnParticles(x + cs / 2, y + cs / 2, '#4fa8e0', 5);
    if (i % 3 === 0) SFX.iceShatter(Math.floor(i / 3));
  });
  for (const t of targets) frozen.delete(t.id);
  applyGravity();
}

// ─────────────────────────── Striker: X-Slash ───────────────────────────
function diagCells(r0: number, c0: number, dr: number, dc: number): [number, number][] {
  const out: [number, number][] = [];
  let r = r0;
  let c = c0;
  while (r - dr >= 0 && r - dr < ROWS && c - dc >= 0 && c - dc < COLS) {
    r -= dr;
    c -= dc;
  }
  while (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
    out.push([r, c]);
    r += dr;
    c += dc;
  }
  return out;
}

export async function strikerXSlash(perCellDmg: number, rowSlash = false): Promise<void> {
  const cs = phys.cellSize;
  // Centre of the X = the cell whose two diagonals hold the most blocks (ties: lower on the board)
  let best = { r: ROWS - 1, c: Math.floor(COLS / 2), n: -1 };
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const set = new Set([...diagCells(r, c, 1, 1), ...diagCells(r, c, 1, -1)].map(([a, b]) => `${a},${b}`));
      let n = 0;
      for (const k of set) {
        const [a, b] = k.split(',').map(Number);
        if (phys.grid[a][b]) n++;
      }
      if (n > best.n || (n === best.n && r > best.r)) best = { r, c, n };
    }
  }
  const slashes: { cells: [number, number][]; delay: number }[] = [
    { cells: diagCells(best.r, best.c, 1, 1), delay: 0 },   // "\" top-left -> bottom-right
    { cells: diagCells(best.r, best.c, 1, -1), delay: 230 } // "/" top-right -> bottom-left
  ];
  // ULT LV.2: a third, horizontal slash through the crossing row
  if (rowSlash) slashes.push({ cells: Array.from({ length: COLS }, (_, c) => [best.r, c] as [number, number]), delay: 460 });
  const DUR = 340;
  const ctr = { x: phys.gridX + best.c * cs + cs / 2, y: phys.gridY + best.r * cs + cs / 2 };

  for (const sl of slashes) {
    const first = sl.cells[0];
    const last = sl.cells[sl.cells.length - 1];
    const dR = last[0] - first[0];
    const dC = last[1] - first[1];
    const single = !dR && !dC;
    const sgnR = single ? 1 : Math.sign(dR);
    const sgnC = single ? 1 : Math.sign(dC);
    // Extend 1 cell past the board on both ends so the blade enters/leaves off-board
    const ax = phys.gridX + first[1] * cs + cs / 2 - sgnC * cs;
    const ay = phys.gridY + first[0] * cs + cs / 2 - sgnR * cs;
    const bx = phys.gridX + last[1] * cs + cs / 2 + sgnC * cs;
    const by = phys.gridY + last[0] * cs + cs / 2 + sgnR * cs;
    const total = Math.hypot(bx - ax, by - ay);
    setTimeout(() => {
      SFX.classSkill('striker');
      // Head sweeps with ease-out, tail follows with ease-in and wipes it from the start end
      addFx(DUR, (ctx, k) => {
        const h = easeOut(Math.min(1, k * 1.25));
        const t = easeIn(k);
        const hx = ax + (bx - ax) * h;
        const hy = ay + (by - ay) * h;
        const tx = ax + (bx - ax) * t;
        const ty = ay + (by - ay) * t;
        taperBand(ctx, tx, ty, hx, hy, cs * 0.34 * (1 - k * 0.5), '#ffffff', '#ffe07a', '#d9822b');
      });
      // The blade sparks on each block as its head passes; they break one by one afterwards
      sl.cells.forEach(([r, c]) => {
        const cx = phys.gridX + c * cs + cs / 2;
        const cy = phys.gridY + r * cs + cs / 2;
        const s = Math.hypot(cx - ax, cy - ay) / total;
        const tk = (1 - Math.cbrt(1 - s)) / 1.25;
        setTimeout(() => {
          if (!phys.grid[r][c]) return;
          spawnParticles(cx, cy, '#ffe07a', 3);
        }, tk * DUR);
      });
    }, sl.delay);
  }
  await sleep(slashes[slashes.length - 1].delay + DUR + 60);
  // Blocks on the X give way one at a time, from the crossing outwards
  const seen = new Set<string>();
  const xCells: [number, number][] = [];
  for (const sl of slashes) for (const [r, c] of sl.cells) {
    const k = `${r},${c}`;
    if (!seen.has(k)) { seen.add(k); xCells.push([r, c]); }
  }
  xCells.sort((a, b) => Math.max(Math.abs(a[0] - best.r), Math.abs(a[1] - best.c)) - Math.max(Math.abs(b[0] - best.r), Math.abs(b[1] - best.c)));
  await crunchCells(xCells, '#ffe07a', perCellDmg, (r, c) => {
    spawnShockwave(phys.gridX + c * cs + cs / 2, phys.gridY + r * cs + cs / 2, cs * 0.8, '#ffe07a', 2);
  });
  // Finisher: impact star where the two slashes crossed
  phys.flash = 1;
  phys.flashRect = { x: ctr.x, y: ctr.y, r: cs * 2.2 };
  spawnShockwave(ctr.x, ctr.y, cs * 2.4, '#ffe07a', 5);
  spawnParticles(ctr.x, ctr.y, '#ffe07a', 16);
  phys.canvasShake = 10;
  triggerAppShake(true);
  SFX.boom();
  await sleep(120);
  applyGravity();
}

// ─────────────────────────── Vanguard: Ground Pound ───────────────────────────
export async function vanguardGroundPound(perCellDmg: number, rows = 2): Promise<void> {
  const cs = phys.cellSize;
  const u = unit();
  const floorY = phys.gridY + ROWS * cs;
  const left = phys.gridX;
  const width = COLS * cs;
  // Zigzag crack races along the floor (ease-out), with dust kicking up behind it
  const zig = Array.from({ length: Math.ceil(width / u) + 1 }, (_, i) => Math.round(Math.sin(i * 1.9) * 1.4 + Math.sin(i * 0.7)));
  addFx(520, (ctx, k) => {
    const reach = easeOut(Math.min(1, k * 1.8)) * width;
    const fade = k > 0.7 ? (1 - k) / 0.3 : 1;
    ctx.globalAlpha = fade;
    for (let i = 0; i * u < reach; i++) {
      const yy = floorY - cs * 1.5 + zig[i] * u;
      ctx.fillStyle = '#3b2a22';
      ctx.fillRect(left + i * u, yy, u, u);
      if (i % 5 === 2) ctx.fillRect(left + i * u, yy - u, u, u);
    }
    // dust puffs rising off the floor
    ctx.fillStyle = 'rgba(184, 160, 136, 0.85)';
    for (let i = 0; i < 10; i++) {
      const px = left + ((i + 0.5) / 10) * width;
      if (px - left > reach) continue;
      const rise = easeOut(Math.min(1, k * 1.4)) * cs * 0.9;
      const s = Math.max(1, Math.round((1 - k) * 3)) * u;
      ctx.fillRect(Math.round((px + Math.sin(i * 3) * u * 2) / u) * u, Math.round((floorY - rise - (i % 3) * u * 2) / u) * u, s, s);
    }
    ctx.globalAlpha = 1;
  });
  SFX.iceShatter(1);
  await sleep(240);
  const cells: [number, number][] = [];
  for (let row = ROWS - 1; row >= ROWS - rows; row--) for (let c = 0; c < COLS; c++) if (phys.grid[row][c]) cells.push([row, c]);
  phys.canvasShake = 12;
  triggerAppShake(true);
  SFX.boom();
  await crunchCells(cells, '#cf7278', perCellDmg, (r, c) => {
    spawnParticles(phys.gridX + c * cs + cs / 2, phys.gridY + r * cs + cs / 2, '#b8a088', 6);
  });
  applyGravity();
}

// ─────────────────────────── Cleric: Sanctify ───────────────────────────
/** Warm Milk: a pixel heart flies (eased arc) from the milk splash on the stage to the top of a board column. */
function flyHeart(from: { x: number; y: number }, col: number, ms: number): void {
  const cv = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  if (!cv) return;
  const r = cv.getBoundingClientRect();
  const tx = r.left + ((phys.gridX + col * phys.cellSize + phys.cellSize / 2) / phys.cw) * r.width;
  const ty = r.top + (phys.gridY / phys.ch) * r.height;
  const px = 4;
  const el = document.createElement('canvas');
  el.width = 7; el.height = 6;
  const g = el.getContext('2d')!;
  const rows = ['.HH.HH.', 'HWPPPPH', 'HPPPPPH', '.HPPPH.', '..HPH..', '...H...'];
  const col2: Record<string, string> = { H: '#d9537f', P: '#ff9ec4', W: '#ffffff' };
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (col2[ch]) { g.fillStyle = col2[ch]; g.fillRect(x, y, 1, 1); } }));
  el.style.cssText = `position:fixed;left:0;top:0;width:${7 * px}px;height:${6 * px}px;image-rendering:pixelated;pointer-events:none;z-index:60;`;
  document.body.appendChild(el);
  const t0 = performance.now();
  const step = (now: number): void => {
    const k = Math.min(1, (now - t0) / ms);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // ease-in-out
    const x = from.x + (tx - from.x) * e;
    const y = from.y + (ty - from.y) * e - Math.sin(Math.PI * k) * 70;  // arcs up over the stage
    el.style.transform = `translate(${Math.round(x / px) * px - 14}px, ${Math.round(y / px) * px - 12}px)`;
    if (k < 1) requestAnimationFrame(step); else el.remove();
  };
  requestAnimationFrame(step);
}

/** Warm Milk on the board: a cream stream (white core, caramel edge) falls with ease-in onto the column's top
 *  block, then a crown splash + droplets that arc out under gravity and land on neighbouring blocks, and the milk
 *  runs down the column (the recolour). Whole pixels (unit()) only, no outlines on the effect pixels. */
function milkPour(col: number, dur: number, land: number): void {
  const cs = phys.cellSize, u = unit();
  let topR = ROWS;
  for (let r = 0; r < ROWS; r++) if (phys.grid[r][col]) { topR = r; break; }
  const x0 = phys.gridX + col * cs, cx = Math.round((x0 + cs / 2) / u) * u;
  const top = phys.gridY - cs, hitY = phys.gridY + topR * cs, boardBot = phys.gridY + ROWS * cs;
  // droplets: fixed per pour (seeded by column) so every frame draws the same arcs
  let seed = col * 977 + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const drops = Array.from({ length: 14 }, (_, i) => ({
    vx: (i % 2 ? 1 : -1) * (0.6 + rnd() * 2.2) * cs, vy: -(1.2 + rnd() * 2.0) * cs,
    sz: rnd() < 0.35 ? 2 : 1, col: i % 4 === 0 ? '#ffffff' : i % 4 === 1 ? '#d9a66a' : '#fff0d6'
  }));
  const G = 9 * cs;   // gravity, board px / s^2
  addFx(dur * 1.6, (ctx, kk) => {
    const k = kk * 1.6;   // 0..1.6 : 0..land falls, land..1 pours, after 1 only droplets / drips finish
    const w = Math.max(u, Math.round(cs * 0.34 / u) * u);
    if (k < 1) {
      const fall = Math.min(1, k / land);
      const bottom = top + (hitY - top) * (fall * fall);       // ease-in
      const thin = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      const ww = Math.max(u, Math.round((w * thin) / u) * u);
      ctx.fillStyle = '#d9a66a';
      ctx.fillRect(cx - ww / 2 - u, top, ww + 2 * u, bottom - top);
      ctx.fillStyle = '#fff0d6';
      ctx.fillRect(cx - ww / 2, top, ww, bottom - top);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - u, top, u, bottom - top);
    }
    if (k < land) return;
    const t = (k - land) * dur / 1000;                        // seconds since the milk hit the block
    // crown splash on the top block: pixel columns pop up and fall back
    const crown = Math.max(0, 1 - t / 0.35);
    if (crown > 0) {
      for (let j = -3; j <= 3; j++) {
        const hgt = Math.round(((4 - Math.abs(j)) * 1.3 * Math.sin(Math.PI * (1 - crown)) * (j % 2 ? 0.7 : 1))) * u;
        if (hgt <= 0) continue;
        ctx.fillStyle = Math.abs(j) === 3 ? '#d9a66a' : '#fff0d6';
        ctx.fillRect(cx + j * u * 2 - u, hitY - hgt, u * 2, hgt);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - cs * 0.45, hitY - u, cs * 0.9, u);
    }
    // droplets fly out under gravity and vanish where they meet a block top or the board floor
    for (const d of drops) {
      const x = cx + d.vx * t, y = hitY - u + d.vy * t + 0.5 * G * t * t;
      if (t > 0.1 && d.vy + G * t > 0) {
        const c2 = Math.floor((x - phys.gridX) / cs), r2 = Math.floor((y - phys.gridY) / cs);
        if (y >= boardBot || (c2 >= 0 && c2 < COLS && r2 >= 0 && r2 < ROWS && phys.grid[r2][c2])) continue;
      }
      if (t > 0.9) continue;
      ctx.fillStyle = d.col;
      const sz = d.sz * u;
      ctx.fillRect(Math.round(x / u) * u, Math.round(y / u) * u, sz, sz);
    }
    // milk runs down both sides of the column
    const run = Math.min(1, t / 0.45), fade = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.3) : 1;
    if (fade > 0) {
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillStyle = '#fff0d6';
      const yEnd = hitY + (boardBot - hitY) * run;
      ctx.fillRect(x0 + u, hitY, u * 2, yEnd - hitY);
      ctx.fillRect(x0 + cs - 3 * u, hitY, u * 2, (yEnd - hitY) * 0.8);
      ctx.fillRect(x0 + u, hitY, cs - 2 * u, u * 2);
      ctx.globalAlpha = 1;
    }
  });
}

export async function clericSanctify(nCols = 3, from?: { x: number; y: number }): Promise<number | null> {
  const cs = phys.cellSize;
  const u = unit();
  // Most common colour on the board -> the deck slot that carries it most
  const groupCount = new Map<string, number>();
  const slotCount = new Map<number, number>();
  const colCount = Array(COLS).fill(0);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (!cell) continue;
      colCount[c]++;
      if (cell.kind === 'unit' && cell.slotIdx !== undefined) {
        const g = getUnitColorGroup(getUnitById(getDeckUnitId(cell.slotIdx)));
        groupCount.set(g, (groupCount.get(g) || 0) + 1);
        slotCount.set(cell.slotIdx, (slotCount.get(cell.slotIdx) || 0) + 1);
      }
    }
  }
  if (!slotCount.size) return null;
  const topGroup = [...groupCount.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const slot = [...slotCount.entries()]
    .filter(([s]) => getUnitColorGroup(getUnitById(getDeckUnitId(s))) === topGroup)
    .sort((a, b) => b[1] - a[1])[0][0];
  const cols = colCount.map((n, c) => ({ n, c })).filter(o => o.n > 0).sort((a, b) => b.n - a.n).slice(0, nCols).map(o => o.c);

  const LAND = 0.42;
  const FLY = from ? 480 : 0;
  if (from) cols.forEach((col, i) => setTimeout(() => flyHeart(from, col, FLY), i * 140));
  cols.forEach((col, i) => {
    setTimeout(() => {
      // Warm Milk: a stream of milk pours into the column and SPLASHES on its top block (user request)
      if (from) { milkPour(col, 900, LAND); } else
      // Pillar: needle-thin from the sky, swells to full column width as it lands, then thins out
      addFx(900, (ctx, k) => {
        const x0 = phys.gridX + col * cs;
        const top = phys.gridY - cs;
        const fall = easeIn(Math.min(1, k / LAND));
        const bottom = top + (ROWS * cs + cs) * fall;
        const swell = k < LAND ? 0.15 + 0.35 * (k / LAND) : 1 - (k - LAND) / (1 - LAND) * 0.85;
        const w = Math.max(u, Math.round((cs * swell) / u) * u);
        const cx = x0 + cs / 2;
        ctx.globalAlpha = k < LAND ? 0.9 : 0.9 * (1 - (k - LAND) / (1 - LAND));
        ctx.fillStyle = '#ffe6c2';
        ctx.fillRect(Math.round((cx - w / 2) / u) * u, top, w, bottom - top);
        ctx.fillStyle = '#ffffff';
        const cw = Math.max(u, Math.round(w / 3 / u) * u);
        ctx.fillRect(Math.round((cx - cw / 2) / u) * u, top, cw, bottom - top);
        // rising + crosses after landing
        if (k > LAND) {
          ctx.fillStyle = '#ff7fae';
          for (let j = 0; j < 3; j++) {
            const yy = Math.round((phys.gridY + ROWS * cs - ((k - LAND) / (1 - LAND)) * cs * (3 + j * 2) - j * cs) / u) * u;
            const xx = Math.round((cx + (j - 1) * u * 4) / u) * u;
            // rising pixel heart (5 x 4)
            ctx.fillRect(xx - 2 * u, yy - u, u * 2, u); ctx.fillRect(xx + u, yy - u, u * 2, u);
            ctx.fillRect(xx - 2 * u, yy, u * 5, u);
            ctx.fillRect(xx - u, yy + u, u * 3, u);
            ctx.fillRect(xx, yy + 2 * u, u, u);
          }
        }
        ctx.globalAlpha = 1;
      });
      setTimeout(() => {
        for (let r = 0; r < ROWS; r++) {
          const cell = phys.grid[r][col];
          if (!cell) continue;
          const px = phys.gridX + col * cs + cs / 2;
          const py = phys.gridY + r * cs + cs / 2;
          if (cell.kind === 'unit') {
            cell.slotIdx = slot;
            cell.cursed = false;
            cell.impactT = 0.8;
            spawnParticles(px, py, '#ffd0e2', 5);
          }
        }
        SFX.iceShatter(i);
        phys.canvasShake = 5;
      }, 900 * LAND);
    }, FLY + i * 140);
  });
  await sleep(FLY + cols.length * 140 + 900);
  void battle;
  return slot;
}

// ─────────────────────────── Archer: Arrow Rain (PATCH 74) ───────────────────────────
/** Arrows fall into the tallest columns (ease-in, staggered) and break their top blocks one by one. */
export async function archerArrowRain(perCellDmg: number, nCols = 2, perCol = 2): Promise<void> {
  const cs = phys.cellSize;
  const u = unit();
  const tops: { c: number; r: number }[] = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) if (phys.grid[r][c]) { tops.push({ c, r }); break; }
  }
  const cols = tops.sort((a, b) => a.r - b.r).slice(0, nCols);
  if (!cols.length) return;
  const FALL = 300;
  cols.forEach(({ c, r }, i) => {
    const x = Math.round((phys.gridX + c * cs + cs / 2) / u) * u;
    const yEnd = phys.gridY + r * cs + cs * 0.3;
    const yStart = phys.gridY - cs * 2;
    setTimeout(() => {
      SFX.classAttack('archer', (i % 3) + 1);
      addFx(FALL + 160, (ctx, k) => {
        const f = Math.min(1, (k * (FALL + 160)) / FALL);
        const y = yStart + (yEnd - yStart) * easeIn(f);
        const fade = f >= 1 ? 1 - (k * (FALL + 160) - FALL) / 160 : 1;
        ctx.globalAlpha = Math.max(0, fade);
        // shaft (thin, tapers into a light trail), steel head, green fletching
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x, y - cs * 1.6, u, cs * 0.6);
        ctx.fillStyle = '#c08a4a';
        ctx.fillRect(x, y - cs, u, cs);
        ctx.fillStyle = '#e8eef4';
        ctx.fillRect(x - u, y - u, u * 3, u);
        ctx.fillRect(x, y, u, u);
        ctx.fillStyle = '#4fb86a';
        ctx.fillRect(x - u, y - cs, u, u * 2);
        ctx.fillRect(x + u, y - cs, u, u * 2);
        ctx.globalAlpha = 1;
      });
      setTimeout(() => {
        spawnShockwave(x, yEnd, cs * 0.7, '#e8eef4', 2);
        spawnParticles(x, yEnd, '#c08a4a', 4);
      }, FALL);
    }, i * 140);
  });
  await sleep((cols.length - 1) * 140 + FALL + 40);
  const cells: [number, number][] = [];
  for (let k = 0; k < perCol; k++) for (const { c, r } of cols) if (r + k < ROWS) cells.push([r + k, c]);
  await crunchCells(cells, '#4fb86a', perCellDmg);
  applyGravity();
}

// ─────────────────────────── Scythe: Reap (PATCH 74) ───────────────────────────
/** A frost crescent sweeps across the fullest row(s); their blocks break left to right. */
export async function scytheReap(perCellDmg: number, rows = 1): Promise<void> {
  const cs = phys.cellSize;
  const counts = Array.from({ length: ROWS }, (_, r) => ({ r, n: phys.grid[r].filter(Boolean).length }));
  const picked = counts.filter(o => o.n > 0).sort((a, b) => b.n - a.n || b.r - a.r).slice(0, rows).map(o => o.r);
  if (!picked.length) return;
  const DUR = 360;
  picked.forEach((r, i) => {
    const y = phys.gridY + r * cs + cs / 2;
    const ax = phys.gridX - cs;
    const bx = phys.gridX + COLS * cs + cs;
    setTimeout(() => {
      SFX.classSkill('scythe');
      addFx(DUR, (ctx, k) => {
        const h = easeOut(Math.min(1, k * 1.25));
        const t = easeIn(k);
        // slight downward arc like a scythe swing
        const sag = Math.sin(h * Math.PI) * cs * 0.25;
        taperBand(ctx, ax + (bx - ax) * t, y - sag * 0.5, ax + (bx - ax) * h, y + sag, cs * 0.32 * (1 - k * 0.5), '#ffffff', '#a8dcf0', '#4a80c8');
      });
    }, i * 220);
  });
  await sleep((picked.length - 1) * 220 + DUR + 40);
  const cells: [number, number][] = [];
  for (const r of picked) for (let c = 0; c < COLS; c++) cells.push([r, c]);
  await crunchCells(cells, '#a8dcf0', perCellDmg, (r, c) => {
    spawnParticles(phys.gridX + c * cs + cs / 2, phys.gridY + r * cs + cs / 2, '#e8f6ff', 3);
  });
  applyGravity();
}
