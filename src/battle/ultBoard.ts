/**
 * ULT effects on the puzzle board (PATCH 42). Each class ultimate also reshapes the blocks:
 *  - Ice Mage  snow crystals drift down, settle on every column and freeze it, then the ice shatters from the top row down.
 *  - Striker   two strokes too fast to see split every block on the X; a beat later the halves fly apart, faster and faster.
 *  - Vanguard  the shock throws every piece of junk into the enemy, stone creeps over the bottom rows, cracks, and bursts on a wave of rock spikes and his shield is struck anew.
 *  - Cleric    warm milk turns the fullest columns into the board's top colour + the next piece is its Crash Orb.
 *  - Archer    arrows stick in the tallest columns, vines bloom, the blocks burst into leaves; a star falls into the hand = Star Bomb.
 *  - Reaper    a violet tide rolls over the fullest rows; the souls of the blocks swim home.
 * The flowing pictures live in boardFlow.ts; this file owns which blocks are hit and when.
 * Pixel squares only, no outlines, eased motion (see .claude/skills/pixel-game-juice).
 */
import { SFX } from '../audio/sfx';
import { sharedImage } from '../graphics/assetLoader';
import { bladeCuts, boardJolt, CUT_MS, freeSoul, curseBreak, flingJunk, hasteLines, leafBurst, leafWind, resetFlow, snowDrift, soulTide, strikeShield, thudDust } from './boardFlow';
import { setTileScale } from '../graphics/blockArt';
import { drawGridUnitTile } from '../graphics/gridTileRenderer';
import { drawEnemyObstacleTile } from '../graphics/gridTileRenderer';
import { crumbleSpikes, raiseSpike, resetSpikes } from './rockWave';
import { crackShell, paintRim, paintRock, resetClassBlocks, shatterShells } from './classBlocks';
import { burstCoat, coat, crackCoat, resetCoats, STONE_MS } from './stoneCoat';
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
  draw: (ctx: CanvasRenderingContext2D, k: number, now: number, t0: number) => void;
}
const fxs: Fx[] = [];
/** cell id -> time (ms) the ice started forming on it */
const frozen = new Map<number, number>();

/** ms for one block to ice over */
const FROST_MS = 420;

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
export function addFx(dur: number, draw: Fx['draw']): void {
  fxs.push({ t0: performance.now(), dur, draw });
}

export function resetUltBoard(): void {
  resetFlow();
  resetSpikes();
  resetCoats();
  resetClassBlocks();
  phys.ultHold = 0;
  fxs.length = 0;
  frozen.clear();
}

// ─────────────────────────── drawing ───────────────────────────
// User art, 4 x 32px frames each. ice_block: sprout, frame, full ice cube, shards.
function sheet(name: string): HTMLImageElement {
  return sharedImage(`${import.meta.env.BASE_URL}assets/vfx/${name}.png`);
}
const iceBlockImg = sheet('ice_block');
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
      ctx.fillStyle = 'rgba(70, 150, 225, 0.3)';
      ctx.fillRect(x, yy, cs, cs);
    }
    frame(ctx, iceBlockImg, f, x + cs / 2, yy + cs / 2, iceK(), f === 2 ? 0.5 : 1);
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

// ─────────────────────────── hard, one-by-one block breaks ───────────────────────────
/**
 * Break blocks ONE AT A TIME so they feel solid (user rule): a tiny hitch,
 * then the block gives way with a white impact frame, hit-stop, a heavy clack and chunks.
 * The gap shrinks for long lists so a full ULT never drags past ~1.2 s.
 */
