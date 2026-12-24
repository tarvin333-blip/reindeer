import { obstacleStats } from './obstacleRules';
import { wildFoe } from '../data/wildFoes';
import { boardCast, type BoardImpact } from '../graphics/bossFx';
/**
 * Signature board hazards (PATCH 121). Each enemy type has its own HAZARD move (src/data/monsterHazards.ts):
 * drops aimed at the tallest / lowest / middle columns, curses, a row falling from the top (with gaps),
 * a row rising from the bottom (with a gap), or sealing columns (squeeze). The move is TELEGRAPHED on the
 * board while the enemy's next intent is HAZARD: ghost obstacles, arrows or striped columns that grow
 * stronger as the enemy's ATB fills, so the player can see what is coming and prepare.
 */
import { SFX } from '../audio/sfx';
import { MONSTER_HAZARDS, hazOpText, type HazObstacle, type HazOp } from '../data/monsterHazards';
import { drawEnemyObstacleTile } from '../graphics/gridTileRenderer';
import {
  COLS,
  ROWS,
  battle,
  cellCenter,
  emitTutorialEvent,
  getActiveStageObj,
  getDropRow,
  phys,
  registerBoardOverlay,
  spawnCanvasText,
  spawnParticles,
  spawnShockwave,
  type GridCell,
  mouldColor
} from './physics';

interface Plan {
  move: HazOp;
  /** Random picks made once so the telegraph and the real move match. */
  cols: number[];
  gaps: number[];
  curseIds: number[];
}
let plan: Plan | null = null;

export function resetHazardPlan(): void {
  plan = null;
}

function currentMove(): HazOp | null {
  const stage = getActiveStageObj();
  const sig = stage.hazards ?? stage.trial?.hazards ?? MONSTER_HAZARDS[stage.type];
  if (!sig || !sig.moves.length) return null;
  return sig.moves[phys.hazMoveIdx % sig.moves.length];
}

