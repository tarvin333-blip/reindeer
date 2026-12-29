import { pixelLetter, textSize } from '../graphics/pixelText';
import { headSpot } from '../graphics/bodyAnchor';
import { boardScale, setTileScale } from '../graphics/blockArt';
import { artRank, comboStep, pulseBonus } from '../data/classArts';
import { besideIce, type ClassBlock } from '../data/classBlocks';
import { SNOWBALL_MAX, age, clearsOnLanding, remainingHp, obstacleStats } from './obstacleRules';
import { paintBoard, paintBoardEdges } from '../graphics/boardSkins';
import { boardCast, type BoardImpact } from '../graphics/bossFx';
import { bumpQuest, hasPerk } from '../state/questState';
import { careMult, farmHelp } from '../data/farm';
import { hasSetP2 } from './gearSetFx';
import { SFX, soundLag } from '../audio/sfx';
import { STAGES } from '../data/itemsAndStages';
import { CLASSES } from '../data/racesAndClasses';
import { passiveValue } from '../data/skills';
import { getBondPowerMult } from '../data/tavernData';
import {
  COLOR_GROUP_STYLE,
  DEFAULT_DECK_IDS,
  getUnitById,
  getUnitColorGroup,
  getUnitPower,
  getUnitRankInfo,
  type UnitColorGroup
} from '../data/units';
import {
  drawCrashOrbTile,
  drawEnemyObstacleTile,
  drawGridUnitTile,
  fusedTag,
  drawStarBombTile,
  type EnemyObstacleType
} from '../graphics/gridTileRenderer';
import { sleep } from '../graphics/pixelPrimitives';
import { spawnGoreDebrisBurst, spawnPixelSplatter, spawnStageSplatter } from '../graphics/splatterFx';
import { evoMult, isEvolved } from '../data/evolution';
import { save } from '../state/saveStore';
import { MONSTER_HAZARDS } from '../data/monsterHazards';

export type BattlePhase = 'PUZZLE' | 'RESOLVING' | 'ACTION' | 'CUTIN';

export interface GridCell {
  id: number;
  kind: 'unit' | 'crash' | 'star_bomb' | 'enemy';
  slotIdx?: number; // 0..4 mapping to save.deck
  cursed?: boolean;
  overcharged?: boolean;
  enemyType?: Exclude<EnemyObstacleType, 'curse'>;
  hp?: number;
  timer?: number;
  color?: UnitColorGroup; // Candy Mould: the blast colour that cracks it
  animY: number;    // Negative vertical offset while falling
  animVy: number;   // Gravity velocity (slow start -> fast end)
  impactT: number;  // 1..0 elastic squash, bounce, and tilt timer after landing
  tiltDir: number;  // -1 or 1 tilt lean direction on impact
  /** Seconds until the thing the enemy threw (bossFx.ts) lands here and becomes this block; only a ghost until then. */
  thrownT?: number;
  /** Stone or Ice Block (data/classBlocks.ts); `rimT0` = when its shell starts to grow (performance.now). */
  rim?: ClassBlock;
  rimT0?: number;
  /** Part of a merged block with a Stone or Ice Block in it: the shell goes round all of it. Set while drawing; only `rim` counts. */
  shell?: ClassBlock;
}

export interface QueuePiece {
  kind: 'unit' | 'crash' | 'star_bomb';
  slotIdx: number;
  /** Optional 2nd attached block (side-by-side 2-block pair that rhythmically swaps left <-> right!) */
  partner?: { kind: 'unit' | 'crash'; slotIdx: number };
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  sz: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lw: number;
  life: number;
  maxLife: number;
}

export interface CanvasText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size?: number;
}

export const COLS = 6;
export const ROWS = 10;

export const battle = {
  active: false,
  stageId: 1,
  phase: 'PUZZLE' as BattlePhase,
  /** enemy attacks run alongside the puzzle — no phase change */
  bossActing: false,
  playerMaxHp: 150,
  playerHp: 150,
  playerAtk: 20,
  playerDef: 6,
  playerMag: 10,
  playerCrit: 18,
  playerCritMult: 1.75,
  playerSpd: 14,
  playerAtb: 0,
  atkCharge: 0,
  skillCtr: {} as Record<string, number>,
  /** A skill may touch the board: spent by the first one, back when the ULT is used (battle/boardSkills.ts). */
  boardReady: true,
  playerHasteTimer: 0,
  playerSlowTimer: 0,
  playerShield: 0,
  /** Cleric: healing kept for the next strike (classPower.ts). */
  light: 0,
  playerStage: 0,
  bossMaxHp: 240,
  bossHp: 240,
  bossAtk: 14,
  bossDef: 0,
  bossEnraged: false,
  bossSpd: 8.2,
  bossAtb: 0,
  bossShield: 0,
  bossStage: 0,
  bossFrozen: false,
  bossFreezeTimer: 0,
  bossChillTimer: 0,
  bossIntentIdx: 0,
  skillGauge: 35,
  swing: false,
  dropsUsed: 0,
  turnDmg: 0,
  turnHeal: 0,
  turnShield: 0,
  turnCombo: 0,
  /** Clears inside the cascade of ONE drop (PATCH 120 CHAIN). */
  dropChain: 0,
  /** Block colours broken since the last strike (PATCH 120 PRISM). */
  turnColors: [] as string[],
  turnCritBonus: 0,
  dashRush: false,
  turnCount: 0,
  tutorialPaused: false,
  pvpOpponent: null as import('../online/pvpTypes').PvpHeroProfile | null,
  pvpStartT: 0, // performance.now() when the PvP fight started (overtime ramp)
  liveDuel: false, // LIVE friend duel (PATCH 65): the opponent is a real player, no avatar AI
  raid: false, // two-player boss raid (PATCH 231, coopRaid.ts): shared boss HP, a real partner
  raidDown: false, // I am knocked out in a raid: the partner breaks blocks to wake me
  miracleUsed: false, // Cleric ★ Miracle fired this battle
  duelFrozenT: 0, // seconds my strikes are held because the opponent froze me
  pvpStageObj: null as import('../data/itemsAndStages').StageDef | null
};

export function getActiveStageObj(): import('../data/itemsAndStages').StageDef {
  return battle.pvpStageObj || STAGES.find(s => s.id === battle.stageId) || STAGES[0];
}

/** What is left of hero power after the enemy's armour (and cold / rally bonuses): set by combat.ts (PATCH 233). */
let dealtMult: () => number = () => 1;
export const setDealtMult = (fn: () => number): void => { dealtMult = fn; };
/** Every damage number on the board and in the turn sum is shown as the HP it will really take. */
export const dealt = (power: number): number => Math.round(power * dealtMult());

export const phys = {
  cw: 320,
  ch: 300,
  cellSize: 36,
  gridX: 0,
  gridY: 0,
  hoverCol: 2,
  isDown: false,
  dropCD: 0,
  hitStop: 0,
  /** performance.now() until which the hero's strike waits: an ULT is still breaking blocks (the Combat Phase veil would hide it). */
  ultHold: 0,
  canvasShake: 0,
  pairSwapTimer: 0,
  pairSwapPulse: 0,
  nextUid: 1,
  dropsSinceCrash: 0,
  /** Orbs dealt since each colour group last got one (drought protection for the orb colour). */
  orbDrought: {} as Record<string, number>,
  grid: Array.from({ length: ROWS }, () => Array<GridCell | null>(COLS).fill(null)),
  curPiece: { kind: 'unit', slotIdx: 0 } as QueuePiece,
  nxtPiece: { kind: 'unit', slotIdx: 1 } as QueuePiece,
  particles: [] as Particle[],
  shockwaves: [] as Shockwave[],
  canvasTexts: [] as CanvasText[],
  flash: 0, // white impact flash (0..1) drawn over the grid
  flashRect: null as { x: number; y: number; r: number } | null,
  /** Enemy turns left per column while a boss SEALS it (PATCH 121 squeeze): no drops allowed there. */
  lockedCols: Array<number>(COLS).fill(0),
  /** How many hazard moves this enemy has used (cycles through its MONSTER_HAZARDS moves). */
  hazMoveIdx: 0
};

export type TutorialEvent =
  | 'start'
  | 'drop'
  | 'fuse'
  | 'detonate'
  | 'skill_ready'
  | 'obstacle_bomb'
  | 'obstacle_meteor'
  | 'obstacle_mould'
  | 'obstacle_snowball'
  | 'obstacle_gear'
  | 'obstacle_ingot'
  | 'obstacle_lantern'
  | 'obstacle_vine'
  | 'obstacle_armor'
  | 'obstacle_curse'
  | 'hazard_row'
  | 'hazard_seal'
  | 'class_stone'
  | 'class_ice'
  | 'class_cut'
  | 'class_light'
  | 'class_iron'
  | 'class_witch'
  | 'class_sage'
  | 'class_saved';

let hudUpdater: (() => void) | null = null;
let actionTrigger: (() => void) | null = null;
let tutorialHook: ((ev: TutorialEvent) => void) | null = null;

export function registerHudUpdater(fn: () => void): void {
  hudUpdater = fn;
}
/** Stone and Ice Blocks broken since the last flush; battle/classBlocks.ts pays them out and lets the rocks fall. */
export interface BrokenRim { r: number; c: number; kind: ClassBlock; /** Only a piece of a merged block's shell: it bursts but is worth nothing. */ plain?: boolean }
let rimQueue: BrokenRim[] = [];
let rimHook: ((cells: BrokenRim[]) => Promise<void>) | null = null;
let rimPainter: ((ctx: CanvasRenderingContext2D, x: number, y: number, cs: number, cell: GridCell) => void) | null = null;
/** The Stone or Ice Blocks inside a merged block: row i, column j. */
export interface Inlay { k: GridCell; i: number; j: number }
let shellPainter: ((ctx: CanvasRenderingContext2D, x: number, y: number, cs: number, w: number, h: number, inlays: Inlay[]) => void) | null = null;
export function registerClassBlocks(broken: typeof rimHook, paint: typeof rimPainter, shell: typeof shellPainter): void { rimHook = broken; rimPainter = paint; shellPainter = shell; }
const noteRim = (cell: GridCell | null, r: number, c: number): void => { if (cell?.rim) rimQueue.push({ r, c, kind: cell.rim }); else if (cell?.shell) rimQueue.push({ r, c, kind: cell.shell, plain: true }); };
async function flushRims(): Promise<void> {
  if (!rimQueue.length) return;
  const cells = rimQueue;
  rimQueue = [];
  await rimHook?.(cells);
}
/** Every unit block that breaks, with its row (high classes, PATCH 333). `byUlt`: a skill or ULT broke it, not an orb. */
let brokenCells: ((cells: { r: number; c: number; group: string }[], byUlt: boolean) => void) | null = null;
export function registerBrokenCells(fn: typeof brokenCells): void { brokenCells = fn; }
let blocksBrokenHook: ((group: string, count: number) => void) | null = null;
const boardOverlays: ((ctx: CanvasRenderingContext2D) => void)[] = [];
/** Extra drawing on top of the blocks (ULT board effects in ultBoard.ts). */
/** Drawn after the board background, BEHIND the blocks. */
const boardUnderlays: ((ctx: CanvasRenderingContext2D) => void)[] = [];
export function registerBoardUnderlay(fn: (ctx: CanvasRenderingContext2D) => void): void {
  boardUnderlays.push(fn);
}
let evoBurst: ((unit: string, x: number, y: number, blocks: number, nth: number) => void) | null = null;
export function registerEvoBurst(fn: typeof evoBurst): void { evoBurst = fn; }
export function registerBoardOverlay(fn: (ctx: CanvasRenderingContext2D) => void): void {
  boardOverlays.push(fn);
}

/**
 * Shatter board cells from a ULT effect: counts as broken blocks of their colour (strike charge +
 * auto skills, unless `charge` is false: blocks a skill breaks must not set off the next skill), adds damage, throws shards. The caller runs applyGravity() when the effect ends.
 */
export function shatterBoardCells(cells: [number, number][], shard: string, perCell: number, quiet = false, charge = true): number {
  const byGroup = new Map<string, number>(), gone: { r: number; c: number; group: string }[] = [];
  let n = 0;
  for (const [r, c] of cells) {
    const cell = phys.grid[r]?.[c];
    if (!cell) continue;
    if ((cell.kind === 'unit' || cell.kind === 'crash') && cell.slotIdx !== undefined) {
      const u = getUnitById(getDeckUnitId(cell.slotIdx));
      const g = getUnitColorGroup(u);
      byGroup.set(g, (byGroup.get(g) || 0) + 1);
      gone.push({ r, c, group: g });
      if (!quiet) spawnParticles(cellCenter(r, c).x, cellCenter(r, c).y, u.bg, 6);
    }
    const pt = cellCenter(r, c);
    if (!quiet) spawnParticles(pt.x, pt.y, shard, 7);
    noteRim(cell, r, c);
    phys.grid[r][c] = null;
    n++;
  }
  void flushRims();
  if (!n) return 0;
  const cls = CLASSES[save.classId];
  const spdMult = Math.max(0.6, Math.min(2, battle.playerSpd / 14));
  for (const [g, cnt] of byGroup) {
    battle.atkCharge += cnt * (g === cls.atkColor ? 1 : 1 / 3) * spdMult;
    if (charge) blocksBrokenHook?.(g, cnt);
  }
  if (charge) brokenCells?.(gone, true);
  battle.playerAtb = Math.min(100, (battle.atkCharge / cls.atkNeed) * 100);
  battle.turnDmg += Math.round(n * perCell);
  notifyHudUpdate();
  return n;
}