async function crunchCells(cells: [number, number][], shard: string, perCellDmg: number, after?: (r: number, c: number, i: number) => void, o: { gap?: number; from?: number; quiet?: boolean; rush?: boolean; noFlash?: boolean } = {}): Promise<void> {
  const live = cells.filter(([r, c]) => phys.grid[r]?.[c]);
  if (!live.length) return;
  const base = o.gap ?? Math.max(45, Math.min(90, Math.round(1100 / live.length)));
  const cs = phys.cellSize;
  for (let i = 0; i < live.length; i++) {
    const [r, c] = live[i];
    const cell = phys.grid[r][c];
    if (!cell) continue;
    const gap = o.rush ? Math.max(24, base * Math.pow(0.8, i)) : base; // rush: every block breaks sooner than the last
    await sleep(Math.round(gap * 0.45));
    if (phys.grid[r][c]?.id !== cell.id) continue;
    const { x, y } = cellXY(r, c);
    if (!o.noFlash) addFx(70, (ctx, k) => {
      ctx.fillStyle = `rgba(255,255,255,${0.95 * (1 - k)})`;
      ctx.fillRect(x, y, cs, cs);
    });
    phys.ultHold = performance.now() + 420; // the strike waits for the last block
    if (!o.quiet) spawnParticles(x + cs / 2, y + cs / 2, '#3a2a30', 3); // dark chunks read as weight
    shatterBoardCells([[r, c]], shard, perCellDmg, o.quiet);
    phys.hitStop = Math.max(phys.hitStop, 0.045);
    phys.canvasShake = Math.max(phys.canvasShake, Math.min(9, 3 + i * 0.4));
    SFX.crunch(i + (o.from ?? 0));
    after?.(r, c, i + (o.from ?? 0));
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
      drawIce(ctx, p.r, p.c, (now - t0) / FROST_MS, now);
    }
  }
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i];
    const k = (now - f.t0) / f.dur;
    if (k >= 1) {
      fxs.splice(i, 1);
      continue;
    }
    if (k >= 0) f.draw(ctx, k, now, f.t0);
  }
}
registerBoardOverlay(drawOverlay);

// ─────────────────────────── Ice Mage: Snowfall ───────────────────────────
export async function frostSnowfall(perCol: number, perCellDmg: number): Promise<void> {
  const cs = phys.cellSize;
  const u = unit();
  // Targets: the top `perCol` blocks of every column, and every Ice Block wherever it stands (PATCH 245; a merged block loses only its ice)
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
    for (let r = 0; r < ROWS; r++) { const cell = phys.grid[r][c]; if (cell?.rim === 'ice' && !cell.shell && !targets.some(t => t.id === cell.id)) targets.push({ id: cell.id, col: c }); }
  }
  if (!targets.length) return;

  // A big crystal settles on each column; frost creeps from its top block to the ones below, slowly
  const CREEP = 260;
  const wait = snowDrift(col => {
    SFX.iceShatter(col % 3, 0.28);
    targets.filter(t => t.col === col).forEach((t, k) => {
      if (posOf(t.id)) frozen.set(t.id, performance.now() + k * CREEP);
    });
  });
  SFX.wind(wait + 500, 0.28, 0.82, 0.3, 0.35); // the cold wind that carries them
  SFX.frost(wait - 200, 1100);                 // and the frost creeping down the columns
  await sleep(wait + (Math.min(ROWS, Math.max(...Array.from({ length: COLS }, (_, c) => targets.filter(t => t.col === c).length))) - 1) * CREEP + FROST_MS + 320); // one silent beat, everything frozen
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
  shatterShells('ice');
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
  const GAP = 190, HOLD = 430;
  const slashes: { cells: [number, number][] }[] = [
    { cells: diagCells(best.r, best.c, 1, 1) },  // top-left -> bottom-right
    { cells: diagCells(best.r, best.c, 1, -1) }  // top-right -> bottom-left
  ];
  // ULT LV.2: a third, horizontal stroke through the crossing row
  if (rowSlash) slashes.push({ cells: Array.from({ length: COLS }, (_, c) => [best.r, c] as [number, number]) });
  const ctr = { x: phys.gridX + best.c * cs + cs / 2, y: phys.gridY + best.r * cs + cs / 2 };
  const lines = slashes.map(({ cells }, i) => {
    const a = cells[0], b = cells[cells.length - 1], dr = i < 2 ? 1 : 0, dc = i === 1 ? -1 : 1;
    return { from: [a[0] - dr * 1.5, a[1] - dc * 1.5] as [number, number], to: [b[0] + dr * 1.5, b[1] + dc * 1.5] as [number, number], delay: i * GAP };
  });
  const release = (slashes.length - 1) * GAP + CUT_MS + HOLD;
  phys.ultHold = performance.now() + release + 400;
  bladeCuts(lines, release, n => {
    SFX.classAttack('striker', n + 2, 40);
    phys.hitStop = Math.max(phys.hitStop, 0.06);
    phys.canvasShake = Math.max(phys.canvasShake, 5);
    splitCells(slashes[n].cells, n === 2 ? 0 : n === 0 ? 1 : -1, release - lines[n].delay - CUT_MS + 2600);
  });
  await sleep(release);
  // One beat of silence, then the blocks remember they were cut: from the crossing outwards, faster and faster
  const seen = new Set<string>();
  const xCells: [number, number][] = [];
  for (const sl of slashes) for (const [r, c] of sl.cells) {
    const k = `${r},${c}`;
    if (!seen.has(k)) { seen.add(k); xCells.push([r, c]); }
  }
  xCells.sort((a, b) => Math.max(Math.abs(a[0] - best.r), Math.abs(a[1] - best.c)) - Math.max(Math.abs(b[0] - best.r), Math.abs(b[1] - best.c)));
  await crunchCells(xCells, '#ffe07a', perCellDmg, undefined, { gap: 120, rush: true, quiet: true });
  phys.flash = 1;
  phys.flashRect = { x: ctr.x, y: ctr.y, r: cs * 2.2 };
  phys.canvasShake = 10;
  triggerAppShake(true);
  SFX.boom();
  hasteLines();
  SFX.wind(700, 0.34, 1.5, 0.15, 0.6);
  await sleep(120);
  applyGravity();
}
/** The stroke has gone through these blocks: each shows as two halves slid apart along the cut (dir 1 = \, -1 = /, 0 = flat).
 *  When the block breaks, its halves fly off to either side and fall. `wait` = ms until the blade is through. */
