/**
 * Stone and Ice Blocks on the board (PATCH 245; rules and numbers in data/classBlocks.ts).
 * `imbue` turns blocks, `paintRim` draws the shell on a tile (stone = the ULT's own stone_coat.png; ice = the thin ice_rim.png,
 * because the ULT's ice frame hides the colour of a block that stands for many turns). Between the two frames the whole block is stone or ice for a moment. When one breaks, physics.ts hands it to
 * `broken`: ice pays at once, the rock of a Stone Block falls down its column and crushes what it lands on.
 * Merged blocks (PATCH 247): `paintShell` closes ONE shell round the whole merged block (graphics/shellArt.ts) and sets a gem in it
 * for every Stone or Ice Block inside. Only cells with `rim` count; `shell` marks the rest of the block for looks and for `besideIce`.
 */
import { SFX } from '../audio/sfx';
import { besideIce, CLASS_BLOCK_MAX, rockLandings, type ClassBlock } from '../data/classBlocks';
import { getUnitById, getUnitColorGroup } from '../data/units';
import { sharedImage } from '../graphics/assetLoader';
import { earthImage, earthReady, spr } from '../graphics/goldEarth';
import { drawGem, shellFrame } from '../graphics/shellArt';
import { bumpQuest } from '../state/questState';
import { battle, cellCenter, COLS, dealt, emitTutorialEvent, findPowerBlocks, getDeckUnitId, type BrokenRim, type GridCell, hitObstacle, type Inlay, phys, registerBoardOverlay, registerClassBlocks, releaseGears, ROWS, shatterBoardCells, spawnFlyOrb } from './physics';

type C = CanvasRenderingContext2D;
const V = `${import.meta.env.BASE_URL}assets/vfx/`;
const iceRim = sharedImage(V + 'ice_rim.png'), stoneCoat = sharedImage(V + 'stone_coat.png'), iceImg = sharedImage(V + 'ice_block.png');
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const hash = (n: number): number => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
/** Whole screen pixels per art pixel, so the 22 px tile of a 32 px frame covers one cell. */
const K = (cs = phys.cellSize): number => Math.max(1, Math.round(cs / 22));

