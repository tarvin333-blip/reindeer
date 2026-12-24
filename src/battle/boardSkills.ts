/**
 * Skills that touch the board (PATCH 245/246; numbers in data/classBlocks.ts, choice of blocks in data/boardPicks.ts).
 * A small version of each class's ULT: Stone and Ice Blocks (battle/classBlocks.ts), the Striker's cuts, the Cleric's light.
 * User rule: it must stay rare or the ULT means nothing. `battle.boardReady` is spent by the first skill that touches the
 * board and comes back when the ULT is used. Blocks broken here charge no skill and no ULT.
 */
import { SFX } from '../audio/sfx';
import { boardMove, CUT_POWER, imbueCount } from '../data/classBlocks';
import { type PickCell, type PickGrid, pickCuts, pickLight } from '../data/boardPicks';
import { getUnitById, getUnitColorGroup } from '../data/units';
import { cel, clamp, frameAt, frames, sheetOf } from '../graphics/hitFx';
import { bumpQuest } from '../state/questState';
import { dev } from '../state/saveStore';
import { imbue } from './classBlocks';
import { cleansable } from './obstacleRules';
import { applyGravity, battle, cellCenter, COLS, dealt, emitTutorialEvent, getDeckUnitId, notifyHudUpdate, phys, ROWS, shatterBoardCells, spawnFlyOrb } from './physics';
import { addFx, splitCells } from './ultBoard';

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** Screen pixels per art pixel: the same size as the shells of Stone and Ice Blocks. */
const K = (): number => Math.max(1, Math.round(phys.cellSize / 22));

/** The move viewer may show it every time. */
export const boardReady = (): boolean => battle.boardReady || dev.training;

/** A skill of level `lv` was cast; `at` ms later it reaches the board, if the board is free for it. */
export function castOnBoard(skill: string, lv: number, at: number): void {
  const n = imbueCount(skill, lv), move = boardMove(skill), ctr = battle.skillCtr;
  if (!n || !move || !boardReady()) return;
  battle.boardReady = false; // claimed now: two skills in one cascade must not both get through
  window.setTimeout(async () => {
    if (!battle.active || battle.skillCtr !== ctr) return;
    const did = move === 'cut' ? await cutBlocks(n) : move === 'light' ? await lightBlocks(n) : imbue(move, n);
    if (!battle.active || battle.skillCtr !== ctr) return;
    if (!did) battle.boardReady = true; // nothing fitted: the next skill may try
    else if (move === 'cut' || move === 'light') {
      bumpQuest('class_block', did);
      window.setTimeout(() => { if (battle.active && battle.skillCtr === ctr) emitTutorialEvent(move === 'cut' ? 'class_cut' : 'class_light'); }, 700);
    }
    notifyHudUpdate();
  }, at);
}

/** Waits until every block lies still and nobody else is breaking any. The strike waits too, so it carries the damage. */
async function calm(): Promise<boolean> {
  const ctr = battle.skillCtr, end = performance.now() + 9000;
  let mine = 0;
  while (battle.active && battle.skillCtr === ctr && performance.now() < end) {
    const now = performance.now(), other = phys.ultHold > now && phys.ultHold !== mine;
    const still = !phys.grid.some(row => row.some(k => k && (k.animY < 0 || k.thrownT)));
    if (battle.phase === 'PUZZLE' && !battle.swing && !other && still) return true;
    if (!other && (battle.phase === 'RESOLVING' || battle.phase === 'PUZZLE')) phys.ultHold = mine = now + 400;
    await sleep(30);
  }
  return false;
}
function look(): PickGrid {
  return phys.grid.map(row => row.map((k): PickCell | null => {
    if (!k) return null;
    if (k.kind === 'enemy') return { color: '', junk: cleansable(k.enemyType) || k.enemyType === 'armor' };
    if (k.kind !== 'unit' || k.slotIdx === undefined) return { color: '' };
    return { color: getUnitColorGroup(getUnitById(getDeckUnitId(k.slotIdx))), slot: k.slotIdx, junk: !!k.cursed };
  }));
}
const find = (id: number): [number, number] | null => {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (phys.grid[r][c]?.id === id) return [r, c];
  return null;
};