export function registerBlocksBrokenHook(fn: (group: string, count: number) => void): void {
  blocksBrokenHook = fn;
}
export function registerActionTrigger(fn: () => void): void {
  actionTrigger = fn;
}
export function registerTutorialHook(fn: (ev: TutorialEvent) => void): void {
  tutorialHook = fn;
}
export function emitTutorialEvent(ev: TutorialEvent): void {
  if (tutorialHook) tutorialHook(ev);
}
export function notifyHudUpdate(): void {
  if (hudUpdater) hudUpdater();
}

export function getDeckUnitId(slotIdx: number): string {
  const idx = Math.max(0, Math.min(4, slotIdx));
  return save.deck[idx] || DEFAULT_DECK_IDS[idx];
}

export function getGameCanvas(): HTMLCanvasElement | null {
  return document.getElementById('gameCanvas') as HTMLCanvasElement | null;
}

export function resizeBattleCanvas(): void {
  const box = document.getElementById('iceArena');
  const canvas = getGameCanvas();
  if (!box || !canvas) return;
  const rect = box.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  phys.cw = Math.max(200, Math.floor(rect.width));
  phys.ch = Math.max(1, Math.floor(rect.height));
  // Two device pixels per unit on phones, so 32px block art stays on whole pixels.
  canvas.width = phys.cw * boardScale();
  canvas.height = phys.ch * boardScale();

  // Reserve a full 1x cellSize strip at top so hovering preview piece matches landed block size 1:1!
  const availW = phys.cw - 12;
  const availH = phys.ch - 12;
  // A fixed minimum can push the bottom row below the canvas on short screens.
  phys.cellSize = Math.max(1, Math.floor(Math.min(availW / COLS, availH / (ROWS + 1.15))));
  const topPreviewH = phys.cellSize + 6;
  const gridH = phys.cellSize * ROWS;
  phys.gridX = Math.floor((phys.cw - phys.cellSize * COLS) / 2);
  phys.gridY = Math.floor(topPreviewH + Math.max(0, (phys.ch - topPreviewH - gridH) / 2));
}

export function resetGrid(): void {
  rimQueue = [];
  phys.grid = Array.from({ length: ROWS }, () => Array<GridCell | null>(COLS).fill(null));
  phys.particles = [];
  phys.shockwaves = [];
  phys.canvasTexts = [];
  phys.dropsSinceCrash = 0;
  phys.orbDrought = {};
  phys.pairSwapTimer = 0;
  phys.pairSwapPulse = 0;
  phys.curPiece = generateNextPiece(false);
  phys.nxtPiece = generateNextPiece(false);
}

/** Crash Orb chance added by EACH block on the board, by Wilds zone (PATCH 91). */
// ── Power Block heartbeat (PATCH 92) ──
const HEART_PERIOD = 1.35;      // s per beat (~44 bpm: calm, not anxious)
const HEART_DUB = 0.24;         // the second, weaker thump
const HEART_SOUND_BEATS = 6;    // sound only for the first beats after a merge / growth
let heartArea = 0;
let heartSoundLeft = 0;
let heartLastBeat = -1;
/** One thump: 40 ms attack, then an ease-out fall over 200 ms. */
function heartEnv(t: number): number {
  if (t < 0) return 0;
  if (t < 0.04) return t / 0.04;
  const k = Math.min(1, (t - 0.04) / 0.2);
  return (1 - k) * (1 - k);
}
/**
 * Now and then (every 3rd beat, offset per block) a stair-stepped pixel shine band sweeps diagonally
 * across the block right after the lub, then a tiny 4-point twinkle blinks in the top-right corner.
 */
function drawHeartShine(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, beat: number, ph: number, seed: number, every = 3): void {
  if ((beat + seed) % every !== 0) return;
  const s = (ph - 0.03) / 0.42;
  if (s < 0 || s > 1.35) return;
  const inset = px * 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  ctx.clip();
  if (s <= 1) {
    const e = 1 - (1 - s) * (1 - s);                    // ease-out sweep
    const span = w + h;
    const head = x - h + span * e;                       // band x at the top row
    const band = px * 3;
    for (let yy = y; yy < y + h; yy += px) {
      const off = Math.round((head + (yy - y) * 0.9) / px) * px;
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(off, yy, band, px);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(off + band + px, yy, px, px);         // thin trailing line
    }
  }
  ctx.restore();
  if (s > 0.85) {                                        // twinkle after the sweep
    const k = Math.min(1, (s - 0.85) / 0.5);
    const a = Math.sin(k * Math.PI);
    const sx = Math.round((x + w - inset * 2.5) / px) * px, sy = Math.round((y + inset * 1.5) / px) * px;
    const r = k < 0.5 ? 1 : 2;
    ctx.fillStyle = `rgba(255,255,255,${(0.95 * a).toFixed(2)})`;
    ctx.fillRect(sx, sy, px, px);
    for (let i = 1; i <= r; i++) {
      ctx.fillRect(sx - i * px, sy, px, px); ctx.fillRect(sx + i * px, sy, px, px);
      ctx.fillRect(sx, sy - i * px, px, px); ctx.fillRect(sx, sy + i * px, px, px);
    }
  }
}

export function orbPerBlock(zone: number): number {
  return [0.03, 0.03, 0.025, 0.02, 0.015, 0.01][Math.min(5, Math.max(1, zone))];
}

export function generateNextPiece(allowCrash = true): QueuePiece {
  // Count existing unit slots on board to bias Crash Orbs toward colors the player is building!
  const onBoardSlots: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (cell && cell.kind === 'unit' && cell.slotIdx !== undefined && !cell.cursed) {
        onBoardSlots.push(cell.slotIdx);
      }
    }
  }

  // Crash Orb colour, decided per COLOUR (not per deck slot, two units can share a colour):
  //  weight = biggest connected group^2 + every block of that colour on the board, so a colour that is
  //  everywhere but scattered still gets orbs, x drought bonus for each orb it missed. A colour with
  //  6+ blocks that missed 3 orbs in a row is forced. Friend playtest: "blue just never comes".
  const colorOfSlot = (sl: number) => getUnitColorGroup(getUnitById(getDeckUnitId(sl)));
  const pickOrbSlot = (): number => {
    const biggest = new Map<string, number>();
    const total = new Map<string, number>();
    const slotsOf = new Map<string, number[]>();
    const seen = new Set<number>();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (!cell || cell.kind !== 'unit' || cell.slotIdx === undefined || cell.cursed) continue;
      const g = colorOfSlot(cell.slotIdx) as string;
      total.set(g, (total.get(g) || 0) + 1);
      const sl = slotsOf.get(g) || [];
      sl.push(cell.slotIdx);
      slotsOf.set(g, sl);
      if (seen.has(r * COLS + c)) continue;
      let size = 0;
      const stack = [[r, c]];
      seen.add(r * COLS + c);
      while (stack.length) {
        const [rr, cc] = stack.pop()!;
        size++;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = rr + dr, nc = cc + dc;
          if (nr < 0 || nc < 0 || nr >= ROWS || nc >= COLS || seen.has(nr * COLS + nc)) continue;
          const nb = phys.grid[nr][nc];
          if (nb && nb.kind === 'unit' && nb.slotIdx !== undefined && !nb.cursed && colorOfSlot(nb.slotIdx) === g) {
            seen.add(nr * COLS + nc);
            stack.push([nr, nc]);
          }
        }
      }
      biggest.set(g, Math.max(biggest.get(g) || 0, size));
    }
    const colors = Array.from(total.keys());
    if (!colors.length) return onBoardSlots[Math.floor(Math.random() * onBoardSlots.length)];
    const drought = (g: string) => phys.orbDrought[g] || 0;
    const starving = colors.filter(g => (total.get(g) || 0) >= 6 && drought(g) >= 3).sort((x, y) => drought(y) - drought(x));
    let pick = starving[0];
    if (!pick) {
      const w = colors.map(g => ((biggest.get(g) || 0) ** 2 + (total.get(g) || 0)) * (1 + 0.6 * drought(g)));
      let rr = Math.random() * w.reduce((x, y) => x + y, 0);
      pick = colors[colors.length - 1];
      for (let i = 0; i < colors.length; i++) { rr -= w[i]; if (rr <= 0) { pick = colors[i]; break; } }
    }
    for (const g of colors) phys.orbDrought[g] = g === pick ? 0 : drought(g) + 1;
    const sl = slotsOf.get(pick)!;
    return sl[Math.floor(Math.random() * sl.length)];
  };

  const pickUnitSlot = (): number => {
    // Slots holding the class's attack color drop twice as often so the normal attack never starves
    const want = CLASSES[save.classId].atkColor;
    const base = [24, 22, 22, 18, 14];
    const w = base.map((b, i) => {
      const u = getUnitById(save.deck[i]);
      if (!u) return b;
      const g = getUnitColorGroup(u);
      let m = g === want ? 2 : 1;
      m *= 1 + passiveValue('drop', g as any) / 100;
      return b * m;
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) {
      r -= w[i];
      if (r <= 0) return i;
    }
    return 4;
  };

  // Paired 2-block chance increases with stage progression (65% in Stage 1 -> 90% in late stages/PvP!)
  const sObj = getActiveStageObj();
  const pairChance = !save.seenTutorial && battle.dropsUsed < 2
    ? 0
    : Math.min(0.9, 0.65 + Math.max(0, (sObj.zone || 1) - 1) * 0.07);
  const isPair = Math.random() < pairChance;

  // Give players generous breathing room (4-6 drops) to stack 2x2 / 3x2 Power Blocks before a Crash Orb arrives!
  const mustCrash = allowCrash && phys.dropsSinceCrash >= 6 && onBoardSlots.length > 0;
  // Orb odds grow with the blocks on the board (user, PATCH 91): every block adds orbPerBlock(), generous in
  // the first zones and lower later (zone 1: 3% a block ... zone 5+: 1%), capped at 60%. Early zones may
  // roll after 2 drops instead of 4. PvP keeps the old flat 18% (balance).
  const pvpFight = !!(battle.pvpOpponent || battle.liveDuel);
  const zone = sObj.zone || 1;
  const orbOdds = pvpFight ? 0.18 : Math.min(0.6, onBoardSlots.length * orbPerBlock(zone));
  const minGap = pvpFight ? 4 : zone <= 2 ? 2 : zone <= 3 ? 3 : 4;
  const rollCrash = allowCrash && (mustCrash || (phys.dropsSinceCrash >= minGap && onBoardSlots.length >= 2 && Math.random() < orbOdds * (1 + passiveValue('orb') / 100) * (hasSetP2('orbLuck') ? 1.25 : 1) * (hasPerk('orb_magnet') ? 1.15 : 1)));

  if (rollCrash) {
    phys.dropsSinceCrash = 0;
    const slotIdx = pickOrbSlot();
    if (isPair) {
      return {
        kind: 'crash',
        slotIdx,
        partner: { kind: 'unit', slotIdx: pickUnitSlot() }
      };
    }
    return { kind: 'crash', slotIdx };
  }

  phys.dropsSinceCrash++;
  const slotIdx = pickUnitSlot();
  if (isPair) {
    // Pair with a second unit block (strategic mix of different or matching colors!)
    const partnerSlot = pickUnitSlot();
    return {
      kind: 'unit',
      slotIdx,
      partner: { kind: 'unit', slotIdx: partnerSlot }
    };
  }
  return { kind: 'unit', slotIdx };
}

/** Rhythmic beat interval (seconds) for swapping the 2 blocks in a paired piece */
export const PAIR_SWAP_INTERVAL = 0.9;

/**
 * Advances the rhythmic left <-> right swap for 2-block paired pieces while hovering.
 * Stops automatically the instant the player drops the piece (phase leaves PUZZLE).
 */
export function tickPairAutoSwap(dt: number, _canSwap: boolean): void {
  // No more waiting: the pair only swaps when the player taps SWAP (see swapCurrentPair).
  if (phys.pairSwapPulse > 0) {
    phys.pairSwapPulse = Math.max(0, phys.pairSwapPulse - dt * 4.6);
  }
  phys.pairSwapTimer = 0;
}

/** Instantly swap the two blocks of the hovering pair (mobile-friendly, zero wait). */
export function swapCurrentPair(): boolean {
  const piece = phys.curPiece;
  if (battle.phase !== 'PUZZLE' || !piece.partner || piece.kind === 'star_bomb') return false;
  {
    const prevKind = piece.kind;
    const prevSlot = piece.slotIdx;
    piece.kind = piece.partner.kind;
    piece.slotIdx = piece.partner.slotIdx;
    piece.partner.kind = prevKind;
    piece.partner.slotIdx = prevSlot;
    phys.pairSwapPulse = 1.0;
    bumpQuest('swap');
    notifyHudUpdate();
    SFX.click();
    return true;
  }
}

export interface PairCellSpec {
  col: number;
  kind: 'unit' | 'crash' | 'star_bomb';
  slotIdx: number;
  /** Offset in hover preview cells: dx in [-1..1], dy in [-1..1] */
  dx: number;
  dy: number;
  /** For vertical pairs in the same column, order=0 lands on the bottom row, order=1 stacks above it */
  stackOrder: 0 | 1;
}

