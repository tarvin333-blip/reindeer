/**
 * AUTO for players (PATCH 320): a helper doll plays the board, badly. Ordinary Wilds monsters only, never bosses, elites,
 * the tower or other players. It waits after FIGHT, is slow, never swaps, never casts the ULT, and stops when the pile is high.
 */
import { dumbPick } from '../data/autoPick';
import { dev, save } from '../state/saveStore';
import { showToast } from '../ui/screenManager';
import { SFX } from '../audio/sfx';
import { readBoard } from './autoPlay';
import { dropPieceInColumn, phys } from './physics';

/** seconds: before the first piece, between pieces */
export const AUTO_START = 4.5, AUTO_BEAT = 2;
const KEY = 'reindeer_auto_v1';
let allowed = false, on = false, wait = 0, seen: unknown = null, used = false, shown = '';

const button = (): HTMLElement | null => document.getElementById('autoFab');
function paint(): void {
  const text = !allowed ? '' : !on ? 'OFF' : wait > AUTO_BEAT ? String(Math.ceil(wait)) : 'ON';
  if (text === shown) return;
  shown = text;
  const b = button();
  if (!b) return;
  b.classList.toggle('show', allowed);
  b.classList.toggle('on', on);
  b.querySelector('b')!.textContent = text;
}

/** Called when a fight's READY... FIGHT!! is over (`fair` = an ordinary monster of the Wilds). */
export function autoFightStart(fair: boolean): void {
  allowed = fair && !!save.dolls?.length && !dev.auto && !dev.training;
  let want = false;
  try { want = localStorage.getItem(KEY) === '1'; } catch { /* off */ }
  on = allowed && want;
  wait = AUTO_START; seen = phys.curPiece; used = false; shown = '?';
  paint();
}
export function autoFightEnd(): void { allowed = on = false; paint(); }
export const autoOn = (): boolean => on;
/** did the doll place any piece in this fight */
export const autoPlayed = (): boolean => used;

export function toggleAuto(): void {
  if (!allowed) return;
  on = !on;
  if (on) wait = Math.max(wait, AUTO_BEAT);
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* this fight only */ }
  SFX.click();
  paint();
}

/** `free` = the board may be played this frame. */
export function tickAuto(dt: number, free: boolean): void {
  if (!on) return;
  // the player dropped a piece, or is holding one: the doll starts its wait again
  if (phys.curPiece !== seen) { seen = phys.curPiece; wait = Math.max(wait, AUTO_BEAT); }
  if (phys.isDown) wait = Math.max(wait, AUTO_BEAT);
  if (!free) return;
  if (wait > 0) { wait -= dt; paint(); if (wait > 0) return; }
  const read = readBoard();
  if (!read) return;
  const col = dumbPick(read.board, read.parts, phys.lockedCols);
  if (col === 'danger') {
    on = false; // this fight only: the switch stays as the player left it
    showToast('AUTO stopped: the pile is high. Your turn!');
    paint();
    return;
  }
  if (col === null) return;
  used = true; wait = AUTO_BEAT;
  phys.hoverCol = col;
  void dropPieceInColumn(col);
}

export function initAutoButton(): void {
  const b = button();
  b?.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleAuto(); });
  b?.addEventListener('pointerup', e => e.stopPropagation());
  b?.addEventListener('contextmenu', e => e.preventDefault());
}