// ───────────────────────── the shell on a tile ─────────────────────────
const GROW = [110, 330]; // the rim closes in, the whole block turns to stone or ice; then it opens and the unit looks out
function cel(c: C, im: HTMLImageElement, f: number, x: number, y: number, k: number, a = 1): void {
  if (!im.naturalWidth) return;
  const al = c.globalAlpha, s = 32 * k;
  c.imageSmoothingEnabled = false;
  c.globalAlpha = al * a;
  c.drawImage(im, f * 32, 0, 32, 32, Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  c.globalAlpha = al;
}
const GLINT: [number, number][] = [[-9, -9], [9, -9], [9, 8], [-9, 8]];
export function paintRim(c: C, x: number, y: number, cs: number, cell: GridCell): void {
  const now = performance.now(), t = now - (cell.rimT0 ?? 0), k = K(cs), X = x + cs / 2, Y = y + cs / 2;
  if (grows.size) grows.delete(cell.id);
  if (t < 0) return;
  const stone = cell.rim === 'stone';
  if (t >= GROW[0] && t < GROW[1]) { cel(c, stone ? stoneCoat : iceImg, 2, X, Y, k); return; }
  cel(c, stone ? stoneCoat : iceRim, t < GROW[0] ? 0 : 1, X, Y, k);
  // now and then one gem or edge catches the light: a tiny four-point star that opens and closes
  if (t >= GROW[1]) glint(c, X, Y, k, cell.id, 0, 0);
}
/** `ex`, `ey`: how far the corners lie further out (art px) on a merged block. */
function glint(c: C, X: number, Y: number, k: number, id: number, ex: number, ey: number): void {
  const now = performance.now(), g = (now + id * 737) % 2900;
  if (g > 240) return;
  const [ax, ay] = GLINT[(id + Math.floor((now + id * 737) / 2900)) % 4], big = g > 70 && g < 170;
  const gx = ax + Math.sign(ax) * ex, gy = ay + Math.sign(ay) * ey;
  const p = (dx: number, dy: number): void => c.fillRect(Math.round(X) + (gx + dx) * k, Math.round(Y) + (gy + dy) * k, k, k);
  c.fillStyle = '#ffffff';
  p(0, 0);
  if (big) { p(1, 0); p(-1, 0); p(0, 1); p(0, -1); }
}

// ───────────────────────── one shell round a merged block ─────────────────────────
/** The shell creeps from the Stone or Ice Block over the whole merged block. All in cells, seen from that block. */
interface Grow { x: number; y: number; w: number; h: number; from: [number, number, number, number]; t0: number }
const CREEP = 230, grows = new Map<number, Grow>();
function spread(g: Grow, now: number): [number, number, number, number] {
  const t = Math.min(1, Math.max(0, (now - g.t0) / CREEP)), e = 1 - (1 - t) ** 2;
  return [g.x, g.y, g.w, g.h].map((to, i) => g.from[i] + (to - g.from[i]) * e) as [number, number, number, number];
}
function paintShell(c: C, bx: number, by: number, cs: number, w: number, h: number, inlays: Inlay[]): void {
  const now = performance.now(), set = inlays.filter(s => (s.k.rimT0 ?? 0) <= now), lead = set[0];
  if (!lead) return;
  const kind = lead.k.rim!, k = K(cs), x = -lead.j, y = -lead.i;
  let g = grows.get(lead.k.id);
  if (!g || g.x !== x || g.y !== y || g.w !== w || g.h !== h) grows.set(lead.k.id, g = { x, y, w, h, from: g ? spread(g, now) : [0, 0, 1, 1], t0: now });
  const [sx, sy, sw, sh] = spread(g, now), rest = now - g.t0 >= CREEP, step = (cells: number): number => { const n = Math.round(((cells - 1) * cs) / k); return rest ? n : n - (n % 2); };
  const nx = step(sw), ny = step(sh), im = shellFrame(kind, nx, ny);
  if (!im) return;
  const X = bx + (lead.j + sx + sw / 2) * cs, Y = by + (lead.i + sy + sh / 2) * cs, x0 = Math.round(X - (im.width * k) / 2), y0 = Math.round(Y - (im.height * k) / 2);
  c.imageSmoothingEnabled = false;
  c.drawImage(im, x0, y0, im.width * k, im.height * k);
  if (!rest) return;
  const along = w >= h;
  set.forEach((_, i) => drawGem(c, kind, x0 + (along ? 11 + i * 6 : 5) * k, y0 + (along ? 5 : 11 + i * 6) * k, k));
  glint(c, X, Y, k, lead.k.id, nx / 2, ny / 2);
}
/** Cells of the merged block at (r, c); just that cell when it stands alone. */
function blockAt(r: number, c: number): [number, number][] {
  const b = findPowerBlocks().blocks.find(p => r >= p.r && r < p.r + p.h && c >= p.c && c < p.c + p.w);
  return b ? Array.from({ length: b.w * b.h }, (_, i): [number, number] => [b.r + Math.floor(i / b.w), b.c + (i % b.w)]) : [[r, c]];
}
/** Takes the stone or ice off a block; the block itself stays (ULT: merged blocks lose only their shell). */
export function crackShell(r: number, c: number): void {
  const k = phys.grid[r][c], kind = k?.rim;
  if (!k || !kind) return;
  const cells = blockAt(r, c);
  k.rim = undefined;
  if (cells.some(([a, b]) => phys.grid[a][b]?.rim)) return; // another one still holds the shell
  for (const [a, b] of cells) { const q = phys.grid[a][b]; if (q) q.shell = undefined; burst(a, b, kind, a === r && b === c ? undefined : 1); }
}
/** Every Ice Block still standing in a merged block shatters its shell and pays; the blocks stay (Ice Mage's ULT). */
export function shatterShells(kind: ClassBlock): void {
  const cells: BrokenRim[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (phys.grid[r][c]?.rim === kind) { cells.push({ r, c, kind }); crackShell(r, c); }
  if (cells.length) void broken(cells);
}
/** The rock that flies out of a merged block in the Vanguard's ULT. */
export function paintRock(c: C, size: number): void { cel(c, stoneCoat, 2, size / 2, size / 2, K(size)); }

// ───────────────────────── what flies ─────────────────────────
interface Burst { x: number; y: number; t0: number; kind: ClassBlock }
interface Chip { x: number; y: number; vx: number; vy: number; t0: number; i: number; kind: ClassBlock }
interface Fall { x: number; y0: number; y1: number; t0: number; ms: number; i: number }
let bursts: Burst[] = [], chips: Chip[] = [], falls: Fall[] = [];
export function resetClassBlocks(): void { grows.clear(); bursts = []; chips = []; falls = []; ice = { n: 0, timer: 0 }; }
function chip(x: number, y: number, kind: ClassBlock, n: number, up = 150): void {
  for (let i = 0; i < n; i++) {
    const s = chips.length * 3 + i + x;
    chips.push({ x: x + (hash(s) - 0.5) * 18, y: y + (hash(s + 1) - 0.5) * 14, vx: (hash(s + 2) - 0.5) * 210, vy: -up * (0.35 + hash(s + 3) * 0.8), t0: performance.now(), i: Math.floor(s) + i, kind });
  }
}
function burst(r: number, c: number, kind: ClassBlock, bits = kind === 'ice' ? 6 : 4): void {
  const p = cellCenter(r, c);
  bursts.push({ ...p, t0: performance.now(), kind });
  chip(p.x, p.y, kind, bits);
}
/** A splinter of ice: three slanted pixels, light at the tip. */
function sliver(c: C, x: number, y: number, i: number, turn: number, u: number): void {
  const d = (i + turn) % 4, sx = [0, 1, 1, -1][d], sy = [1, 1, 0, 1][d];
  ['#ffffff', '#8fe0ff', '#2f9be0'].forEach((col, n) => { c.fillStyle = col; c.fillRect(Math.round(x + sx * n * u), Math.round(y + sy * n * u), u, u); });
}
const U = 3; // the hero's own pixel
registerBoardOverlay(c => {
  const now = performance.now(), cs = phys.cellSize, k = K();
  c.save();
  c.imageSmoothingEnabled = false;
  // junk beside an Ice Block is caught in frost
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    const e = phys.grid[r][q];
    if (e?.kind !== 'enemy' || !besideIce(phys.grid, r, q)) continue;
    const p = cellCenter(r, q), y = p.y + (e.animY || 0);
    c.fillStyle = 'rgba(120,200,255,.26)';
    c.fillRect(Math.round(p.x - cs / 2) + k, Math.round(y - cs / 2) + k, Math.round(cs) - 2 * k, Math.round(cs) - 2 * k);
    cel(c, iceImg, 0, p.x, y, k);
  }
  bursts = bursts.filter(b => now - b.t0 < 280);
  for (const b of bursts) {
    const t = (now - b.t0) / 280;
    if (b.kind === 'stone') cel(c, stoneCoat, 10 + Math.min(2, Math.floor(t * 3)), b.x, b.y + t * t * cs * 0.2, k);
    else cel(c, iceImg, 3, b.x, b.y + t * 6, k, 1 - t * t);
  }
  falls = falls.filter(f => now - f.t0 < f.ms);
  if (earthReady()) for (const f of falls) {
    const t = Math.max(0, (now - f.t0) / f.ms), [sx, sy, w, h] = spr('boulder', f.i + Math.floor(t * 5)), y = f.y0 + (f.y1 - f.y0) * t * t;
    c.drawImage(earthImage, sx, sy, w, h, Math.round(f.x - (w * U) / 2), Math.round(y - (h * U) / 2), w * U, h * U);
  }
  chips = chips.filter(p => now - p.t0 < 620);
  for (const p of chips) {
    const t = (now - p.t0) / 1000, x = p.x + p.vx * t * (1 - t * 0.5), y = p.y + p.vy * t + 460 * t * t;
    if (t > 0.45 && Math.floor(now / 40) % 2) continue;
    if (p.kind === 'ice') sliver(c, x, y, p.i, Math.floor(t * 9), k);
    else if (earthReady()) { const [sx, sy, w, h] = p.i % 3 ? spr('pebble', p.i) : spr('shard', p.i); c.drawImage(earthImage, sx, sy, w, h, Math.round(x), Math.round(y), w * k, h * k); }
  }
  c.restore();
});

// ───────────────────────── turning blocks ─────────────────────────
export const countRims = (kind: ClassBlock): number => phys.grid.reduce((n, row) => n + row.filter(k => k?.rim === kind).length, 0);
/** A skill turns `n` blocks where they help most: rock above junk or above another colour, ice beside junk or on top. */
export function imbue(kind: ClassBlock, n: number): number {
  n = Math.min(n, CLASS_BLOCK_MAX - countRims(kind));
  if (n <= 0 || !battle.active) return 0;
  const group = (k: GridCell | null): string => (k?.kind === 'unit' && k.slotIdx !== undefined ? getUnitColorGroup(getUnitById(getDeckUnitId(k.slotIdx))) : '');
  const list: { k: GridCell; r: number; c: number; w: number; b: number }[] = [];
  // a merged block is ONE block: it gets one, and none if it already holds one
  const merged = findPowerBlocks().blocks, inside = (r: number, c: number): number => merged.findIndex(p => r >= p.r && r < p.r + p.h && c >= p.c && c < p.c + p.w);
  const taken = new Set<number>();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (phys.grid[r][c]?.rim) taken.add(inside(r, c));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = phys.grid[r][c];
    if (k?.kind !== 'unit' || k.cursed || k.rim || k.thrownT) continue;
    const b = inside(r, c), under = phys.grid[r + 1]?.[c] ?? null;
    if (b >= 0 && taken.has(b)) continue;
    let w = Math.random();
    if (kind === 'stone') w += under?.kind === 'enemy' ? 3 : under && group(under) !== group(k) ? 1.5 : 0;
    else w += [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => phys.grid[r + a]?.[c + b]?.kind === 'enemy') ? 3 : phys.grid[r - 1]?.[c] ? 0 : 1;
    list.push({ k, r, c, w, b });
  }
  list.sort((a, b) => b.w - a.w);
  const picked: typeof list = [];
  for (const p of list) if (picked.length < n && (p.b < 0 || !picked.some(q => q.b === p.b))) picked.push(p);
  picked.forEach(({ k, r, c }, i) => {
    k.rim = kind;
    k.rimT0 = performance.now() + i * 110;
    window.setTimeout(() => {
      if (!battle.active || k.rim !== kind) return;
      if (kind === 'stone') SFX.crunch(i); else SFX.iceShatter(i % 3);
      k.impactT = 0.6;
      const p = cellCenter(r, c);
      chip(p.x, p.y, kind, 3, 110);
    }, i * 110 + GROW[0]);
  });
  if (picked.length) window.setTimeout(() => { if (battle.active) emitTutorialEvent(kind === 'stone' ? 'class_stone' : 'class_ice'); }, 1500);
  return picked.length;
}

