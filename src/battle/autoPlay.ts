/** DEV AUTO PLAY (PATCH 300, owner only): the game plays its own board in fights against monsters. */
import { autoPick, type AutoCell, type AutoPart } from '../data/autoPick';
import { getUnitById, getUnitColorGroup } from '../data/units';
import { dev } from '../state/saveStore';
import { skipGuidedTutorial } from '../ui/guidedTutorial';
import { useClassSkill } from './combat';
import { battle, dropPieceInColumn, getDeckUnitId, phys, swapCurrentPair } from './physics';

/** slow enough to follow by eye */
const BEAT = 650;
let timer = 0, last = 0;

const colorOf = (slot: number): string => getUnitColorGroup(getUnitById(getDeckUnitId(slot)));
const open = (id: string, cls = 'open'): boolean => !!document.getElementById(id)?.classList.contains(cls);

/** The board and the piece as the pure pickers read them. */
export function readBoard(): { board: AutoCell[][]; parts: AutoPart[] } | null {
  const piece = phys.curPiece;
  if (!piece || phys.dropCD > 0 || phys.isDown) return null;
  const board: AutoCell[][] = phys.grid.map(row => row.map(c => !c ? null : c.kind === 'unit' || c.kind === 'crash' ? { kind: c.kind, color: colorOf(c.slotIdx ?? 0) } : { kind: 'junk' }));
  const parts: AutoPart[] = [piece, ...(piece.partner ? [piece.partner] : [])].map(p => ({ kind: p.kind, color: p.kind === 'star_bomb' ? undefined : colorOf(p.slotIdx) }));
  return { board, parts };
}

function step(): void {
  // other players are on the far side of a PvP, duel or raid fight: never there
  if (!battle.active || battle.pvpOpponent || battle.liveDuel || battle.raid || !open('battleScreen', 'active')) return;
  if (open('tutorialCoach', 'show')) { document.getElementById('tutOkBtn')?.click(); return; }
  if (open('guidedTutModal')) { skipGuidedTutorial(); return; }
  if (battle.phase !== 'PUZZLE' || battle.swing || performance.now() - last < BEAT) return;
  if (battle.skillGauge >= 100) { last = performance.now(); void useClassSkill(); return; }
  const read = readBoard();
  if (!read) return;
  const move = autoPick(read.board, read.parts, phys.lockedCols);
  if (!move) return;
  last = performance.now();
  if (move.swap) swapCurrentPair();
  phys.hoverCol = move.col;
  void dropPieceInColumn(move.col);
}

export function setAutoPlay(on: boolean): void {
  dev.auto = on;
  window.clearInterval(timer);
  if (on) timer = window.setInterval(step, 120);
}