/**
 * Resolves exact clamped column(s) for single or side-by-side 2-block paired pieces.
 */
export function resolvePairPlacement(rawCol: number, piece: QueuePiece): { baseCol: number; cells: PairCellSpec[] } {
  const base = Math.max(0, Math.min(COLS - 1, rawCol));
  if (!piece.partner) {
    return {
      baseCol: base,
      cells: [{ col: base, kind: piece.kind, slotIdx: piece.slotIdx, dx: 0, dy: 0, stackOrder: 0 }]
    };
  }
  const c1 = Math.min(COLS - 2, base);
  return {
    baseCol: c1,
    cells: [
      { col: c1, kind: piece.kind, slotIdx: piece.slotIdx, dx: 0, dy: 0, stackOrder: 0 },
      { col: c1 + 1, kind: piece.partner.kind, slotIdx: piece.partner.slotIdx, dx: 1, dy: 0, stackOrder: 0 }
    ]
  };
}

export function cellCenter(r: number, c: number): { x: number; y: number } {
  return {
    x: phys.gridX + c * phys.cellSize + phys.cellSize / 2,
    y: phys.gridY + r * phys.cellSize + phys.cellSize / 2
  };
}

export function spawnParticles(x: number, y: number, col: string, n = 12): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
    const spd = 65 + Math.random() * 140;
    phys.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 25,
      sz: 4 + Math.floor(Math.random() * 4),
      color: i % 3 === 0 ? '#f8f4ec' : i % 3 === 1 ? '#e6c67e' : col,
      life: 0.42 + Math.random() * 0.3,
      maxLife: 0.72
    });
  }
}

export function spawnShockwave(x: number, y: number, maxR: number, color = '#e6c67e', lw = 4): void {
  phys.shockwaves.push({ x, y, r: 6, maxR, color, lw, life: 0.28, maxLife: 0.28 });
}

export function spawnCanvasText(x: number, y: number, text: string, color = '#3d3347', size = 11, life = 1.9): void {
  // board banners (CHAIN / PRISM) replace their previous copy instead of stacking on top of it
  const banner = /^(CHAIN|PRISM) /.exec(text)?.[1];
  if (banner) phys.canvasTexts = phys.canvasTexts.filter(t => !t.text.startsWith(banner + ' '));
  phys.canvasTexts.push({
    x: Math.max(58, Math.min(phys.cw - 58, x)),
    y: Math.max(44, y),
    text,
    color,
    life,
    maxLife: life,
    size
  });
}

/** How fast the ULT gauge fills: the class, plus the Ice Mage's WINTER PULSE. */
const chargeMult = (): number => CLASSES[save.classId].chargeMult + (save.classId === 'frost' ? pulseBonus(artRank(save.skills, 'frost')) : 0);

export function getComboMult(): number {
  const c = battle.turnCombo;
  const base = c <= 1 ? 1.0 : c === 2 ? 1.6 : c === 3 ? 2.4 : 2.4 + (c - 3) * 0.9;
  const clsBonus = c >= 2 ? (c - 1) * (save.classId === 'striker' ? comboStep(artRank(save.skills, 'striker')) : CLASSES[save.classId].comboBonus) : 0;
  return base + clsBonus + prismBonus() + (battle.dashRush ? 0.35 : 0);
}

/** PRISM (PATCH 120): breaking 3 / 4 different block colours before the strike adds +0.5 / +1.0 to the combo. */
export function prismBonus(): number {
  return Math.max(0, battle.turnColors.length - 2) * 0.5;
}

export function triggerAppShake(heavy = false): void {
  const a = document.getElementById('app');
  if (!a) return;
  a.classList.remove('shake-px', 'shake-heavy');
  void a.offsetWidth;
  a.classList.add(heavy ? 'shake-heavy' : 'shake-px');
}

/** Split a label into graphemes (emoji with variation selectors stay whole). */
type Seg = { segment(t: string): Iterable<{ segment: string }> };
let cutter: Seg | null | undefined;
export function splitChars(text: string): string[] {
  if (/^[\x20-\x7e]*$/.test(text)) return text.split('');
  // Building a Segmenter costs a whole frame on a phone: one for the entire game (PATCH 236), never one per number.
  if (cutter === undefined) {
    const S = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => Seg }).Segmenter;
    cutter = S ? new S(undefined, { granularity: 'grapheme' }) : null;
  }
  return cutter ? Array.from(cutter.segment(text), x => x.segment) : Array.from(text);
}
/** Stagger between characters of a battle number / label: 40 ms, the whole label in at most ~0.36 s. */
export function charStagger(n: number): number { return n > 1 ? Math.min(130, 1000 / (n - 1)) : 0; } // PATCH 112/115: slower, user
/** User rule (PATCH 107): every battle number / label appears ONE CHARACTER AT A TIME, left to right (biggest
 *  digit first), each dropping in a few pixel steps and bouncing once (.fd-ch keyframes in theme.css). */
export function fillDropChars(el: HTMLElement, text: string, whole = 0, variant = ''): void {
  el.textContent = '';
  const chars = splitChars(text), st = whole ? whole / chars.length : charStagger(chars.length);
  chars.forEach((ch, i) => {
    const art = variant ? pixelLetter(ch, variant) : null, sp = art ?? document.createElement('span');
    sp.className = i === chars.length - 1 ? 'fd-ch fd-last' : 'fd-ch';
    if (!art) sp.textContent = ch === ' ' ? '\u00a0' : ch;
    const d = `${Math.round(i * st)}ms`;
    sp.style.animationDelay = `${d}, ${d}`;
    el.appendChild(sp);
  });
}

/** Texts on the stage right now, in px of the stage: a new one looks for a place where it covers none of them. */
let floats: { x: number; y: number; w: number; h: number; t: number }[] = [];
/** Centred over the fighter's head; when another text is still there, the row above it, then below, then beside it. Left and top in px. */
function freeSpot(layer: HTMLElement, el: HTMLElement, onBoss: boolean): [number, number] {
  const W = layer.clientWidth || 366, H = layer.clientHeight || 158, now = performance.now(), w = el.offsetWidth, h = el.offsetHeight;
  const head = headSpot(onBoss ? 'bBossCanvas' : 'bPlayerCanvas', layer) ?? { x: onBoss ? 0.82 : 0.2, y: 0.35 };
  floats = floats.filter(f => now - f.t < 1700);
  const covered = (x: number, y: number): number => floats.reduce((n, f) => { // everything climbs about 9 px a second
    const fy = f.y - (now - f.t) * 0.009;
    return n + Math.max(0, Math.min(x + w, f.x + f.w) - Math.max(x, f.x)) * Math.max(0, Math.min(y + h, fy + f.h) - Math.max(y, fy));
  }, 0);
  const inX = (x: number): number => Math.max(4, Math.min(W - w - 4, x)), inY = (y: number): number => Math.max(16, Math.min(H - h - 4, y)); // room to climb
  const x0 = inX(head.x * W - w / 2), y0 = inY(head.y * H - h - 5), side = onBoss ? -1 : 1;
  let best: [number, number] = [x0, y0], cost = Infinity;
  for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]]) {
    const x = inX(x0 + dx * side * (w / 2 + 44)), y = inY(y0 + dy * (h + 1)), c = covered(x, y);
    if (c < cost) { best = [x, y]; cost = c; }
    if (!c) break;
  }
  floats.push({ x: best[0], y: best[1], w, h, t: now });
  return best;
}
/** Called as a fight opens, while both stand still. */
export function measureHeads(): void {
  const layer = document.getElementById('battleFxLayer');
  floats = [];
  if (layer) for (const id of ['bBossCanvas', 'bPlayerCanvas']) headSpot(id, layer, true);
}
export function spawnFloat(text: string, onBoss: boolean, variant = 'dmg-normal'): void {
  const layer = document.getElementById('battleFxLayer');
  if (!layer) return;
  // the same name twice in a row (two skills from one clear) is one name with a count
  if (variant.includes('skill-name')) {
    const same = [...layer.querySelectorAll<HTMLElement>('.skill-name')].find(e => e.dataset.say === text + onBoss && performance.now() - Number(e.dataset.t) < 1200);
    if (same) {
      const n = Number(same.dataset.n || 1) + 1, tag = same.querySelector('.say-n') || same.appendChild(Object.assign(document.createElement('b'), { className: 'say-n' }));
      same.dataset.n = String(n);
      fillDropChars(tag as HTMLElement, ` x${n}`, 1, variant);
      same.style.left = `${Math.max(4, Math.min(same.offsetLeft, layer.clientWidth - same.offsetWidth - 4))}px`;
      return;
    }
  }
  if (/[a-z]{2}/i.test(text) || !/\d/.test(text)) variant += ' word'; // only numbers are big
  const el = document.createElement('div');
  el.dataset.say = text + onBoss;
  el.dataset.t = String(performance.now());
  el.className = `float-dmg ${variant}`;
  el.style.setProperty('--px', `${textSize(variant)}px`);
  fillDropChars(el, text, variant.includes('skill-name') ? 170 : 0, variant); // a move's name is read before the move comes out
  layer.appendChild(el);
  const [x, y] = freeSpot(layer, el, onBoss);
  el.style.left = `${Math.round(x)}px`;
  // an emoji turns into a pixel icon of another width a moment later: centre once more
  if (/[^\x20-\x7e]/.test(text)) { const w = el.offsetWidth; requestAnimationFrame(() => { const d = el.offsetWidth - w; if (d) el.style.left = `${Math.round(Math.max(4, Math.min(layer.clientWidth - w - d - 4, x - d / 2)))}px`; }); }
  el.style.top = `${Math.round(y)}px`;
  setTimeout(() => el.remove(), variant.startsWith('dmg-crit') ? 2700 : 2350);
}

export function canvasToAppPt(cx: number, cy: number): { x: number; y: number } {
  const appEl = document.getElementById('app');
  const canvas = getGameCanvas();
  if (!appEl || !canvas) return { x: cx, y: cy };
  const appRect = appEl.getBoundingClientRect();
  const cRect = canvas.getBoundingClientRect();
  return {
    x: (cRect.left - appRect.left) + (cx / phys.cw) * cRect.width,
    y: (cRect.top - appRect.top) + (cy / phys.ch) * cRect.height
  };
}

function pulseHudEl(el: HTMLElement | null): void {
  if (!el || el.classList.contains('fighter-slot')) return; // never scale a fighter's pixel art
  el.classList.remove('hud-pulse', 'hud-boing');
  el.classList.toggle('wide', el.offsetWidth > 90); // a long gauge only nods: at full swing it covered its neighbours
  void el.offsetWidth;
  el.classList.add('hud-boing');
  setTimeout(() => el.classList.remove('hud-boing'), 540);
}

export function spawnFlyOrb(
  cx: number,
  cy: number,
  targetId: string,
  bgColor: string,
  _borderColor: string,
  label: string,
  pitch = 660,
  delayMs = 0
): void {
  const targetEl = document.getElementById(targetId);
  const layer = document.getElementById('flyFxLayer');
  const appEl = document.getElementById('app');
  if (!targetEl || !layer || !appEl) return;

  const start = canvasToAppPt(cx, cy);
  const appRect = appEl.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const endX = (tRect.left - appRect.left) + tRect.width * 0.5;
  const endY = (tRect.top - appRect.top) + tRect.height * 0.5;

  setTimeout(() => {
    // Phase 1: BIG, bold color-coded pop number right where the block burst!
    const numEl = document.createElement('div');
    numEl.className = 'burst-pop-num';
    numEl.style.color = bgColor;
    fillDropChars(numEl, label);
    layer.appendChild(numEl);

    const nCh = splitChars(label).length;
    const popHoldMs = Math.max(340, Math.round((nCh - 1) * charStagger(nCh)) + 420); // let every digit land first
    const dissolveMs = 150;
    const tPop = performance.now();
    let sparksSpawned = false;

    function animPop(now: number): void {
      const elap = now - tPop;
      if (elap < popHoldMs) {
        const p = elap / popHoldMs;
        // Elastic pop-in bounce (0.6 -> 1.38 -> 1.15)
        const sc = p < 0.38 ? 0.6 + (p / 0.38) * 0.78 : 1.38 - ((p - 0.38) / 0.62) * 0.22;
        const lift = p * 18;
        numEl.style.transform = `translate(${Math.round(start.x - 28)}px, ${Math.round(start.y - 14 - lift)}px) scale(${sc.toFixed(2)})`;
        numEl.style.opacity = '1';
        requestAnimationFrame(animPop);
        return;
      }
      if (!sparksSpawned) {
        sparksSpawned = true;
        spawnDissolvePixelStream(start.x, start.y - 18, endX, endY, bgColor, targetEl!, layer!, pitch);
      }
      const dp = Math.min(1, (elap - popHoldMs) / dissolveMs);
      numEl.style.transform = `translate(${Math.round(start.x - 28)}px, ${Math.round(start.y - 32 - dp * 8)}px) scale(${(1.16 + dp * 0.24).toFixed(2)})`;
      numEl.style.opacity = String((1 - dp).toFixed(2));
      if (dp < 1) {
        requestAnimationFrame(animPop);
      } else {
        numEl.remove();
      }
    }
    requestAnimationFrame(animPop);
  }, delayMs);
}

