/** The Ice Mage's high classes in a fight (rules in data/highClass.ts). DEV only: `dev.form` picks the class. */
import { SFX } from '../audio/sfx';
import { addCracks, BAND_SECS, COFFIN_MAX, CRACK_MAX, crackBlow, dawnSecs, type HighClass, HIGH_ULT, type HighUlt, litBlocks, nextBand, FULL_HOLD } from '../data/highClass';
import { getUnitById, getUnitColorGroup } from '../data/units';
import { drawCracksOn } from '../graphics/freezeFx';
import { storm } from '../graphics/iceStorms';
import { STORM } from '../graphics/stormAtlas';
import { dev, save } from '../state/saveStore';
import { battle, COLS, getDeckUnitId, phys, registerBoardOverlay, registerBoardUnderlay, registerBrokenCells, ROWS, spawnCanvasText } from './physics';

/** Which high class fights right now; never against or beside another player. */
export const highClass = (): HighClass | null => (dev.form && save.classId === 'frost' && !battle.pvpOpponent && !battle.liveDuel && !battle.raid ? dev.form : null);
/** The new ULT of the high class, or null: the class's own (also when the player switched back to it). */
export const highUlt = (): (HighUlt & { id: HighClass }) | null => { const id = dev.oldUlt ? null : highClass(); return id && { id, ...HIGH_ULT[id] }; };

const st = { cracks: 0, full: 0, coffin: false, band: ROWS - 1, y: ROWS - 1, left: BAND_SECS, dawn: 0, flare: 0 };
export const cracksNow = (): { n: number; max: number } => ({ n: st.cracks, max: st.coffin ? COFFIN_MAX : CRACK_MAX });
export const dawnNow = (): number => st.dawn;

interface Pay { charge: (group: string, n: number) => void; shatter: (raw: number, cracks: number, coffin: boolean) => void }
let pay: Pay | null = null;
export function registerHighClass(p: Pay): void { pay = p; }

export function resetHighClass(): void {
  Object.assign(st, { cracks: 0, full: 0, coffin: false, band: ROWS - 1, y: ROWS - 1, left: BAND_SECS, dawn: 0, flare: 0 });
  drawCracksOn(0);
}
export function startCoffin(): void { st.coffin = true; st.cracks = Math.max(0, st.cracks); }
export function startDawn(lv: number): void { st.dawn = dawnSecs(lv); st.flare = 1; }

registerBrokenCells((cells, byUlt) => {
  const id = highClass();
  if (!id || !battle.active || !cells.length) return;
  if (id === 'witch') {
    // the ULT's own snow does not crack the ice: cracks are the player's work
    if (byUlt || battle.bossFreezeTimer <= 0) return;
    const was = st.cracks;
    st.cracks = addCracks(was, cells.length, st.coffin);
    if (st.cracks === was) return;
    if (st.cracks >= cracksNow().max) st.full = FULL_HOLD;
    drawCracksOn(st.cracks, true);
    SFX.crunch(Math.min(10, st.cracks));
    return;
  }
  const lit = cells.filter(k => litBlocks([k.r], st.band, st.dawn > 0) > 0);
  if (!lit.length) return;
  const by = new Map<string, number>();
  for (const k of lit) by.set(k.group, (by.get(k.group) || 0) + 1);
  for (const [g, n] of by) pay?.charge(g, n);
  st.flare = 1;
  SFX.orbArrive(Math.min(6, lit.length));
  spawnCanvasText(phys.gridX + phys.cellSize * COLS / 2, phys.gridY + phys.cellSize * (lit[0].r + 0.5), `LIGHT +${lit.length}`, '#3fd9a4', 14, 1.4);
  if (st.dawn <= 0) moveOn();
});
function moveOn(): void {
  st.band = nextBand(phys.grid.map(row => row.filter(k => k?.kind === 'unit').length), st.band, Math.random());
  st.left = BAND_SECS;
}
/** The enemy's ice has just melted (or was taken away): all cracks pay out. */
export function thaw(): void {
  if (!st.cracks && !st.coffin) return;
  const n = st.cracks, coffin = st.coffin;
  st.cracks = 0; st.full = 0; st.coffin = false;
  drawCracksOn(0);
  if (n && battle.bossHp > 0 && highClass() === 'witch') pay?.shatter(crackBlow(n, battle.playerMag), n, coffin);
}
/** `dt` = the time that runs on the board: it stands still while somebody strikes. */
export function tickHighClass(dt: number): void {
  if (st.full > 0 && (st.full -= dt) <= 0) { battle.bossFreezeTimer = 0; battle.bossFrozen = false; }
  if (battle.bossFreezeTimer <= 0) thaw();
  if (highClass() !== 'sage') return;
  st.flare = Math.max(0, st.flare - dt * 1.6);
  if (st.dawn > 0) { st.dawn = Math.max(0, st.dawn - dt); if (!st.dawn) moveOn(); }
  else if ((st.left -= dt) <= 0) moveOn();
}