// ───────────────────────── when they break ─────────────────────────
export interface RimPay {
  /** Shield for `n` Stone Blocks. */
  stone(n: number): void;
  /** Shards of `n` Ice Blocks hit the enemy. */
  ice(n: number): void;
  /** Raw damage of one block crushed by a rock. */
  crush(): number;
}
let pay: RimPay | null = null;
export function registerRimPay(p: RimPay): void { pay = p; }
let ice = { n: 0, timer: 0 };

async function rocks(from: { r: number; c: number }[]): Promise<void> {
  let list = from;
  for (let wave = 0; list.length && wave < ROWS && battle.active; wave++) {
    bumpQuest('class_block', list.length);
    pay?.stone(list.length);
    SFX.crunch(wave);
    for (const { r, c } of list) burst(r, c, 'stone');
    const land = rockLandings(list, ROWS, (r, c) => !!phys.grid[r][c]), now = performance.now() + 40;
    let last = 0;
    land.forEach((l, i) => {
      const a = cellCenter(l.r, l.c), ms = 110 + 75 * Math.sqrt(l.to - l.r);
      falls.push({ x: a.x, y0: a.y, y1: a.y + (l.to - l.r - 0.55) * phys.cellSize, t0: now, ms, i: i + l.c });
      last = Math.max(last, ms);
    });
    await sleep(last + 40);
    if (!battle.active) return;
    const next: { r: number; c: number }[] = [], gone: [number, number][] = [];
    for (const { to, c } of land) {
      const k = phys.grid[to]?.[c], p = cellCenter(Math.min(ROWS - 1, to), c);
      chip(p.x, p.y - phys.cellSize * 0.3, 'stone', 4, 190);
      if (!k) continue;
      if (k.kind === 'enemy' || k.cursed) hitObstacle(to, c, true);
      else if (k.kind === 'unit') {
        if (k.rim === 'stone') { k.rim = undefined; next.push({ r: to, c }); }
        gone.push([to, c]);
      }
    }
    releaseGears();
    phys.hitStop = Math.max(phys.hitStop, 0.05);
    phys.canvasShake = Math.max(phys.canvasShake, 6);
    SFX.crunch(wave + 2);
    if (gone.length) {
      const raw = pay?.crush() ?? 0, p = cellCenter(gone[0][0], gone[0][1]);
      shatterBoardCells(gone, '#8a7aa0', raw, true);
      spawnFlyOrb(p.x, p.y, 'bTurnDmgWrap', '#c8a86a', '#6d5a86', `⚔ +${dealt(Math.round(raw * gone.length))}`, 700, 0);
    }
    list = next;
  }
  await sleep(110);
}
async function broken(cells: BrokenRim[]): Promise<void> {
  if (!battle.active) return;
  for (const k of cells) if (k.plain) burst(k.r, k.c, k.kind, 2);
  const cold = cells.filter(k => k.kind === 'ice' && !k.plain), stone = cells.filter(k => k.kind === 'stone' && !k.plain);
  if (cold.length) {
    for (const { r, c } of cold) burst(r, c, 'ice');
    SFX.iceShatter(3);
    bumpQuest('class_block', cold.length);
    // everything that breaks within one beat is one hit with one number
    ice.n += cold.length;
    window.clearTimeout(ice.timer);
    ice.timer = window.setTimeout(() => { const n = ice.n; ice.n = 0; if (battle.active && n) pay?.ice(n); }, 170);
  }
  if (stone.length) await rocks(stone);
}
registerClassBlocks(broken, paintRim, paintShell);