/**
 * Phase 2 & 3: Dissolves the burst number into 7 crisp colored pixel sparks
 * that scatter outward briefly, then stream into the stat tally & trigger elastic BOING!
 */
function spawnDissolvePixelStream(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  color: string,
  targetEl: HTMLElement,
  layer: HTMLElement,
  pitch: number
): void {
  const count = 7;
  let arrived = 0;

  for (let i = 0; i < count; i++) {
    const px = document.createElement('div');
    px.className = 'burst-px-spark';
    px.style.backgroundColor = color;
    px.style.boxShadow = `0 0 6px ${color}`;
    const sz = i % 2 === 0 ? 7 : 5;
    px.style.width = `${sz}px`;
    px.style.height = `${sz}px`;
    layer.appendChild(px);

    const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const burstR = 16 + Math.random() * 18;
    const midX = sx + Math.cos(ang) * burstR;
    const midY = sy + Math.sin(ang) * burstR;
    const ctrlX = (midX + ex) * 0.5 + (Math.random() - 0.5) * 65;
    const ctrlY = Math.min(midY, ey) - 36 - Math.random() * 26;
    const dur = 420 + i * 32;
    const t0 = performance.now();

    function stepSpark(now: number): void {
      const p = Math.min(1, (now - t0) / dur);
      let x: number;
      let y: number;
      if (p < 0.22) {
        const bp = p / 0.22;
        x = sx + (midX - sx) * bp;
        y = sy + (midY - sy) * bp;
      } else {
        const fp = (p - 0.22) / 0.78;
        const ease = fp * fp * (3 - 2 * fp);
        const inv = 1 - ease;
        x = inv * inv * midX + 2 * inv * ease * ctrlX + ease * ease * ex;
        y = inv * inv * midY + 2 * inv * ease * ctrlY + ease * ease * ey;
      }
      px.style.transform = `translate(${Math.round(x - sz * 0.5)}px, ${Math.round(y - sz * 0.5)}px)`;
      px.style.opacity = p > 0.88 ? ((1 - p) / 0.12).toFixed(2) : '1';

      if (p < 1) {
        requestAnimationFrame(stepSpark);
      } else {
        px.remove();
        arrived++;
        // Trigger elastic BOING on the first spark arriving AND a final snap on the last spark!
        if (arrived === 1) {
          pulseHudEl(targetEl);
          SFX.orbArrive();
        } else if (arrived === count) {
          pulseHudEl(targetEl);
        }
      }
    }
    requestAnimationFrame(stepSpark);
  }
}

/**
 * Finds fused Street-Fighter-Puzzle blocks on the grid:
 * Pass 1: 2x2+ Giant Power Blocks (x4, x6, x9...)
 * Pass 2: 1x2+ Vertical Towers & 2x1+ Horizontal Bars (x2, x3, x4...)
 */
export interface PowerBlock {
  r: number;
  c: number;
  w: number;
  h: number;
  slotIdx: number;
  isPower: boolean; // true for 2x2+, false for 1xN / Nx1 fused bar
}

export function findPowerBlocks(): {
  blocks: PowerBlock[];
  covered: Set<string>;
  powerCells: Set<string>;
  barCells: Set<string>;
} {
  const covered = new Set<string>();
  const powerCells = new Set<string>();
  const barCells = new Set<string>();
  const blocks: PowerBlock[] = [];
  const key = (r: number, c: number) => `${r},${c}`;

  const canFuse = (rr: number, cc: number, sl: number) => {
    if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || covered.has(key(rr, cc))) return false;
    const t = phys.grid[rr][cc];
    return !!t && t.kind === 'unit' && !t.cursed && t.slotIdx === sl && t.animY >= -4;
  };

  // Pass 1: Largest 2x2+ Giant Power Blocks first
  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      if (covered.has(key(r, c))) continue;
      const cell = phys.grid[r][c];
      if (!cell || cell.kind !== 'unit' || cell.cursed || cell.slotIdx === undefined || cell.animY < -4) continue;
      const sl = cell.slotIdx;

      if (canFuse(r, c + 1, sl) && canFuse(r + 1, c, sl) && canFuse(r + 1, c + 1, sl)) {
        let w = 2;
        let h = 2;
        while (c + w < COLS && Array.from({ length: h }, (_, dr) => canFuse(r + dr, c + w, sl)).every(Boolean)) {
          w++;
        }
        while (r + h < ROWS && Array.from({ length: w }, (_, dc) => canFuse(r + h, c + dc, sl)).every(Boolean)) {
          h++;
        }
        blocks.push({ r, c, w, h, slotIdx: sl, isPower: true });
        for (let dr = 0; dr < h; dr++) {
          for (let dc = 0; dc < w; dc++) {
            const k = key(r + dr, c + dc);
            covered.add(k);
            powerCells.add(k);
          }
        }
      }
    }
  }

  // Pass 2: Fused 1x2+ Vertical Stacks & 2x1+ Horizontal Bars
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (covered.has(key(r, c))) continue;
      const cell = phys.grid[r][c];
      if (!cell || cell.kind !== 'unit' || cell.cursed || cell.slotIdx === undefined || cell.animY < -4) continue;
      const sl = cell.slotIdx;

      let vLen = 1;
      while (canFuse(r + vLen, c, sl)) vLen++;
      let hLen = 1;
      while (canFuse(r, c + hLen, sl)) hLen++;

      if (vLen >= 2 || hLen >= 2) {
        if (vLen >= hLen) {
          blocks.push({ r, c, w: 1, h: vLen, slotIdx: sl, isPower: false });
          for (let dr = 0; dr < vLen; dr++) {
            const k = key(r + dr, c);
            covered.add(k);
            barCells.add(k);
          }
        } else {
          blocks.push({ r, c, w: hLen, h: 1, slotIdx: sl, isPower: false });
          for (let dc = 0; dc < hLen; dc++) {
            const k = key(r, c + dc);
            covered.add(k);
            barCells.add(k);
          }
        }
      }
    }
  }

  return { blocks, covered, powerCells, barCells };
}

/**
 * Drops all floating cells straight down cleanly (Domino Gravity!).
 * Returns true if any cell moved.
 */
export function applyGravity(): boolean {
  let moved = false;
  for (let c = 0; c < COLS; c++) {
    let writeR = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const cell = phys.grid[r][c];
      if (cell) {
        if(cell.kind==='enemy' && cell.enemyType && clearsOnLanding(cell.enemyType,writeR,ROWS)){
          phys.grid[r][c]=null;
          const pt=cellCenter(writeR,c);
          spawnParticles(pt.x,pt.y,'#72f8ff',14);
          spawnCanvasText(pt.x,pt.y-6,'LANDED','#72f8ff');
          bumpQuest('junk');
          moved=true;
          continue;
        }
        if (r !== writeR) {
          phys.grid[writeR][c] = cell;
          phys.grid[r][c] = null;
          cell.animY -= (writeR - r) * phys.cellSize;
          cell.animVy = Math.min(cell.animVy, 60); // Slow start, accelerates downward!
          moved = true;
        }
        writeR--;
      }
    }
  }
  return moved;
}

/**
 * Finds the first lowest empty row in column c, or -1 if full.
 */
export function getDropRow(col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (!phys.grid[r][col]) return r;
  }
  return -1;
}

/**
 * Spawns mandatory enemy obstacles on the board every turn!
 */
export function spawnTurnEnemyObstacles(_stageId: number, isOpening = false): void {
  const sObj = getActiveStageObj();
  const impacts: BoardImpact[] = [];
  if (sObj.opening) return; // the first fight of a new player: clean board
  const count = isOpening ? 2 : Math.max(1, sObj.iceDrops);

  for (let i = 0; i < count; i++) {
    if (!isOpening && sObj.zone >= 3 && Math.random() < 0.35) {
      const candidates: GridCell[] = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = phys.grid[r][c];
          if (cell && cell.kind === 'unit' && !cell.cursed) candidates.push(cell);
        }
      }
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (!battle.pvpOpponent) {
          const r = phys.grid.findIndex(row => row.includes(pick));
          impacts.push({...cellCenter(r,phys.grid[r].indexOf(pick)),kind:'curse'});
        }
        pick.cursed = true;
        pick.impactT = 0.85;
        pick.tiltDir = Math.random() < 0.5 ? -1 : 1;
        SFX.bossHazard();
        emitTutorialEvent('obstacle_curse');
        continue;
      }
    }

    const openCols: number[] = [];
    for (let c = 0; c < COLS; c++) {
      if (!phys.grid[0][c] && !phys.lockedCols[c]) openCols.push(c);
    }
    if (!openCols.length) break;
    const col = openCols[Math.floor(Math.random() * openCols.length)];
    const row = getDropRow(col);
    if (row < 0) continue;

    const roll = Math.random();
    let enemyType: 'ice' | 'bomb' | 'armor' = 'ice';
    const sig = sObj.hazards ?? sObj.trial?.hazards ?? MONSTER_HAZARDS[sObj.type];
    if (sig && !isOpening && Math.random() < 0.7) {
      enemyType = sig.regular; // PATCH 121: each enemy mostly drops its own obstacle kind
    } else if (sObj.zone === 1) {
      enemyType = roll < 0.6 ? 'ice' : 'bomb';
    } else if (sObj.zone === 2) {
      enemyType = roll < 0.38 ? 'ice' : roll < 0.72 ? 'bomb' : 'armor';
    } else {
      enemyType = roll < 0.25 ? 'ice' : roll < 0.6 ? 'bomb' : 'armor';
    }

    phys.grid[row][col] = {
      id: phys.nextUid++,
      kind: 'enemy',
      enemyType,
      ...obstacleStats(enemyType),
      animY: -(row + 1.5) * phys.cellSize,
      animVy: 55,
      impactT: 0,
      tiltDir: Math.random() < 0.5 ? -1 : 1
    };
    if (!isOpening) {
      if (!battle.pvpOpponent) impacts.push({...cellCenter(row,col),kind:enemyType,cell:phys.grid[row][col]!});
      if (enemyType === 'bomb') emitTutorialEvent('obstacle_bomb');
      else if (enemyType === 'armor') emitTutorialEvent('obstacle_armor');
    }
  }
  boardCast(sObj,impacts);
}

const VINES_PER_ROOT = 4;

/** Colour a new mould asks for: one the deck actually carries, so it is always solvable. */
export function mouldColor(): UnitColorGroup {
  const pool = save.deck.map((_, i) => getUnitColorGroup(getUnitById(getDeckUnitId(i))));
  return pool[Math.floor(Math.random() * pool.length)];
}

/** A cut root takes every creeper with it. Returns how many withered. */
function witherVines(): number {
  if (phys.grid.some(row => row.some(k => k?.kind === 'enemy' && k.enemyType === 'vineroot'))) return 0;
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = phys.grid[r][c];
    if (k?.kind === 'enemy' && k.enemyType === 'vine') {
      const pt = cellCenter(r, c);
      spawnParticles(pt.x, pt.y, '#a9d9bc', 8);
      phys.grid[r][c] = null;
      n++;
    }
  }
  return n;
}

/** Each enemy turn a root swallows one neighbouring unit block (never an empty cell, so the pile gets no taller). */
export function spreadVines(): void {
  let roots = 0, vines = 0;
  for (let r = 0; r < ROWS; r++) for (const k of phys.grid[r]) {
    if (k?.kind !== 'enemy') continue;
    // a fresh root rests one enemy turn, so it can be cut before it creeps; an Ice Block beside it stops it
    if (k.enemyType === 'vineroot') { if (k.timer) k.timer--; else if (!besideIce(phys.grid, r, phys.grid[r].indexOf(k))) roots++; }
    if (k.enemyType === 'vine') vines++;
  }
  let grow = Math.min(roots, roots * VINES_PER_ROOT - vines);
  if (grow <= 0) return;
  const next: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = phys.grid[r][c];
    if (k?.kind !== 'unit' || k.rim === 'ice' || k.shell === 'ice') continue;
    const touches = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => {
      const nb = phys.grid[r + dr]?.[c + dc];
      return nb?.kind === 'enemy' && (nb.enemyType === 'vine' || nb.enemyType === 'vineroot');
    });
    if (touches) next.push([r, c]);
  }
  while (grow > 0 && next.length) {
    const [r, c] = next.splice(Math.floor(Math.random() * next.length), 1)[0];
    phys.grid[r][c] = { id: phys.nextUid++, kind: 'enemy', enemyType: 'vine', ...obstacleStats('vine'), animY: 0, animVy: 0, impactT: 0.85, tiltDir: 1 };
    const pt = cellCenter(r, c);
    spawnParticles(pt.x, pt.y, '#76b08c', 10);
    grow--;
  }
}