// ───────── the light on the board: the aurora of Polar Night, laid across a row ─────────
const FRAMES = 12;
type Look = 'row' | 'sky';
let art: Record<Look, HTMLCanvasElement[]> = { row: [], sky: [] }, artKey = '';
/** `rows` art pixels of curtain after curtain; every pair of columns hangs a little higher or lower, so the folds run along. */
function weave(w: number, h: number, k: number, from: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!, turn = k / FRAMES * Math.PI * 2, SEG = 34;
  for (let x = 0; x < w; x += 2) {
    const n = Math.floor(x / SEG), [sx, sy, , sh] = STORM.aurora[(k + n * 5) % STORM.aurora.length], dy = Math.round(Math.sin(turn + x * 0.09) * 2 + Math.sin(turn * 2 - x * 0.05));
    // every other curtain is turned round, so the seams meet in the same fold
    const at = n % 2 ? SEG - 2 - (x % SEG) : x % SEG, top = Math.max(0, from + dy);
    c.drawImage(storm.img, sx + 10 + at, sy + top, 2, Math.min(h, sh - top), x, 0, 2, Math.min(h, sh - top));
  }
  return cv;
}
/** Built once per board size: the light of one row, and the curtain that hangs over the whole board at dawn. */
function lights(look: Look, f: number): HTMLCanvasElement | null {
  const cs = phys.cellSize, key = String(cs);
  if (artKey !== key) {
    if (!storm.ready() || !cs) return null;
    artKey = key;
    const all = (w: number, h: number, from: number): HTMLCanvasElement[] => Array.from({ length: FRAMES }, (_, k) => weave(w, h, k, from));
    art = { row: all(Math.round(cs * COLS / 2), Math.round(cs / 2), 16), sky: all(Math.round(cs * COLS / 4), 58, 0) };
  }
  return art[look][f % FRAMES] ?? null;
}
function light(c: CanvasRenderingContext2D, over: boolean): void {
  if (highClass() !== 'sage' || !battle.active) return;
  const f = Math.floor(performance.now() / 110), cs = phys.cellSize, x = Math.round(phys.gridX), w = Math.round(cs * COLS), dawn = st.dawn > 0;
  // in its last two seconds the dawn flickers, so its end is no surprise
  const k = dawn && st.dawn < 2 && Math.floor(st.dawn * 6) % 2 ? 0.45 : 1, pic = lights(dawn ? 'sky' : 'row', f);
  c.save(); c.imageSmoothingEnabled = false;
  if (dawn) {
    const y = Math.round(phys.gridY + cs), h = Math.round(cs * (ROWS - 1));
    c.globalAlpha = (over ? 0.1 + st.flare * 0.25 : 0.2) * k; c.fillStyle = '#3fe0b0'; c.fillRect(x, y, w, h);
    c.globalAlpha = 0.6 * k;
    if (!over && pic) c.drawImage(pic, x, y, w, pic.height * 4);
  } else if (pic) {
    c.globalAlpha = Math.min(1, (over ? 0.2 : 0.8) + st.flare * 0.35);
    c.drawImage(pic, x, Math.round(phys.gridY + st.y * cs), w, Math.round(cs));
  }
  c.restore();
}
registerBoardUnderlay(c => {
  // glides to its new row, fast first, soft at the end
  st.y += (st.band - st.y) * 0.14; if (Math.abs(st.band - st.y) < 0.01) st.y = st.band;
  light(c, false);
});
registerBoardOverlay(c => light(c, true));