// ───────────────────────── Striker: the blade goes through ─────────────────────────
const GAP = 105, THROUGH = 60, BEAT = 170;
async function cutBlocks(n: number): Promise<number> {
  if (!await calm()) return 0;
  const picks = pickCuts(look(), n).map(([r, c]) => ({ r, c, id: phys.grid[r][c]!.id, ...cellCenter(r, c) }));
  if (!picks.length) return 0;
  const release = (picks.length - 1) * GAP + THROUGH + BEAT;
  phys.ultHold = performance.now() + release + picks.length * 80 + 500;
  picks.forEach((p, i) => {
    const flip = i % 2 === 1; // one stroke up to the right, the next up to the left
    splitCells([[p.r, p.c]], flip ? 1 : -1, release + 1500, i * GAP + THROUGH);
    window.setTimeout(() => {
      if (!battle.active) return;
      SFX.classAttack('striker', (i % 3) + 1, THROUGH);
      const len = frames('slashB').length;
      addFx(620, (ctx, _k, now, t0) => {
        const f = frameAt(now - t0, len);
        if (f >= 0) cel(ctx, K(), 'slashB', f, p.x, p.y + K() * 4, { flip });
      });
    }, i * GAP);
    window.setTimeout(() => { phys.hitStop = Math.max(phys.hitStop, 0.03); phys.canvasShake = Math.max(phys.canvasShake, 3 + i); }, i * GAP + THROUGH);
  });
  await sleep(release); // one beat in which the halves only stand there, then they fall apart faster and faster
  let done = 0;
  const raw = battle.playerAtk * (CUT_POWER / 100);
  for (const [i, p] of picks.entries()) {
    const at = battle.active && find(p.id);
    if (!at) continue;
    if (phys.grid[at[0]][at[1]]?.kind === 'enemy') bumpQuest('junk');
    shatterBoardCells([at], '#ffe07a', raw, true, false);
    phys.canvasShake = Math.max(phys.canvasShake, 4 + i);
    SFX.crunch(i);
    done++;
    await sleep(Math.max(34, 80 - i * 16));
  }
  if (!battle.active) return done;
  if (done) spawnFlyOrb(picks[0].x, picks[0].y, 'bTurnDmgWrap', '#ffb52e', '#a32836', `⚔ +${dealt(Math.round(raw * done))}`, 700, 0);
  await sleep(150);
  applyGravity();
  phys.ultHold = performance.now() + 260;
  return done;
}

// ───────────────────────── Cleric: light on single blocks ─────────────────────────
const FALL = 210, STEP = 170;
async function lightBlocks(n: number): Promise<number> {
  if (!await calm()) return 0;
  const picks = pickLight(look(), n).map(l => ({ ...l, id: phys.grid[l.r][l.c]!.id, ...cellCenter(l.r, l.c) }));
  if (!picks.length) return 0;
  phys.ultHold = performance.now() + picks.length * STEP + FALL + 420;
  picks.forEach((p, i) => {
    window.setTimeout(() => { if (battle.active) pillar(p.x, p.y); }, i * STEP);
    window.setTimeout(() => {
      const at = battle.active && find(p.id), k = at && phys.grid[at[0]][at[1]];
      if (!k || k.kind !== 'unit') return;
      k.slotIdx = p.slot;
      k.cursed = false;
      k.impactT = 0.8;
      phys.canvasShake = Math.max(phys.canvasShake, 3);
      SFX.unitSkill('gold');
    }, i * STEP + FALL);
  });
  await sleep((picks.length - 1) * STEP + FALL + 380);
  return picks.length;
}
/** A shaft of light falls on one block (ease-in), covers it while its colour changes, thins out and leaves a ring of stars. */
function pillar(x: number, y: number): void {
  const k = K(), [sx, sy, w, h] = frames('beam')[0], top = phys.gridY - phys.cellSize, half = phys.cellSize / 2, STAY = 230;
  addFx(FALL + 620, (ctx, _k, now, t0) => {
    const t = now - t0, tip = y + half - (1 - clamp(t / FALL) ** 2) * (y + half - top), thin = clamp((t - FALL - STAY * 0.4) / (STAY * 0.6));
    if (thin < 1) {
      const W = Math.max(1, Math.round(w * (1 - thin))) * k, left = Math.round(x - W / 2), body = Math.round(tip) - 6 * k;
      if (body > top) ctx.drawImage(sheetOf('beam'), sx, sy + 6, w, 1, left, Math.round(top), W, Math.ceil(body - top));
      ctx.drawImage(sheetOf('beam'), sx, sy + h - 6, w, 6, left, body, W, 6 * k);
    }
    if (t < FALL) return;
    const lit = clamp((t - FALL) / 190); // the block is pure light for a moment, then shows its new colour
    if (lit < 1) {
      ctx.fillStyle = `rgba(255,250,224,${(1 - lit * lit).toFixed(2)})`;
      ctx.fillRect(Math.round(x - half) + k, Math.round(y - half) + k, Math.round(half * 2) - 2 * k, Math.round(half * 2) - 2 * k);
    }
    const s = Math.floor((t - FALL - 40) / 48);
    if (s >= 0 && s < frames('starRing').length) cel(ctx, k, 'starRing', s, x, y);
  });
}

/** The ULT was used: skills may touch the board again, but only once its own blocks have stopped breaking (they charge skills). */
export async function rearmBoard(): Promise<void> {
  const ctr = battle.skillCtr, live = (): boolean => battle.active && battle.skillCtr === ctr;
  battle.boardReady = false;
  await sleep(3000);
  while (live() && (performance.now() < phys.ultHold + 600 || battle.phase !== 'PUZZLE')) await sleep(120);
  if (!live()) return;
  battle.boardReady = true;
  notifyHudUpdate();
}