/** Text for the side panel: what the next HAZARD will do on the board. */
export function nextHazardText(): string {
  const m = currentMove();
  if(m?.op==='drop' && m.kind==='meteor'){
    const count=openColumns().filter(c=>colHeight(c)>0).length;
    return count ? hazOpText({...m,n:Math.min(count,m.n)}) : 'METEOR MISS';
  }
  return m ? hazOpText(m) : '';
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function openColumns(): number[] {
  const out: number[] = [];
  for (let c = 0; c < COLS; c++) if (!phys.lockedCols[c] && getDropRow(c) >= 0) out.push(c);
  return out;
}

function colHeight(c: number): number {
  const r = getDropRow(c);
  return r < 0 ? ROWS : ROWS - 1 - r;
}

function makePlan(move: HazOp): Plan {
  const p: Plan = { move, cols: [], gaps: [], curseIds: [] };
  const all = Array.from({ length: COLS }, (_, i) => i);
  if (move.op === 'drop' && move.aim === 'random') p.cols = shuffle(all.slice()).slice(0, move.n);
  if (move.op === 'rowTop') p.gaps = shuffle(all.slice()).slice(0, move.gaps);
  if (move.op === 'rowBottom') p.gaps = [Math.floor(Math.random() * COLS)];
  if (move.op === 'squeeze') {
    if (move.where === 'edges') p.cols = [0, COLS - 1];
    else if (move.where === 'edge') p.cols = [Math.random() < 0.5 ? 0 : COLS - 1];
    else p.cols = [1 + Math.floor(Math.random() * (COLS - 2))];
  }
  return p;
}

/** Columns a drop move will hit right now (tall/short/center follow the live board). */
function dropTargets(p: Plan): number[] {
  const m = p.move;
  if (m.op !== 'drop') return [];
  const open = openColumns().filter(c=>m.kind!=='meteor'||colHeight(c)>0);
  let order: number[];
  if (m.aim === 'random') {
    order = p.cols.filter(c => open.includes(c));
    for (const c of shuffle(open.slice())) if (order.length < m.n && !order.includes(c)) order.push(c);
    return order.slice(0, m.n);
  }
  if (m.aim === 'center') order = open.slice().sort((a, b) => Math.abs(a - 2.5) - Math.abs(b - 2.5));
  else order = open.slice().sort((a, b) => (m.aim === 'tall' ? colHeight(b) - colHeight(a) : colHeight(a) - colHeight(b)) || a - b);
  return order.slice(0, m.n);
}

function curseTargets(p: Plan): GridCell[] {
  if (p.move.op !== 'curse') return [];
  const units: GridCell[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cell = phys.grid[r][c];
    if (cell && cell.kind === 'unit' && !cell.cursed && cell.animY >= 0) units.push(cell);
  }
  // keep earlier picks while they still exist, top up with the biggest-value targets (highest on the board)
  const keep = units.filter(u => p.curseIds.includes(u.id));
  for (const u of units) if (keep.length < p.move.n && !keep.includes(u)) keep.push(u);
  p.curseIds = keep.map(u => u.id);
  return keep;
}

function ensurePlan(): Plan | null {
  const intent = getActiveStageObj().intents[battle.bossIntentIdx % getActiveStageObj().intents.length];
  if (!intent || intent.type !== 'hazard' || battle.pvpOpponent) { plan = null; return null; }
  const move = currentMove();
  if (!move) return null;
  if (!plan || plan.move !== move) plan = makePlan(move);
  return plan;
}

function newObstacle(kind: HazObstacle, row: number): GridCell {
  return {
    id: phys.nextUid++,
    kind: 'enemy',
    enemyType: kind,
    color: kind === 'mould' ? mouldColor() : undefined,
    ...obstacleStats(kind),
    animY: -(row + 1.5) * phys.cellSize,
    animVy: 55,
    impactT: 0,
    tiltDir: Math.random() < 0.5 ? -1 : 1
  };
}

function dropInto(c: number, kind: HazObstacle): boolean {
  const row = getDropRow(c);
  if (row < 0 || phys.lockedCols[c]) return false;
  phys.grid[row][c] = newObstacle(kind, row);
  return true;
}

/** First meeting with a block opens its hint card. */
function teach(kind: HazObstacle): void {
  if (kind === 'ice') return;
  emitTutorialEvent(kind === 'vine' || kind === 'vineroot' ? 'obstacle_vine' : `obstacle_${kind}`);
}

/**
 * Runs the enemy's signature HAZARD move. Returns false when this enemy has none
 * (the caller then uses the generic obstacle drop).
 */
export function runSignatureHazard(): boolean {
  if (battle.pvpOpponent) return false;
  const p = ensurePlan();
  if (!p) return false;
  const impacts: BoardImpact[] = [];
  const m = p.move;
  const mid = cellCenter(ROWS / 2, COLS / 2 - 0.5);
  SFX.bossHazard();
  if (m.op === 'drop') {
    for (const c of dropTargets(p)) {
      const row = getDropRow(c);
      if (dropInto(c, m.kind)) impacts.push({...cellCenter(row,c),kind:m.kind,cell:phys.grid[row][c]!});
    }
    if (impacts.length) teach(m.kind);
  } else if (m.op === 'curse') {
    for (const cell of curseTargets(p)) {
      cell.cursed = true;
      if (getActiveStageObj().trial || wildFoe(getActiveStageObj().type)) {
        const r = phys.grid.findIndex(row => row.includes(cell));
        if (r >= 0) impacts.push({...cellCenter(r,phys.grid[r].indexOf(cell)),kind:"curse"});
      }
      cell.impactT = 0.85;
    }
    emitTutorialEvent('obstacle_curse');
  } else if (m.op === 'rowTop') {
    for (let c = 0; c < COLS; c++) {
      const row = getDropRow(c);
      if (!p.gaps.includes(c) && dropInto(c, m.kind)) impacts.push({...cellCenter(row,c),kind:m.kind,cell:phys.grid[row][c]!});
    }
    spawnCanvasText(mid.x, phys.gridY + phys.cellSize * 1.4, `${m.kind.toUpperCase()} ROW!`, '#b53a46', 16, 1.4);
    if (m.kind === 'mould') teach('mould'); else emitTutorialEvent('hazard_row');
  } else if (m.op === 'rowBottom') {
    const gap = p.gaps[0];
    let pushed = 0;
    for (let c = 0; c < COLS; c++) {
      // the gap column and sealed / nearly full columns stay put, so a push can never shove blocks over the line
      if (c === gap || phys.lockedCols[c] || phys.grid[1][c]) continue;
      for (let r = 0; r < ROWS - 1; r++) phys.grid[r][c] = phys.grid[r + 1][c];
      const cell = newObstacle(m.kind, ROWS - 1);
      cell.animY = 0;
      cell.impactT = 0.9;
      phys.grid[ROWS - 1][c] = cell;
      for (let r = 0; r < ROWS - 1; r++) { const k = phys.grid[r][c]; if (k) k.impactT = Math.max(k.impactT, 0.5); }
      const pt = cellCenter(ROWS - 1, c);
      spawnParticles(pt.x, pt.y + phys.cellSize * 0.4, '#9ec6e0', 8);
      impacts.push({...pt,kind:'rise'});
      pushed++;
    }
    if (pushed) {
      phys.canvasShake = 9;
      spawnShockwave(mid.x, phys.gridY + ROWS * phys.cellSize, phys.cellSize * 3, '#9ec6e0', 4);
      spawnCanvasText(mid.x, phys.gridY + phys.cellSize * (ROWS - 2), 'RISING ROW!', '#b53a46', 16, 1.4);
      emitTutorialEvent('hazard_row');
    }
  } else if (m.op === 'squeeze') {
    for (const c of p.cols) {
      phys.lockedCols[c] = Math.max(phys.lockedCols[c], m.turns + 1); // +1: this cycle's tick runs right after
      const pt = cellCenter(ROWS / 2, c);
      impacts.push({...pt,kind:'seal'});
      spawnParticles(pt.x, pt.y, '#7a5aa0', 14);
    }
    phys.canvasShake = 7;
    spawnCanvasText(mid.x, phys.gridY + phys.cellSize * 1.4, 'COLUMN SEALED!', '#7a5aa0', 15, 1.4);
    emitTutorialEvent('hazard_seal');
  }
  boardCast(getActiveStageObj(), impacts);
  phys.hazMoveIdx++;
  plan = null;
  return true;
}

/** Called once per enemy cycle: sealed columns open up again after their turns run out. */
export function tickColumnLocks(): void {
  for (let c = 0; c < COLS; c++) if (phys.lockedCols[c] > 0) {
    phys.lockedCols[c]--;
    if (!phys.lockedCols[c]) {
      const pt = cellCenter(ROWS / 2, c);
      spawnParticles(pt.x, pt.y, '#c9b3e6', 10);
    }
  }
}

// ---------- drawing: sealed columns + telegraph of the coming hazard ----------
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSealed(ctx: CanvasRenderingContext2D, c: number, alpha: number, turns: number): void {
  const cs = phys.cellSize;
  const x = phys.gridX + c * cs;
  const y = phys.gridY;
  const h = ROWS * cs;
  ctx.save();
  ctx.globalAlpha = alpha * 0.22;
  px(ctx, x, y, cs, h, '#4a3366');
  ctx.globalAlpha = alpha;
  // iron grate: 3 vertical bars + cross bars, whole pixels, no outlines
  const bw = Math.max(2, Math.round(cs / 12));
  for (let i = 1; i <= 3; i++) px(ctx, x + (cs * i) / 4 - bw / 2, y, bw, h, '#6b5488');
  for (let r = 0; r < ROWS; r += 3) px(ctx, x + 2, y + r * cs + cs / 2, cs - 4, bw, '#8a72a8');
  if (turns > 0) {
    ctx.font = `${Math.round(cs * 0.36)}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4ead6';
    ctx.fillText(String(turns), x + cs / 2, y + cs * 0.7);
  }
  ctx.restore();
}

function drawGhost(ctx: CanvasRenderingContext2D, r: number, c: number, kind: HazObstacle, alpha: number): void {
  const cs = phys.cellSize;
  ctx.save();
  ctx.globalAlpha = alpha;
  const {hp,timer}=obstacleStats(kind);
  drawEnemyObstacleTile(ctx, phys.gridX + c * cs, phys.gridY + r * cs, cs, kind,hp,timer);
  ctx.restore();
}

/** Rising-row warning: an up chevron in the empty cell above the stack (where its top block will move to)
 * and a red strip along the bottom edge of the column (where the junk enters). */
function drawRiseWarning(ctx: CanvasRenderingContext2D, c: number, alpha: number, t: number): void {
  const cs = phys.cellSize;
  const u = Math.max(2, Math.round(cs / 8));
  const x0 = phys.gridX + c * cs;
  const cx = x0 + cs / 2;
  const top = getDropRow(c);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (top >= 0) {
    // chevron bobs up one unit in two steps (pixel motion, no smooth slide)
    const bob = Math.floor((t * 2.5) % 2) * u;
    const cy = phys.gridY + top * cs + cs / 2 + u - bob;
    for (let i = 0; i < 3; i++) {
      px(ctx, cx - u * (i + 0.5), cy - u * 1.5 + i * u, u, u, '#d8485a');
      px(ctx, cx + u * (i - 0.5), cy - u * 1.5 + i * u, u, u, '#d8485a');
    }
  }
  const sh = Math.max(2, Math.round(u * 0.75));
  px(ctx, x0 + 2, phys.gridY + ROWS * cs - sh, cs - 4, sh, '#d8485a');
  ctx.restore();
}

function drawOverlay(ctx: CanvasRenderingContext2D): void {
  if (!battle.active) return;
  const t = performance.now() / 1000;
  for (let c = 0; c < COLS; c++) if (phys.lockedCols[c] > 0) drawSealed(ctx, c, 0.85, phys.lockedCols[c]);
  const p = ensurePlan();
  if (!p || battle.phase === 'CUTIN') return;
  // warning grows as the enemy's ATB fills; blinks in the last quarter
  const fill = Math.min(1, battle.bossAtb / 100);
  const blink = fill > 0.75 ? (Math.sin(t * 14) > 0 ? 1 : 0.55) : 1;
  const a = (0.22 + 0.4 * fill) * blink;
  const m = p.move;
  const cs = phys.cellSize;
  if (m.op === 'drop') {
    for (const c of dropTargets(p)) { const r = getDropRow(c); if (r >= 0) drawGhost(ctx, r, c, m.kind, a); }
  } else if (m.op === 'rowTop') {
    for (let c = 0; c < COLS; c++) {
      if (p.gaps.includes(c) || phys.lockedCols[c]) continue;
      const r = getDropRow(c);
      if (r >= 0) drawGhost(ctx, r, c, m.kind, a);
    }
  } else if (m.op === 'rowBottom') {
    for (let c = 0; c < COLS; c++) if (c !== p.gaps[0] && !phys.lockedCols[c] && !phys.grid[1][c]) drawRiseWarning(ctx, c, a + 0.15, t);
  } else if (m.op === 'squeeze') {
    for (const c of p.cols) drawSealed(ctx, c, a * 0.7, 0);
  } else if (m.op === 'curse') {
    const u = Math.max(2, Math.round(cs / 10));
    ctx.save();
    ctx.globalAlpha = a + 0.2;
    for (const cell of curseTargets(p)) {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (phys.grid[r][c] === cell) {
        const x = phys.gridX + c * cs;
        const y = phys.gridY + r * cs;
        for (const [dx, dy] of [[0, 0], [cs - 3 * u, 0], [0, cs - 3 * u], [cs - 3 * u, cs - 3 * u]]) {
          px(ctx, x + dx, y + dy + (dy ? 2 * u : 0), 3 * u, u, '#9a5cc6');
          px(ctx, x + dx + (dx ? 2 * u : 0), y + dy, u, 3 * u, '#9a5cc6');
        }
      }
    }
    ctx.restore();
  }
}

registerBoardOverlay(drawOverlay);