/** Junk that changes every enemy turn. Beside an Ice Block it stands still. */
const AGES: string[] = ['lantern', 'snowball', 'gear', 'ingot'];
function frozenJunk(x: number, y: number): void {
  spawnCanvasText(x, y, 'FROZEN', '#2f78b8', 12);
}
/** Snowballs grow, loose gears tighten, ingots cool. Returns how many lanterns are shining for the enemy. */
export function ageObstacles(): number {
  let lit = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = phys.grid[r][c];
    if (k?.kind !== 'enemy') continue;
    const pt = cellCenter(r, c);
    if (k.enemyType && AGES.includes(k.enemyType) && besideIce(phys.grid, r, c)) { frozenJunk(pt.x, pt.y); continue; }
    if (k.enemyType === 'lantern') {
      if (k.timer) { k.timer--; continue; }
      lit++;
      k.impactT = 0.6;
      spawnParticles(pt.x, pt.y, '#ff7ab8', 12);
      continue;
    }
    const before = k.hp;
    age(k);
    if (k.hp === before) continue;
    k.impactT = 0.85;
    if (k.enemyType === 'snowball') {
      spawnParticles(pt.x, pt.y, '#8cd2ff', 10);
      spawnCanvasText(pt.x, pt.y, k.hp === SNOWBALL_MAX ? 'MAX' : 'GROWS', '#2f78b8', 13);
    } else if (k.enemyType === 'ingot') {
      SFX.land('armor', 1);
      spawnParticles(pt.x, pt.y, '#8a88a4', 12);
      spawnCanvasText(pt.x, pt.y, 'COOLED', '#5c5876', 13);
    } else SFX.land('armor', 0.5);
  }
  return lit;
}

/** Gears hold each other in place: once every gear on the board is loose, they all burst together. */
export function releaseGears(): void {
  const gears: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = phys.grid[r][c];
    if (k?.kind !== 'enemy' || k.enemyType !== 'gear') continue;
    if ((k.hp ?? 2) > 1) return;
    gears.push([r, c]);
  }
  if (!gears.length) return;
  bumpQuest('new_block');
  for (const [r, c] of gears) {
    const pt = cellCenter(r, c);
    phys.grid[r][c] = null;
    bumpQuest('junk');
    spawnParticles(pt.x, pt.y, '#ffb72f', 18);
    spawnShockwave(pt.x, pt.y, phys.cellSize * 1.2, '#ffb72f', 4);
  }
  const dmg = gears.length * (30 + battle.playerAtk), coins = gears.length * 10;
  battle.turnDmg += dmg;
  save.coins += coins;
  battle.bossAtb = Math.max(0, battle.bossAtb - 25);
  SFX.boom();
  const [r, c] = gears[0], pt = cellCenter(r, c);
  spawnCanvasText(pt.x, pt.y, 'GEARS BROKEN!', '#b8741c', 15, 1.3);
  spawnFlyOrb(pt.x, pt.y, 'bTurnDmgWrap', '#ffb72f', '#b8741c', `⚔ +${dealt(dmg)}`, 820, 30);
}

/**
 * Ticks down Timer Bombs at end of player turn; bombs hitting 0 explode on player!
 */
export function tickEnemyBombTimers(): number {
  let bombDmg = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (cell && cell.kind === 'enemy' && cell.enemyType === 'bomb' && cell.timer !== undefined) {
        if (besideIce(phys.grid, r, c)) { const pt = cellCenter(r, c); frozenJunk(pt.x, pt.y); continue; }
        cell.timer--;
        if (cell.timer <= 0) {
          const pt = cellCenter(r, c);
          spawnParticles(pt.x, pt.y, '#cf7278', 18);
          spawnShockwave(pt.x, pt.y, phys.cellSize * 1.6, '#cf7278', 4);
          spawnCanvasText(pt.x, pt.y, '💣 -18', '#b53a46');
          phys.grid[r][c] = null;
          bombDmg += 18;
        }
      }
    }
  }
  if (bombDmg > 0) {
    SFX.boom();
    triggerAppShake(true);
    spawnStageSplatter('hero', 2);
    applyGravity();
  }
  return bombDmg;
}

/** One blast reaches the cell: junk takes a hit, a cursed unit is freed. */
export function hitObstacle(nr: number, nc: number, isHeavyBlast: boolean, blastColor?: UnitColorGroup): void {
  const neighbor = phys.grid[nr][nc];
  if (!neighbor) return;
  const pt = cellCenter(nr, nc);

  if (neighbor.kind === 'unit' && neighbor.cursed) {
    // Free cursed unit & grant Overcharge!
    neighbor.cursed = false;
    neighbor.overcharged = true;
    SFX.heal();
    spawnParticles(pt.x, pt.y, '#dfb96e', 12);
    spawnCanvasText(pt.x, pt.y - 6, '✦ +50%', '#ba954a');
  } else if (neighbor.kind === 'enemy') {
    const hp=neighbor.hp ?? 1;
    neighbor.hp=remainingHp(neighbor.enemyType ?? 'ice',hp,isHeavyBlast,blastColor,neighbor.color);
    if(neighbor.hp===hp) return;
    if (neighbor.hp <= 0) {
      phys.grid[nr][nc] = null;
      bumpQuest('junk');
      if (neighbor.enemyType === 'mould') {
        const skAdd = Math.round(14 * chargeMult());
        battle.skillGauge = Math.min(100, battle.skillGauge + skAdd);
        save.coins += 12;
        bumpQuest('new_block');
        SFX.unitSkill('gold');
        spawnParticles(pt.x, pt.y, '#f7a8c4', 16);
        spawnCanvasText(pt.x, pt.y, '🪙 +12', '#ba954a');
      } else if (neighbor.enemyType === 'vineroot') {
        const n = witherVines();
        bumpQuest('new_block');
        battle.turnShield += 10 + n * 6;
        SFX.shield();
        spawnParticles(pt.x, pt.y, '#76b08c', 18);
        spawnCanvasText(pt.x, pt.y, `ROOT CUT +${10 + n * 6}`, '#467d5e');
      } else if (neighbor.enemyType === 'snowball') {
        const sh = 8 + hp * 8;
        battle.turnShield += sh;
        bumpQuest('new_block');
        SFX.shield();
        spawnParticles(pt.x, pt.y, '#8cd2ff', 10 + hp * 6);
        spawnFlyOrb(pt.x, pt.y, 'bTurnShieldWrap', '#8cd2ff', '#2f78b8', `🛡 +${sh}`, 720, 40);
      } else if (neighbor.enemyType === 'ingot') {
        // still hot: the forge fire turns on the enemy. Cooled: only scrap coins
        bumpQuest('new_block');
        if (neighbor.timer) {
          const dmg = 60 + Math.round(battle.playerAtk * 1.5);
          battle.turnDmg += dmg;
          SFX.bombDefuse();
          spawnParticles(pt.x, pt.y, '#ff8a2c', 22);
          spawnShockwave(pt.x, pt.y, phys.cellSize * 1.4, '#ff8a2c', 4);
          spawnFlyOrb(pt.x, pt.y, 'bTurnDmgWrap', '#ff8a2c', '#c4501c', `⚔ +${dealt(dmg)}`, 820, 30);
        } else {
          save.coins += 10;
          SFX.unitSkill('gold');
          spawnParticles(pt.x, pt.y, '#8a88a4', 14);
          spawnCanvasText(pt.x, pt.y, '🪙 +10', '#ba954a');
        }
      } else if (neighbor.enemyType === 'lantern') {
        const heal = Math.round(battle.playerMaxHp * 0.04);
        battle.turnHeal += heal;
        bumpQuest('new_block');
        SFX.heal();
        spawnParticles(pt.x, pt.y, '#ff7ab8', 20);
        spawnCanvasText(pt.x, pt.y, `♥ +${heal}`, '#c43c7c');
      } else if (neighbor.enemyType === 'ice') {
        battle.turnShield += 14;
        SFX.shield();
        spawnParticles(pt.x, pt.y, '#83a8c2', 14);
        spawnFlyOrb(pt.x, pt.y, 'bTurnShieldWrap', '#83a8c2', '#50799c', '🛡 +14', 720, 40);
      } else if (neighbor.enemyType === 'bomb') {
        const counterDmg = 45 + battle.playerAtk;
        battle.turnDmg += counterDmg;
        SFX.bombDefuse();
        spawnParticles(pt.x, pt.y, '#e07b67', 20);
        spawnShockwave(pt.x, pt.y, phys.cellSize * 1.5, '#dfb96e', 4);
        spawnCanvasText(pt.x, pt.y, `💥 +${dealt(counterDmg)}`, '#b55443');
        spawnFlyOrb(pt.x, pt.y, 'bTurnDmgWrap', '#e07b67', '#b55443', `⚔ +${dealt(counterDmg)}`, 820, 30);
      } else if (neighbor.enemyType === 'armor') {
        save.coins += 18;
        const skAdd = Math.round(16 * chargeMult());
        battle.skillGauge = Math.min(100, battle.skillGauge + skAdd);
        SFX.unitSkill('gold');
        spawnParticles(pt.x, pt.y, '#a58fbc', 16);
        spawnCanvasText(pt.x, pt.y, '🪙 +18', '#ba954a');
        spawnFlyOrb(pt.x, pt.y, 'bSkillBarWrap', '#a58fbc', '#745e8c', `⚡ +${skAdd}%`, 790, 50);
      }
    } else {
      // Cracked armor slime!
      SFX.land('armor', 1.0);
      const gear = neighbor.enemyType === 'gear';
      neighbor.impactT = 0.7;
      spawnParticles(pt.x, pt.y, gear ? '#ffb72f' : neighbor.enemyType === 'snowball' ? '#8cd2ff' : '#b6a7cc', 8);
      spawnCanvasText(pt.x, pt.y, gear ? 'LOOSE!' : '💢', gear ? '#b8741c' : '#745e8c', gear ? 13 : undefined);
    }
  }
}

/**
 * Handles clearing/damaging enemy obstacles & cursed units adjacent to a detonation!
 */
function hitAdjacentObstacles(
  blastedCoords: [number, number][],
  isHeavyBlast: boolean,
  blastColor?: UnitColorGroup
): void {
  const checked = new Set<string>();
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [r, c] of blastedCoords) {
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      const k = `${nr},${nc}`;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || checked.has(k)) continue;
      checked.add(k);

      hitObstacle(nr, nc, isHeavyBlast, blastColor);
    }
  }
  releaseGears();
}

/**
 * Triggers a Star Bomb 3x3 Nova explosion!
 */
function explodeStarBomb(sr: number, sc: number): [number, number][] {
  const cleared: [number, number][] = [];
  const pt = cellCenter(sr, sc);
  SFX.iceShatter(4);
  SFX.boom();
  phys.hitStop = 0.06;
  phys.canvasShake = 11;
  triggerAppShake(true);
  spawnShockwave(pt.x, pt.y, phys.cellSize * 2.4, '#dfb96e', 6);
  spawnParticles(pt.x, pt.y, '#dfb96e', 26);
  spawnCanvasText(pt.x, pt.y - 8, '★ ★ ★', '#dfb96e');

  const novaUnitIds = new Set<string>();
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = sr + dr;
      const nc = sc + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      const cell = phys.grid[nr][nc];
      if (!cell) continue;
      const cpt = cellCenter(nr, nc);
      spawnParticles(cpt.x, cpt.y, '#e07b67', 8);
      if (cell.kind === 'unit' && cell.slotIdx !== undefined) {
        novaUnitIds.add(getDeckUnitId(cell.slotIdx));
      } else if (cell.kind === 'enemy' && cell.enemyType === 'bomb') {
        battle.turnDmg += 45;
      } else if (cell.kind === 'enemy' && cell.enemyType === 'ice') {
        battle.turnShield += 14;
      } else if (cell.kind === 'enemy' && cell.enemyType === 'armor') {
        save.coins += 18;
      }
      noteRim(cell, nr, nc);
      phys.grid[nr][nc] = null;
      cleared.push([nr, nc]);
    }
  }
  Array.from(novaUnitIds).slice(0, 2).forEach((uid, idx) => {
    setTimeout(() => SFX.unitCry(uid), idx * 95);
  });

  const novaDmg = cleared.length * 26 + battle.playerAtk * 2;
  battle.turnDmg += novaDmg;
  const appPt = canvasToAppPt(pt.x, pt.y);
  spawnPixelSplatter(appPt.x, appPt.y, 4);
  spawnGoreDebrisBurst(appPt.x, appPt.y, Math.max(4, cleared.length));
  spawnStageSplatter('boss', 2);
  spawnFlyOrb(pt.x, pt.y, 'bTurnDmgWrap', '#dfb96e', '#ad8942', `★ +${dealt(novaDmg)}`, 860, 0);
  return cleared;
}

/**
 * Scans the board for ANY triggered Crash Orb or Star Bomb detonation.
 * Executes one ripple-outward ice-shatter wave from the impact point, then returns true if something exploded!
 */