export function splitCells(cells: [number, number][], dir: number, ms: number, wait = 0): void {
  const src = document.getElementById('gameCanvas') as HTMLCanvasElement | null, cs = phys.cellSize;
  if (!src) return;
  const z = src.width / phys.cw;
  for (const [r, c] of cells) {
    const cell = phys.grid[r]?.[c];
    if (!cell) continue;
    const { x, y } = cellXY(r, c), im = document.createElement('canvas');
    im.width = im.height = Math.ceil(cs * z);
    im.getContext('2d')!.drawImage(src, Math.round(x * z), Math.round(y * z), im.width, im.height, 0, 0, im.width, im.height);
    let broke = 0;
    const t0 = performance.now() + wait;
    addFx(ms, (ctx, _k, now) => {
      if (now < t0) return;
      if (!broke && phys.grid[r][c]?.id !== cell.id) broke = now;
      const q = broke ? (now - broke) / 420 : 0;
      if (q >= 1) return;
      const slide = Math.round(Math.min(1, (now - t0) / 90) * cs * 0.09), tx = dir ? Math.SQRT1_2 : 1, ty = dir * Math.SQRT1_2;
      if (!broke) { ctx.fillStyle = '#1a1230'; ctx.fillRect(x, y, cs, cs); }
      for (const h of [-1, 1]) {
        const ox = h * (slide * tx + q * cs * (dir ? 0.9 : 0.35)), oy = h * slide * ty + (broke ? q * q * cs * 2.6 - q * cs * (h < 0 ? 1 : 0.4) : 0);
        ctx.save();
        ctx.globalAlpha = q > 0.6 ? 1 - (q - 0.6) / 0.4 : 1;
        ctx.translate(Math.round(x + ox), Math.round(y + oy));
        ctx.beginPath();
        if (dir === 0) ctx.rect(0, h < 0 ? 0 : cs / 2 + 1, cs, cs / 2 - 1);
        else if (dir === 1) { ctx.moveTo(h < 0 ? 0 : 2, h < 0 ? 2 : 0); ctx.lineTo(h < 0 ? 0 : cs, h < 0 ? cs : 0); ctx.lineTo(h < 0 ? cs - 2 : cs, h < 0 ? cs : cs - 2); }
        else { ctx.moveTo(h < 0 ? 0 : cs, h < 0 ? 0 : cs); ctx.lineTo(h < 0 ? cs - 2 : cs, h < 0 ? 0 : 2); ctx.lineTo(h < 0 ? 0 : 2, h < 0 ? cs - 2 : cs); }
        ctx.clip();
        ctx.drawImage(im, 0, 0, cs, cs);
        ctx.restore();
      }
    });
  }
}