async function executeOneDetonationWave(): Promise<boolean> {
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const { powerCells, barCells } = findPowerBlocks();
  const colorOfSlot = (sl: number) => getUnitColorGroup(getUnitById(getDeckUnitId(sl)));

  // 1) Look for any Crash Orb touching a matching-COLOR unlocked unit (or matching-COLOR Crash Orb)
  let trigger: { r: number; c: number; slotIdx: number; colorGroup: ReturnType<typeof getUnitColorGroup> } | null = null;
  for (let r = ROWS - 1; r >= 0 && !trigger; r--) {
    for (let c = 0; c < COLS && !trigger; c++) {
      const cell = phys.grid[r][c];
      if (!cell || cell.kind !== 'crash' || cell.slotIdx === undefined) continue;
      const cg = colorOfSlot(cell.slotIdx);
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        const nb = phys.grid[nr][nc];
        if (
          nb &&
          ((nb.kind === 'unit' && !nb.cursed && nb.slotIdx !== undefined && colorOfSlot(nb.slotIdx) === cg) ||
            (nb.kind === 'crash' && nb.slotIdx !== undefined && colorOfSlot(nb.slotIdx) === cg) ||
            nb.kind === 'star_bomb')
        ) {
          trigger = { r, c, slotIdx: cell.slotIdx, colorGroup: cg };
          break;
        }
      }
    }
  }

  // 2) If no Crash Orb triggered, check if a Star Bomb is touching another Star Bomb or was just dropped onto a unit
  if (!trigger) {
    for (let r = ROWS - 1; r >= 0; r--) {
      for (let c = 0; c < COLS; c++) {
        const cell = phys.grid[r][c];
        if (cell && cell.kind === 'star_bomb') {
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            const nb = phys.grid[nr][nc];
            if (nb && (nb.kind === 'crash' || nb.kind === 'star_bomb')) {
              battle.turnCombo++;
              const cleared = explodeStarBomb(r, c);
              hitAdjacentObstacles(cleared, true);
              notifyHudUpdate();
              await flushRims();
              return true;
            }
          }
        }
      }
    }
    return false;
  }

  // Flood-fill connected cluster of ALL matching-COLOR unlocked units + crash orbs!
  const cluster: [number, number][] = [];
  const clusterUnitIds = new Set<string>();
  const visited = new Set<string>();
  const queue: [number, number][] = [[trigger.r, trigger.c]];
  visited.add(`${trigger.r},${trigger.c}`);
  let powerCellCount = 0;
  let barCellCount = 0;
  let overchargedCount = 0;
  let unitCells = 0;
  const adjacentStarBombs: [number, number][] = [];

  while (queue.length > 0) {
    const [cr, cc] = queue.shift()!;
    const cell = phys.grid[cr][cc];
    if (!cell) continue;
    cluster.push([cr, cc]);
    if (cell.kind === 'unit' && cell.slotIdx !== undefined) {
      clusterUnitIds.add(getDeckUnitId(cell.slotIdx));
      unitCells++;
    }
    const kCell = `${cr},${cc}`;
    if (powerCells.has(kCell)) powerCellCount++;
    else if (barCells.has(kCell)) barCellCount++;
    if (cell.overcharged) overchargedCount++;

    for (const [dr, dc] of dirs) {
      const nr = cr + dr;
      const nc = cc + dc;
      const k = `${nr},${nc}`;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || visited.has(k)) continue;
      const nb = phys.grid[nr][nc];
      if (!nb) continue;
      if (
        (nb.kind === 'unit' && !nb.cursed && nb.slotIdx !== undefined && colorOfSlot(nb.slotIdx) === trigger.colorGroup) ||
        (nb.kind === 'crash' && nb.slotIdx !== undefined && colorOfSlot(nb.slotIdx) === trigger.colorGroup)
      ) {
        visited.add(k);
        queue.push([nr, nc]);
      } else if (nb.kind === 'star_bomb') {
        visited.add(k);
        adjacentStarBombs.push([nr, nc]);
      }
    }
  }

  battle.turnCombo++;
  if (!save.questStats) save.questStats = { wins: 0, combos: 0 };
  save.questStats.combos++;
  const chain = battle.turnCombo;
  const unitId = getDeckUnitId(trigger.slotIdx);
  const unit = getUnitById(unitId);
  const unitLv = save.unitLevels[unitId] || 1;
  const isGiant = powerCellCount >= 4 || cluster.length >= 4;
  // PATCH 120: CHAIN = clears in the cascade of one drop; PURE = the whole group is ONE unit (3+ blocks).
  battle.dropChain++;
  const dropChain = battle.dropChain;
  const isPure = clusterUnitIds.size === 1 && unitCells >= 3;
  const effMult = (isPure ? 1.5 : 1) * (1 + 0.3 * (dropChain - 1));
  const clearColor = getUnitColorGroup(unit);
  const prismBefore = battle.turnColors.length;
  if (!battle.turnColors.includes(clearColor)) battle.turnColors.push(clearColor);

  // Group cells into concentric Manhattan distance rings from the Crash Orb impact point [trigger.r, trigger.c]
  const ringMap = new Map<number, [number, number][]>();
  let avgX = 0;
  let avgY = 0;
  for (const [r, c] of cluster) {
    const pt = cellCenter(r, c);
    avgX += pt.x;
    avgY += pt.y;
    const dist = Math.abs(r - trigger.r) + Math.abs(c - trigger.c);
    let ring = ringMap.get(dist);
    if (!ring) {
      ring = [];
      ringMap.set(dist, ring);
    }
    ring.push([r, c]);
  }
  avgX /= cluster.length;
  avgY /= cluster.length;

  const sortedDists = Array.from(ringMap.keys()).sort((a, b) => a - b);
  const impactPt = cellCenter(trigger.r, trigger.c);
  // Epic ripple-outward ice-shatter explosion starting from the exact impact point!
  const ringDelayMs = sortedDists.length > 5 ? 56 : 74;
  // Anticipation: short freeze + white flash at the impact point so the eye lands on the blast first
  phys.hitStop = isGiant || chain >= 2 ? 0.07 : 0.05;
  phys.flash = 1;
  phys.flashRect = { x: impactPt.x, y: impactPt.y, r: phys.cellSize * (2.2 + Math.min(3, cluster.length * 0.35)) };
  spawnShockwave(impactPt.x, impactPt.y, phys.cellSize * (1.4 + cluster.length * 0.22), '#e8f5ff', isGiant ? 6 : 4);

  // Expressive creature/character burst cries as the shattering wave starts!
  const cryList = clusterUnitIds.size > 0 ? Array.from(clusterUnitIds) : [unitId];
  cryList.slice(0, 2).forEach((uid, idx) => {
    setTimeout(() => SFX.unitCry(uid), idx * 95);
  });

  // evolved units leap out of their blocks (PATCH 287)
  const grown = cryList.filter(id => isEvolved(save, id)).slice(0, 2); // their own burst replaces the plain rings of light
  grown.forEach((id, nth, all) => evoBurst?.(id, avgX - ((all.length - 1) * phys.cellSize) / 2, avgY, cluster.length, nth));

  for (let ringIdx = 0; ringIdx < sortedDists.length; ringIdx++) {
    const ringCells = ringMap.get(sortedDists[ringIdx])!;
    if (ringIdx) SFX.ring(ringIdx, chain); else SFX.merge(Math.min(6, cluster.length), chain);
    phys.canvasShake = Math.min(12, 2.8 + ringIdx * 1.1 + cluster.length * 0.9 + chain * 1.4);

    for (const [r, c] of ringCells) {
      noteRim(phys.grid[r][c], r, c);
      phys.grid[r][c] = null;
      const pt = cellCenter(r, c);
      spawnParticles(pt.x, pt.y, '#d6eeff', 6); // Crystalline ice shards
      spawnParticles(pt.x, pt.y, unit.bg, 7);   // Unit color shards
      if (!grown.length) spawnShockwave(pt.x, pt.y, phys.cellSize * 0.95, ringIdx === 0 ? '#dfb96e' : '#bfe3ff', 3);
    }

    if (ringIdx < sortedDists.length - 1) {
      await sleep(ringDelayMs);
    }
  }

  // Grand finale shockwave when a large fused block finishes shattering
  if ((isGiant || chain >= 2) && !grown.length) {
    spawnShockwave(avgX, avgY, phys.cellSize * (1.6 + cluster.length * 0.25), '#dfb96e', 6);
  }

  if (dropChain >= 2) {
    // centred banner over the board so it never piles onto the damage numbers at the group
    spawnCanvasText(phys.gridX + phys.cellSize * COLS / 2, phys.gridY + phys.cellSize * 2.4, `CHAIN x${dropChain}!!`, '#b53a46', 18, 1.7);
  }
  if (isPure) spawnCanvasText(avgX, avgY + 26, 'PURE!', '#3f7fae', 14, 1.5);
  if (dropChain === 2) bumpQuest('chain');
  if (isPure) bumpQuest('pure');
  if (battle.turnColors.length >= 3 && prismBefore < 3) bumpQuest('prism');
  if (battle.turnColors.length >= 3 && battle.turnColors.length > prismBefore) {
    spawnCanvasText(phys.gridX + phys.cellSize * COLS / 2, phys.gridY + phys.cellSize * 1.2, `PRISM x${battle.turnColors.length} +${prismBonus().toFixed(1)}`, '#9a5cc6', 15, 1.8);
  }
  if (chain >= 2 && dropChain < 2) {
    spawnCanvasText(avgX, avgY - 12, `x${chain}!!`, '#b53a46');
  } else if (isGiant && dropChain < 2) {
    spawnCanvasText(avgX, avgY - 10, `x${cluster.length}!`, '#ba954a');
  }

  // Damage scaling: Unit Power * Bond Bonus * Forge LV.8 Masterwork * cluster size * Power Block / Overcharge!
  // what the unit learned on the farm (PATCH 280); never against another player
  const farm = battle.pvpOpponent || battle.liveDuel ? undefined : save.farm, evo = farm ? evoMult(save, unitId) : 1, talent = careMult(farm, unitId, 'talent') * evo;
  const bondMult = getBondPowerMult(save.unitBonds?.[unitId] || 0) * careMult(farm, unitId, 'power') * evo * (1 + farmHelp(farm).dmg / 100);
  const forgeMasterMult = (save.facilities?.forge || 0) >= 8 ? 1.15 : 1.0;
  const rankEffectMult = 1 + getUnitRankInfo(unitLv).effectBonusPct / 100;
  const powerMult = 1 + powerCellCount * 0.22 + barCellCount * 0.1 + overchargedCount * 0.5;
  let dmg = Math.round((getUnitPower(unit, unitLv) * bondMult * forgeMasterMult * cluster.length * 0.72 * powerMult) * (isPure ? 1.5 : 1)) + battle.playerAtk;
  let extraSkill = 0;

  // Apply unit's unique RPG skill scaled by cluster size & Unit Rank (with bespoke SFX per skill!)
  SFX.unitSkill(unit.effectType);
  const scaleFactor = Math.min(2.8, (0.8 + cluster.length * 0.25) * rankEffectMult) * effMult * talent;
  switch (unit.effectType) {
    case 'gold': {
      const goldGain = Math.round((unit.effectValue + (unitLv - 1) * 2) * scaleFactor);
      save.coins += goldGain;
      spawnCanvasText(avgX, avgY + 12, `🪙 +${goldGain}`, '#ba954a');
      break;
    }
    case 'heal': {
      const pct = ((unit.effectValue + (unitLv - 1) * 0.5) * scaleFactor) / 100;
      const hAmt = Math.round(battle.playerMaxHp * pct * (1 + passiveValue('healamp') / 100));
      battle.turnHeal += hAmt;
      spawnFlyOrb(avgX, avgY, 'bTurnHealWrap', '#72b38e', '#4d8565', `♥ +${hAmt}`, 760, 60);
      break;
    }
    case 'crit': {
      const critGain = Math.round((unit.effectValue + (unitLv - 1) * 1.5) * scaleFactor);
      dmg = Math.round(dmg * 1.25);
      battle.turnCritBonus += critGain;
      spawnFlyOrb(avgX, avgY, 'bTurnDmgWrap', '#e6c67e', '#ba954a', `✦ +${critGain}%`, 840, 70);
      break;
    }
    case 'freeze': {
      battle.bossFrozen = true;
      battle.bossFreezeTimer = Math.max(battle.bossFreezeTimer, 4.5 * talent);
      battle.bossChillTimer = Math.max(battle.bossChillTimer, 5.0);
      spawnFlyOrb(avgX, avgY, 'bBossWrap', '#75a7cc', '#4d7b9e', '❄', 620, 80);
      break;
    }
    case 'shield': {
      const shGain = Math.round((unit.effectValue + (unitLv - 1) * 3) * scaleFactor);
      battle.turnShield += shGain;
      spawnFlyOrb(avgX, avgY, 'bTurnShieldWrap', '#75a7cc', '#4d7b9e', `🛡 +${shGain}`, 700, 60);
      break;
    }
    case 'skill': {
      extraSkill += Math.round(unit.effectValue * scaleFactor);
      break;
    }
    case 'burst': {
      dmg = Math.round(dmg * (unit.effectValue / 100) * talent);
      break;
    }
  }

  const skillGain = Math.round((8 + cluster.length * 4 + extraSkill) * chargeMult() * effMult * careMult(farm, unitId, 'spirit'));
  battle.turnDmg += dmg;
  battle.skillGauge = Math.min(100, battle.skillGauge + skillGain);
  // Normal attack charge: class color counts 1 per block, other colors 1/3. Speed stat, Haste and Slow scale it.
  {
    const cls = CLASSES[save.classId];
    const spdMult = Math.max(0.6, Math.min(2, battle.playerSpd / 14));
    const timeMult = (battle.playerHasteTimer > 0 ? 1.35 : 1) * (battle.playerSlowTimer > 0 ? 0.65 : 1);
    const per = getUnitColorGroup(unit) === cls.atkColor ? 1 : 1 / 3;
    battle.atkCharge += cluster.length * per * spdMult * timeMult;
    battle.playerAtb = Math.min(100, (battle.atkCharge / cls.atkNeed) * 100);
    blocksBrokenHook?.(getUnitColorGroup(unit), cluster.length);
    brokenCells?.(cluster.map(([r, c]) => ({ r, c, group: getUnitColorGroup(unit) })), false);
  }

  // Viscous pixel blood splatter + flying bone/meat debris on crash impact!
  // Big readable damage number FIRST, then gore/blood a beat later so nothing hides it
  spawnCanvasText(avgX, avgY - 26, `-${dmg}`, '#e8604c', isGiant || chain >= 2 ? 18 : 15, 1.1);
  const appPt = canvasToAppPt(avgX, avgY);
  const goreIntensity = Math.min(4, 1 + Math.floor(cluster.length / 2) + (chain >= 2 ? 1 : 0));
  const goreCount = cluster.length;
  const goreBig = isGiant || chain >= 2;
  const goreChain = chain;
  window.setTimeout(() => {
    spawnPixelSplatter(appPt.x, appPt.y, goreIntensity);
    spawnGoreDebrisBurst(appPt.x, appPt.y, goreCount);
    if (goreBig) spawnStageSplatter('boss', Math.min(3, goreChain));
  }, 190);

  spawnFlyOrb(avgX, avgY, 'bTurnDmgWrap', '#e07b67', '#b55443', `⚔ +${dealt(dmg)}`, 650, 0);
  spawnFlyOrb(avgX, avgY, 'bSkillBarWrap', '#a68bc4', '#745b91', `⚡ +${skillGain}%`, 790, 90);

  // Hit adjacent Enemy Obstacles & Cursed Locks!
  hitAdjacentObstacles(cluster, isGiant || chain >= 2, getUnitColorGroup(unit));

  // Trigger any adjacent Star Bombs in a chain reaction!
  for (const [sr, sc] of adjacentStarBombs) {
    if (phys.grid[sr][sc]) {
      const extra = explodeStarBomb(sr, sc);
      hitAdjacentObstacles(extra, true);
    }
  }

  // Reward BIG clusters (5+ cells) or Chain x3+ by spawning a Special Rainbow Star Bomb!
  const bombLuck = cluster.length >= 3 && Math.random() * 100 < passiveValue('bomb');
  // quest perk Chain Star (PATCH 122): CHAIN x2 already makes a Star Bomb
  const chainStar = dropChain === 2 && hasPerk('chain_star');
  if ((cluster.length >= 5 || chain === 3 || bombLuck || chainStar) && adjacentStarBombs.length === 0 && !phys.grid[trigger.r][trigger.c]) {
    phys.grid[trigger.r][trigger.c] = {
      id: phys.nextUid++,
      kind: 'star_bomb',
      animY: -18,
      animVy: 40,
      impactT: 0.9,
      tiltDir: 1
    };
    spawnCanvasText(avgX, avgY + 14, '★', '#dfb96e');
  }

  // Cleric passive: heal 8% on Domino Chain x3+
  if (chain >= 3 && save.classId === 'cleric') {
    const hAmt = Math.round(battle.playerMaxHp * 0.08 * (1 + passiveValue('healamp') / 100));
    battle.turnHeal += hAmt;
    spawnFlyOrb(avgX, avgY, 'bTurnHealWrap', '#72b38e', '#4d8565', `♥ +${hAmt}`, 780, 140);
  }

  emitTutorialEvent('detonate');
  if (battle.skillGauge >= 100) emitTutorialEvent('skill_ready');
  notifyHudUpdate();
  await flushRims(); // rocks of Stone Blocks fall and crush before the stack comes down
  return true;
}

function hasFallingCells(): boolean {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (cell && (cell.animY < -0.5 || cell.thrownT)) return true;
    }
  }
  return false;
}

async function waitForFallToSettle(maxMs = 460): Promise<void> {
  const t0 = performance.now();
  while (hasFallingCells() && performance.now() - t0 < maxMs) {
    await sleep(16);
  }
}

/**
 * Drops the current piece into column `col` with slow-start, fast-end gravity + juicy impact bounce & Domino Cascade!
 */
export async function dropPieceInColumn(col: number): Promise<void> {
  if (!battle.active || battle.phase !== 'PUZZLE' || phys.dropCD > 0) return;
  battle.dropChain = 0;
  const piece = phys.curPiece;
  const { cells } = resolvePairPlacement(col, piece);
  if (cells.some(c => phys.lockedCols[c.col] > 0)) {
    SFX.deny();
    const pt = cellCenter(1, cells.find(c => phys.lockedCols[c.col] > 0)!.col);
    spawnCanvasText(pt.x, pt.y, 'SEALED!', '#7a5aa0', 13, 1.1);
    return;
  }

  // Pre-validate every cell has an open landing row
  const targets: { row: number; col: number; kind: 'unit' | 'crash' | 'star_bomb'; slotIdx: number }[] = [];
  const usedRowsByCol: Record<number, number> = {};
  for (const spec of cells) {
    const baseRow = usedRowsByCol[spec.col] !== undefined ? usedRowsByCol[spec.col] - 1 : getDropRow(spec.col);
    if (baseRow < 0) {
      SFX.deny();
      spawnCanvasText(phys.cw / 2, phys.gridY + 20, 'FULL!', '#b53a46');
      return;
    }
    usedRowsByCol[spec.col] = baseRow;
    targets.push({ row: baseRow, col: spec.col, kind: spec.kind, slotIdx: spec.slotIdx });
  }

  battle.phase = 'RESOLVING';
  phys.dropCD = 0.14;

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    const tiltDir = Math.random() < 0.5 ? -1 : 1;
    const startY = -(t.row + 1.15 + i * 0.15) * phys.cellSize;
    const newCell: GridCell =
      t.kind === 'star_bomb'
        ? { id: phys.nextUid++, kind: 'star_bomb', animY: startY, animVy: 55, impactT: 0, tiltDir }
        : { id: phys.nextUid++, kind: t.kind, slotIdx: t.slotIdx, animY: startY, animVy: 55, impactT: 0, tiltDir };
    phys.grid[t.row][t.col] = newCell;
  }
  SFX.drop();

  battle.dropsUsed++;
  phys.pairSwapTimer = 0;
  phys.pairSwapPulse = 0;
  phys.curPiece = phys.nxtPiece;
  phys.nxtPiece = generateNextPiece(true);
  emitTutorialEvent('drop');
  notifyHudUpdate();

  await waitForFallToSettle(460);
  await sleep(75);

  // Check Power Block fusion for all landed unit cells (deduplicated per fused block)
  const { blocks } = findPowerBlocks();
  const seenBlocks = new Set<string>();
  let anyFused = false;
  for (const t of targets) {
    if (t.kind !== 'unit' || !phys.grid[t.row][t.col]) continue;
    const joined = blocks.find(
      b => t.row >= b.r && t.row < b.r + b.h && t.col >= b.c && t.col < b.c + b.w
    );
    if (!joined) continue;
    const key = `${joined.r},${joined.c},${joined.w},${joined.h}`;
    if (seenBlocks.has(key)) continue;
    seenBlocks.add(key);
    anyFused = true;

    const mult = joined.w * joined.h;
    const cx = phys.gridX + (joined.c + joined.w / 2) * phys.cellSize;
    const cy = phys.gridY + (joined.r + joined.h / 2) * phys.cellSize;
    const lead = phys.grid[joined.r][joined.c];
    if (lead) {
      lead.impactT = Math.max(lead.impactT, joined.isPower ? 0.95 : 0.72);
    }
    const u = getUnitById(getDeckUnitId(joined.slotIdx));
    const sparkCol = COLOR_GROUP_STYLE[getUnitColorGroup(u)].sparkle;
    SFX.fuse(mult, joined.isPower);
    emitTutorialEvent('fuse');
    if (joined.isPower) bumpQuest('power');
    spawnParticles(cx, cy, joined.isPower ? '#dfb96e' : sparkCol, joined.isPower ? 18 : 11);
    if (joined.isPower) {
      spawnShockwave(cx, cy, phys.cellSize * 1.5, '#dfb96e', 4);
      spawnCanvasText(cx, cy - 8, `x${mult}!`, '#ba954a');
    } else if (mult >= 2) {
      spawnCanvasText(cx, cy - 6, `x${mult}`, '#5a4c69');
    }
  }
  if (anyFused) await sleep(120);

  for (const t of targets) {
    if (t.kind === 'star_bomb' && phys.grid[t.row][t.col]) {
      battle.turnCombo++;
      const cleared = explodeStarBomb(t.row, t.col);
      hitAdjacentObstacles(cleared, true);
      emitTutorialEvent('detonate');
      notifyHudUpdate();
      await sleep(220);
    }
  }

  let safety = 0;
  while (safety < 12) {
    safety++;
    const fell = applyGravity();
    if (fell) {
      await waitForFallToSettle(380);
      await sleep(70);
    }
    const detonated = await executeOneDetonationWave();
    if (!detonated) break;
    await sleep(220);
  }

  if (!battle.active) return;

  battle.phase = 'PUZZLE';
  notifyHudUpdate();
  const hasCharge = battle.turnDmg > 0 || battle.turnHeal > 0 || battle.turnShield > 0;
  if (battle.playerAtb >= 100 && hasCharge && actionTrigger && performance.now() >= phys.ultHold) {
    actionTrigger();
  }
}

/** Blocks without a landing sound of their own borrow the closest one. */
const LAND_SOUND: Record<string, 'armor' | 'ice'> = { meteor: 'armor', mould: 'armor', gear: 'armor', ingot: 'armor', vine: 'ice', vineroot: 'ice', snowball: 'ice', lantern: 'ice' };

export function stepGridAnimations(dt: number): void {
  const gravity = 2850; // Slow start -> fast slam acceleration!
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const cell = phys.grid[r][c];
      if (!cell) continue;

      if (cell.thrownT) {
        cell.thrownT = Math.max(0, cell.thrownT - dt);
        if (!cell.thrownT) { cell.impactT = 1; SFX.land(LAND_SOUND[cell.enemyType || 'ice'] ?? (cell.enemyType as 'ice') ?? 'ice', 0.8); }
      } else if (cell.animY < 0) {
        cell.animVy = Math.min(1350, cell.animVy + gravity * dt);
        cell.animY += cell.animVy * dt;
        if (cell.animY >= 0) {
          cell.animY = 0;
          const speedRatio = Math.min(1, cell.animVy / 720);
          cell.animVy = 0;
          cell.impactT = Math.max(0.55, speedRatio);
          cell.tiltDir = cell.tiltDir || (Math.random() < 0.5 ? -1 : 1);
          const landKind = cell.kind === 'enemy' ? (cell.enemyType || 'ice') : cell.kind;
          SFX.land(LAND_SOUND[landKind] ?? landKind as 'ice', speedRatio);

          // Ripple a subtle secondary squash & opposite tilt to the block directly underneath!
          if (r + 1 < ROWS && phys.grid[r + 1][c]) {
            const below = phys.grid[r + 1][c]!;
            below.impactT = Math.max(below.impactT, 0.55 * speedRatio);
            below.tiltDir = -cell.tiltDir;
          }
        }
      } else if (cell.impactT > 0) {
        cell.impactT = Math.max(0, cell.impactT - dt * 3.1);
      }
    }
  }
}

/**
 * Computes lively squash, elastic rebound bounce, and tilt transforms
 * purely for rendering while keeping exact grid coordinates untouched!
 */
function getCellVisualTransform(cell: GridCell | null, tSec: number): {
  sx: number;
  sy: number;
  rot: number;
  hopY: number;
} {
  if (!cell) return { sx: 1, sy: 1, rot: 0, hopY: 0 };

  // Mid-air stretch as fall speed accelerates
  if (cell.animY < 0) {
    const stretch = Math.min(0.14, (cell.animVy / 1200) * 0.14);
    return {
      sx: 1 - stretch * 0.65,
      sy: 1 + stretch,
      rot: cell.tiltDir * stretch * 0.25,
      hopY: 0
    };
  }

  // Impact squash -> elastic rebound bounce -> counter-tilt settle!
  if (cell.impactT > 0) {
    const p = 1 - cell.impactT; // 0 (impact) -> 1 (settled)
    const decay = cell.impactT;
    // Damped spring oscillation
    const wave = Math.sin(p * Math.PI * 2.2) * decay;
    const squash = -Math.cos(p * Math.PI * 2.2) * decay;
    const sx = 1 + squash * 0.19;
    const sy = 1 - squash * 0.19;
    const rot = cell.tiltDir * Math.sin(p * Math.PI * 2.6) * 0.13 * decay;
    const hopY = wave > 0 ? -wave * 4.5 : Math.abs(wave) * 1.5;
    return { sx, sy, rot, hopY };
  }

  // Subtle organic idle motion for Bomb Imps about to explode!
  if (cell.kind === 'enemy' && cell.enemyType === 'bomb' && (cell.timer ?? 3) <= 1) {
    const w = Math.sin(tSec * 22);
    return { sx: 1 + w * 0.05, sy: 1 - w * 0.05, rot: w * 0.09, hopY: 0 };
  }

  return { sx: 1, sy: 1, rot: 0, hopY: 0 };
}