// ─────────────────────────── Vanguard: Ground Pound ───────────────────────────
/** onJunk(n, stones): everything knocked off has hit the enemy (n = junk + broken curses, stones = Stone Blocks). onShield: his shield stands. */
export async function vanguardGroundPound(perCellDmg: number, rows: number, fromX: number | undefined, onJunk: (n: number, stones: number) => void, onShield: () => void): Promise<void> {
  const cs = phys.cellSize;
  let junk = 0, stones = 0, thrown = 0, lastHit = 0;
  const inMerged = new Set(phys.grid.flatMap(row => row.filter(k => k?.rim && k.shell).map(k => k!.id))); // noted before the table hops
  const wave = boardJolt(row => {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[row][c];
      if (!cell) continue;
      if (cell.kind === 'enemy' && cell.enemyType) {
        const tile = document.createElement('canvas');
        tile.width = tile.height = Math.round(cs);
        setTileScale(1);
        drawEnemyObstacleTile(tile.getContext('2d')!, 0, 0, Math.round(cs), cell.enemyType, cell.hp || 1, cell.timer, cell.color);
        phys.grid[row][c] = null;
        junk++;
        lastHit = Math.max(lastHit, performance.now() + flingJunk(tile, row, c, thrown++, () => {
          SFX.crunch(thrown % 6);
          triggerAppShake(false);
        }));
        continue;
      }
      if (cell.rim === 'stone' && cell.slotIdx !== undefined) { // his own rocks go along with the junk, and hit harder
        const tile = document.createElement('canvas'), g = tile.getContext('2d')!;
        tile.width = tile.height = Math.round(cs);
        setTileScale(1);
        const merged = inMerged.has(cell.id); // a merged block stays: only the rock round it is torn off and thrown
        if (merged) { paintRock(g, Math.round(cs)); crackShell(row, c); }
        else {
          drawGridUnitTile(g, 0, 0, Math.round(cs), getDeckUnitId(cell.slotIdx));
          paintRim(g, 0, 0, Math.round(cs), cell);
          cell.rim = undefined;
          shatterBoardCells([[row, c]], '#8a7aa0', perCellDmg, true);
        }
        stones++;
        lastHit = Math.max(lastHit, performance.now() + flingJunk(tile, row, c, thrown++, () => { SFX.crunch(thrown % 6); triggerAppShake(true); }));
        if (!merged) continue;
      }
      if (cell.kind === 'unit' && cell.cursed) { cell.cursed = false; cell.overcharged = true; junk++; curseBreak(row, c); }
      if (cell.animY >= 0) { cell.animY = -1; cell.animVy = -235; } // the whole table hops
    }
  }, () => {
    SFX.boom();
    phys.canvasShake = 13;
    triggerAppShake(true);
  });
  await sleep(wave + 260); // the hop comes down
  applyGravity();
  const rest = lastHit - performance.now();
  if (junk || stones) window.setTimeout(() => { if (battle.active) onJunk(junk, stones); }, Math.max(0, rest));
  await sleep(junk || stones ? 380 : 120); // whatever stood on the junk settles first
  // stone creeps over the bottom rows from the floor up, spreading out from where the shield came down
  const box = document.getElementById('gameCanvas')?.getBoundingClientRect();
  const c0 = box && fromX ? Math.max(0, Math.min(COLS - 1, Math.floor(((fromX - box.left) / box.width * phys.cw - phys.gridX) / cs))) : 2;
  const shell: { id: number; c: number }[] = [];
  let spread = 0;
  for (let k = 0; k < rows; k++) for (let c = 0; c < COLS; c++) {
    const cell = phys.grid[ROWS - 1 - k][c];
    if (!cell) continue;
    const at = k * 130 + Math.abs(c - c0) * 55;
    coat(cell.id, at, c * 2 + k);
    shell.push({ id: cell.id, c });
    spread = Math.max(spread, at);
  }
  if (shell.length) {
    phys.ultHold = performance.now() + 2500;
    for (let k = 0; k < rows; k++) window.setTimeout(() => { SFX.crunch(k); phys.canvasShake = Math.max(phys.canvasShake, 3); }, k * 130 + STONE_MS);
    await sleep(spread + STONE_MS + 160); // solid rock, one silent beat
    for (const s of shell) crackCoat(s.id, s.c * 40);
    SFX.rock(2);
    phys.canvasShake = Math.max(phys.canvasShake, 6);
    await sleep(COLS * 40 + 240); // gold glows in the cracks
  }
  // a wave of rock spikes stabs up from left to right; each one stands in front of its column and the shells burst on it
  const column = (c: number): [number, number][] => Array.from({ length: rows }, (_, k) => [ROWS - 1 - k, c] as [number, number]).filter(([r]) => phys.grid[r][c]);
  let done = 0;
  for (let c = 0; c < COLS; c++) {
    raiseSpike(c, rows);
    SFX.rock(c); // stone, not glass
    phys.canvasShake = Math.max(phys.canvasShake, 6);
    for (let r = 0; r < ROWS - rows; r++) { // the stack above is kicked up by the thrust
      const cell = phys.grid[r][c];
      if (cell && cell.animY >= 0) { cell.animY = -1; cell.animVy = -260; }
    }
    const cells = column(c);
    await sleep(cells.length ? 85 : 60);
    await crunchCells(cells, '#d9a077', perCellDmg, burstCoat, { gap: 52, from: done, quiet: true, noFlash: true });
    done += cells.length;
  }
  phys.ultHold = performance.now() + 1500; // ridge, crumble and fall are seen in full
  await sleep(300); // the whole ridge stands for a beat
  SFX.rock(0, 0.55);
  await sleep(crumbleSpikes());
  if (applyGravity()) { // the stack above comes down as ONE weight
    await sleep(Math.round(Math.sqrt(2 * rows * cs / 2850) * 1000));
    phys.canvasShake = 14;
    triggerAppShake(true);
    SFX.boom();
    thudDust();
  }
  phys.ultHold = performance.now() + 250;
  strikeShield();
  onShield();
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
  if (from) cols.forEach((col, i) => { setTimeout(() => flyHeart(from, col, FLY), i * 140); setTimeout(() => SFX.orbArrive(), FLY + i * 140); });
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
        SFX.fuse(2 + i); // a thick drop, not breaking ice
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
  await sleep(leafWind(cols, perCol, i => {
    const { c, r } = cols[i % cols.length], cell = phys.grid[r]?.[c];
    if (cell) cell.impactT = 0.85;
    SFX.classAttack('archer', (i % 3) + 1, 10, 0.5);
  }));
  const cells: [number, number][] = [];
  for (let k = 0; k < perCol; k++) for (const { c, r } of cols) if (r + k < ROWS) cells.push([r + k, c]);
  await crunchCells(cells, '#4fb86a', perCellDmg, (r, c) => leafBurst(r, c), { quiet: true });
  applyGravity();
}

// ─────────────────────────── Scythe: Reap (PATCH 74, 194) ───────────────────────────
/** A tide of violet spirit water rolls over the fullest row(s); the blocks break and their souls swim to the hero. */
export async function scytheReap(perCellDmg: number, rows = 1, onHome?: () => void): Promise<void> {
  const cs = phys.cellSize;
  const counts = Array.from({ length: ROWS }, (_, r) => ({ r, n: phys.grid[r].filter(Boolean).length }));
  const picked = counts.filter(o => o.n > 0).sort((a, b) => b.n - a.n || b.r - a.r).slice(0, rows).map(o => o.r);
  if (!picked.length) return;
  const tide = soulTide(picked, 700) + 60;
  SFX.wind(tide + 500, 0.4, 0.68, 0.5, 0.35);
  SFX.classAttack('scythe', 1, tide);
  await sleep(tide);
  const cells: [number, number][] = [];
  for (const r of picked) for (let c = 0; c < COLS; c++) cells.push([r, c]);
  await crunchCells(cells, '#b79bff', perCellDmg, (r, c, i) => freeSoul(r, c, i, i ? undefined : onHome));
  applyGravity();
}