/** Where the piece will land: a faint copy of the block itself inside four gold corners. */
function drawLanding(ctx: CanvasRenderingContext2D, x: number, y: number, cs: number, spec: { kind: string; slotIdx: number }, tSec: number): void {
  ctx.globalAlpha = 0.34;
  if (spec.kind === 'crash') drawCrashOrbTile(ctx, x, y, cs, getDeckUnitId(spec.slotIdx), tSec);
  else if (spec.kind === 'star_bomb') drawStarBombTile(ctx, x, y, cs, tSec);
  else drawGridUnitTile(ctx, x, y, cs, getDeckUnitId(spec.slotIdx));
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd98a';
  const l = Math.round(cs * 0.26), e = cs - 1;
  for (const [cx, cy, h, v] of [[1, 1, 1, 1], [e, 1, -1, 1], [1, e, 1, -1], [e, e, -1, -1]]) {
    ctx.fillRect(x + Math.min(cx, cx + h * l), y + Math.min(cy, cy + v * 2), l, 2);
    ctx.fillRect(x + Math.min(cx, cx + h * 2), y + Math.min(cy, cy + v * l), 2, l);
  }
}

export function renderBattleCanvas(tSec = performance.now() / 1000): void {
  const canvas = getGameCanvas();
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scale = canvas.width / Math.max(1, phys.cw);
  setTileScale(scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, phys.cw, phys.ch);

  if (phys.canvasShake > 0.2) {
    ctx.translate(
      Math.round((Math.random() - 0.5) * phys.canvasShake),
      Math.round((Math.random() - 0.5) * phys.canvasShake)
    );
  }

  const cs = phys.cellSize;
  const gx = phys.gridX;
  const gy = phys.gridY;

  const board = paintBoard(ctx,phys.cw,phys.ch,gx,cs,gx+COLS*cs,gy,ROWS,tSec), themed = board === 'skin';
  // 1) The cells. Classic Ice has them in its picture already: only the aimed column is lit.
  const aim = battle.phase === 'PUZZLE' ? phys.hoverCol : -1;
  if (board !== 'skin') {
    if (!board) { ctx.fillStyle = '#12304f'; ctx.fillRect(0, 0, phys.cw, phys.ch); }
    if (aim >= 0 && aim < COLS) {
      ctx.fillStyle = 'rgba(150, 214, 255, 0.17)';
      ctx.fillRect(gx + aim * cs, gy, cs, cs * ROWS);
    }
  } else for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = c === aim ? '#434265c9' : (r+c)%2 ? '#14172bcf' : '#292941cf';
      // Let the spawn row rise into the sky without a solid top edge.
      if (r === 0) {
        const mist = ctx.createLinearGradient(0,gy,0,gy+cs);
        mist.addColorStop(0,'transparent');
        mist.addColorStop(.86,ctx.fillStyle);
        ctx.fillStyle=mist;
      }
      ctx.fillRect(gx + c * cs, gy + r * cs, cs, cs);
    }
  }

  // Danger overflow line at the top of row 0: quiet while there is room, beating once the pile stands right under it.
  const near = phys.grid[1].some(Boolean) ? 2 : phys.grid[2].some(Boolean) ? 1 : 0;
  const beat = near ? 0.5 + 0.5 * Math.sin(tSec * (near === 2 ? 9 : 5)) : 0;
  if (near) {
    ctx.fillStyle = `rgba(255, 70, 84, ${(near === 2 ? 0.3 : 0.14) * beat})`;
    ctx.fillRect(gx, gy, COLS * cs, cs);
  }
  ctx.strokeStyle = near ? '#ff5a62' : 'rgba(255, 140, 140, 0.62)';
  ctx.lineWidth = near === 2 ? 3 : 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(gx, gy + cs);
  ctx.lineTo(gx + COLS * cs, gy + cs);
  ctx.stroke();
  ctx.setLineDash([]);

  // 2) Hovering drop piece preview at top of selected column — EXACT 1:1 size (cs) matching landed blocks!
  if (battle.phase === 'PUZZLE') {
    const hc = Math.max(0, Math.min(COLS - 1, phys.hoverCol));
    const { cells: hoverCells } = resolvePairPlacement(hc, phys.curPiece);
    const previewSz = cs;

    // Highlight landing ghost cells for each block in the pair!
    const usedGhostRows: Record<number, number> = {};
    for (const spec of hoverCells) {
      const gRow = usedGhostRows[spec.col] !== undefined ? usedGhostRows[spec.col] - 1 : getDropRow(spec.col);
      if (gRow >= 0) {
        usedGhostRows[spec.col] = gRow;
        drawLanding(ctx, gx + spec.col * cs, gy + gRow * cs, cs, spec, tSec);
      }
    }

    // Draw hover preview piece(s) in the top drop rail
    const drawSz = previewSz;
    const baseY = gy - previewSz - 4;
    const swapPop = phys.pairSwapPulse;
    for (let si = 0; si < hoverCells.length; si++) {
      const spec = hoverCells[si];
      const drawX = gx + spec.col * cs;
      const arcHop = hoverCells.length === 2 ? Math.sin(swapPop * Math.PI) * (si === 0 ? -5 : 3) : 0;
      const drawY = baseY + arcHop;

      ctx.save();
      const hcx = drawX + drawSz / 2;
      const hcy = drawY + drawSz / 2;
      ctx.translate(hcx, hcy);
      const popScale = hoverCells.length === 2 ? 1 + Math.sin(swapPop * Math.PI) * 0.1 : 1;
      ctx.scale(popScale, popScale);
      ctx.rotate(Math.sin(tSec * 3.2) * 0.035);
      ctx.translate(-hcx, -hcy);
      if (spec.kind === 'crash') {
        drawCrashOrbTile(ctx, drawX, drawY, drawSz, getDeckUnitId(spec.slotIdx), tSec);
      } else if (spec.kind === 'star_bomb') {
        drawStarBombTile(ctx, drawX, drawY, drawSz, tSec);
      } else {
        drawGridUnitTile(ctx, drawX, drawY, drawSz, getDeckUnitId(spec.slotIdx));
      }
      ctx.restore();
    }

    // The dedicated SWAP button handles swapping. Keep the preview unobstructed.
  }

  // 3) Draw Power Blocks (fused 2x2+ units) with impact squash/tilt + HEARTBEAT (PATCH 92, user):
  //    every merged block beats lub-dub together (whole-pixel grow, sharp attack / eased fall), a soft
  //    heartbeat sound plays for the first HEART_SOUND_BEATS beats after a block forms or grows (then the
  //    beat stays visual only, so it never nags), and now and then a pixel shine streak sweeps across it.
  for (const fn of boardUnderlays) fn(ctx);
  const { blocks, covered } = findPowerBlocks();
  const pulse = Math.sin(tSec * 5) * 0.5 + 0.5;
  const beatIdx = Math.floor(tSec / HEART_PERIOD);
  const beatPh = tSec - beatIdx * HEART_PERIOD;
  const env = heartEnv(beatPh) + heartEnv(beatPh - HEART_DUB) * 0.6;
  const area = blocks.reduce((a, b) => a + (b.isPower ? b.w * b.h : 0), 0);
  if (area > heartArea) heartSoundLeft = HEART_SOUND_BEATS;
  heartArea = area;
  const heard = Math.floor((tSec + soundLag()) / HEART_PERIOD); // the speaker lags: start early, so lub-dub meets the swelling block
  if (heard !== heartLastBeat) {
    heartLastBeat = heard;
    if (area > 0 && heartSoundLeft > 0 && battle.active && battle.phase === 'PUZZLE') { heartSoundLeft--; SFX.heartbeat(); }
  }
  const px = Math.max(2, Math.round(cs / 16));

  for (const pb of blocks) {
    const leadCell = phys.grid[pb.r][pb.c];
    const animY = leadCell ? leadCell.animY : 0;
    const bx = gx + pb.c * cs;
    const by = gy + pb.r * cs + animY;
    const bw = cs * pb.w;
    const bh = cs * pb.h;
    const tf = getCellVisualTransform(leadCell, tSec);

    // heartbeat: grow by whole pixels around the centre (bigger blocks beat a little harder)
    const grow = pb.isPower ? Math.round(env * px * (1 + Math.min(2, (pb.w * pb.h) / 4 - 1) * 0.5)) : 0;
    const hs = grow ? (bw + grow * 2) / bw : 1;
    const hsy = grow ? (bh + grow * 2) / bh : 1;
    ctx.save();
    ctx.translate(bx + bw / 2, by + bh * 0.7 + tf.hopY);
    ctx.rotate(tf.rot * 0.55);
    ctx.scale(tf.sx, tf.sy);
    ctx.translate(-(bx + bw / 2), -(by + bh * 0.7));
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.scale(hs, hsy);
    ctx.translate(-(bx + bw / 2), -(by + bh / 2));
    drawGridUnitTile(ctx, bx, by, cs, getDeckUnitId(pb.slotIdx), {
      fusedW: pb.w,
      fusedH: pb.h,
      pulse
    });
    if (pb.isPower) drawHeartShine(ctx, bx, by, bw, bh, px, beatIdx, beatPh, pb.r * 7 + pb.c * 13 + pb.slotIdx);
    // a Stone or Ice Block inside: one shell round the whole merged block
    let inlays: Inlay[] | null = null;
    for (let i = 0; i < pb.h; i++) for (let j = 0; j < pb.w; j++) { const k = phys.grid[pb.r + i][pb.c + j]; if (k?.rim) (inlays ??= []).push({ k, i, j }); }
    for (let i = 0; i < pb.h; i++) for (let j = 0; j < pb.w; j++) { const k = phys.grid[pb.r + i][pb.c + j]; if (k && (inlays || k.shell)) k.shell = inlays?.[0].k.rim; }
    if (inlays && shellPainter) {
      shellPainter(ctx, bx, by, cs, pb.w, pb.h, inlays);
      fusedTag(ctx, bx, by, cs, pb.w, pb.h, pulse);
    }
    ctx.restore();
  }

  // 4) Draw individual cells with squash, bounce, and subtle tilt!
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (covered.has(`${r},${c}`)) continue;
      const cell = phys.grid[r][c];
      if (!cell) continue;
      const x = gx + c * cs;
      const y = gy + r * cs + cell.animY;
      const tf = getCellVisualTransform(cell, tSec);

      ctx.save();
      if (cell.thrownT) ctx.globalAlpha = 0.2;
      // Anchor squash/tilt near bottom-center of tile so it bounces naturally off the surface below!
      ctx.translate(x + cs / 2, y + cs * 0.82 + tf.hopY);
      ctx.rotate(tf.rot);
      ctx.scale(tf.sx, tf.sy);
      ctx.translate(-(x + cs / 2), -(y + cs * 0.82));

      if (cell.kind === 'unit' && cell.slotIdx !== undefined) {
        drawGridUnitTile(ctx, x, y, cs, getDeckUnitId(cell.slotIdx), {
          cursed: cell.cursed,
          overcharged: cell.overcharged
        });
        // wet jelly: single blocks catch the light too, only rarer than Power Blocks
        if (!cell.animY && !cell.cursed) drawHeartShine(ctx, x, y, cs, cs, px, beatIdx, beatPh, r * 5 + c * 7, 11);
        if (cell.shell) cell.shell = undefined;
        if (cell.rim) rimPainter?.(ctx, x, y, cs, cell);
      } else if (cell.kind === 'crash' && cell.slotIdx !== undefined) {
        drawCrashOrbTile(ctx, x, y, cs, getDeckUnitId(cell.slotIdx), tSec);
      } else if (cell.kind === 'star_bomb') {
        drawStarBombTile(ctx, x, y, cs, tSec);
      } else if (cell.kind === 'enemy' && cell.enemyType) {
        drawEnemyObstacleTile(ctx, x, y, cs, cell.enemyType, cell.hp || 1, cell.timer, cell.color);
      }
      ctx.restore();
    }
  }

  if (themed) paintBoardEdges(ctx,phys.cw,phys.ch,tSec,battle.phase === 'PUZZLE' ? phys.hoverCol : -1,COLS);
  for (const fn of boardOverlays) fn(ctx);

  // 5) Impact flash (radial white burst at the blast point), shockwaves, particles, floating texts
  if (phys.flash > 0.02 && phys.flashRect) {
    const f = phys.flashRect;
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(255,255,255,${Math.min(0.95, phys.flash)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  for (const sw of phys.shockwaves) {
    const pr = 1 - sw.life / sw.maxLife;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lw;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * pr, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of phys.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
  }
  for (const ct of phys.canvasTexts) {
    // one character at a time, each dropping in pixel steps (same rule as the DOM floats)
    ctx.font = `${Math.round((ct.size ?? 11) * 1.5)}px "Jersey 15", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const chars = splitChars(ct.text), st = charStagger(chars.length) / 1000;
    const widths = chars.map(c => ctx.measureText(c).width);
    let x = ct.x - widths.reduce((a, b) => a + b, 0) / 2;
    const age = ct.maxLife - ct.life, u = Math.max(1, Math.round((ct.size ?? 11) / 5));
    chars.forEach((c, i) => {
      const t = age - i * st;
      if (t >= 0) {
        const dy = (t < 0.13 ? -8 : t < 0.26 ? -4 : t < 0.36 ? 0 : t < 0.46 ? -2 : 0) * u / 2;
        const y = ct.y + dy;
        ctx.fillStyle = '#43394f';
        ctx.fillText(c, x + 2, y + 2);
        ctx.fillText(c, x - 1, y);
        ctx.fillText(c, x + 1, y);
        ctx.fillStyle = '#faecc2';
        ctx.fillText(c, x, y);
      }
      x += widths[i];
    });
  }
  ctx.restore();
}
