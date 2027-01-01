/** The Ice Mage's high classes in a fight (rules in data/highClass.ts). Picked in Cabin > PATH; `dev.form` overrides it. */
import { SFX } from '../audio/sfx';
import { brittleBonus, brittleMult, crackCap, HIGH_TREE, keptCracks, nailCracks, orbNeed, skySecs, THAW_LOCK, type HighNode } from '../data/highTree';
import { BAND_SECS, COFFIN_MAX, CRACK_MAX, cracksFor, crackBlow, dawnSecs, type HighClass, HIGH_ULT, type HighUlt, nextBand, FULL_HOLD, activeForm } from '../data/highClass';
import { drawCracksOn } from '../graphics/freezeFx';
import { dev, save } from '../state/saveStore';
import { battle, COLS, emitTutorialEvent, phys, registerBoardOverlay, registerBoardUnderlay, registerBrokenCells, ROWS, spawnCanvasText } from './physics';

/** Which high class fights right now; never against or beside another player. */
export const highClass = (): HighClass | null => (!battle.pvpOpponent && !battle.liveDuel && !battle.raid ? activeForm(save, dev.form) ?? null : null);
/** The new ULT of the high class, or null: the class's own (also when the player switched back to it). */
export const highUlt = (): (HighUlt & { id: HighClass }) | null => { const id = dev.oldUlt ?? save.oldUlt ? null : highClass(); return id && { id, ...HIGH_ULT[id] }; };

const st = { told: false, cracks: 0, kept: 0, lock: 0, full: 0, coffin: false, band: ROWS - 1, band2: -1, y: ROWS - 1, y2: ROWS - 1, left: BAND_SECS as number, dawn: 0, flare: 0, orb: 0 };
/** Level of a high class tree node. DEV MODE's picked form plays with the whole tree. */
export const nodeLv = (id: string): number => save.formSkills?.[id] ?? (dev.form ? 3 : 0);
/** The nodes that fire from broken blocks, with their levels. */
export function formSkills(): { node: HighNode; lv: number }[] {
  const id = highClass();
  return id ? HIGH_TREE[id].filter(n => n.need).map(node => ({ node, lv: nodeLv(node.id) })).filter(k => k.lv > 0) : [];
}
export const cracksNow = (): { n: number; max: number } => ({ n: st.cracks, max: st.coffin ? COFFIN_MAX : crackCap(nodeLv('hw_brittle')) });
const rows = (): number[] => (st.band2 >= 0 ? [st.band, st.band2] : [st.band]);
/** Unit blocks lying in the light right now (the whole board counts as a full row during Polar Dawn). */
export const blocksInLight = (): number => (st.dawn > 0 ? COLS : rows().reduce((s, r) => s + (phys.grid[r]?.filter(k => k?.kind === 'unit').length || 0), 0));
/** Ice Nail: cracks at once. False when there is no ice to crack. */
export function nail(lv: number): boolean {
  if (battle.bossFreezeTimer <= 0) return false;
  crack(nailCracks(lv));
  return true;
}
function crack(n: number): void {
  const was = st.cracks, max = cracksNow().max;
  st.cracks = Math.min(max, (was || st.kept) + n);
  st.kept = 0;
  if (st.cracks === was) return;
  if (st.cracks >= max) st.full = FULL_HOLD;
  drawCracksOn(Math.min(10, st.cracks), true);
  SFX.crunch(Math.min(10, st.cracks));
}
/** The most common colour on the board comes as the next Crash Orb. */
export function giftOrb(): void {
  const n = new Map<number, number>();
  for (const row of phys.grid) for (const k of row) if (k?.kind === 'unit' && k.slotIdx !== undefined && !k.cursed) n.set(k.slotIdx, (n.get(k.slotIdx) || 0) + 1);
  const best = [...n].sort((a, b) => b[1] - a[1])[0];
  if (best) phys.nxtPiece = { kind: 'crash', slotIdx: best[0] };
}
/** A witch's enemy cannot be frozen again right after its ice shattered (called before the freeze is drawn). */
export function holdThaw(): void {
  if (st.lock > 0 && highClass() === 'witch') { battle.bossFreezeTimer = 0; battle.bossFrozen = false; }
}
export const dawnNow = (): number => st.dawn;

interface Pay { charge: (group: string, n: number) => void; shatter: (raw: number, cracks: number, coffin: boolean) => void }
let pay: Pay | null = null;
export function registerHighClass(p: Pay): void { pay = p; }

export function resetHighClass(): void {
  Object.assign(st, { told: false, cracks: 0, kept: 0, lock: 0, full: 0, coffin: false, band: ROWS - 1, band2: -1, y: ROWS - 1, y2: ROWS - 1, left: skySecs(nodeLv('hs_sky')), dawn: 0, flare: 0, orb: 0 });
  drawCracksOn(0);
}
export function startCoffin(): void { st.coffin = true; st.lock = 0; st.cracks = Math.max(0, st.cracks || st.kept); st.kept = 0; }
export function startDawn(lv: number): void { st.dawn = dawnSecs(lv); st.flare = 1; }

registerBrokenCells((cells, byUlt) => {
  const id = highClass();
  if (!id || !battle.active || !cells.length) return;
  if (id === 'witch') {
    // the ULT's own snow does not crack the ice: cracks are the player's work
    if (byUlt || battle.bossFreezeTimer <= 0) return;
    crack(cracksFor(cells.length, st.coffin) + brittleBonus(nodeLv('hw_brittle')));
    return;
  }
  const lit = cells.filter(k => st.dawn > 0 || rows().includes(k.r));
  if (!lit.length) return;
  const by = new Map<string, number>();
  for (const k of lit) by.set(k.group, (by.get(k.group) || 0) + 1);
  for (const [g, n] of by) pay?.charge(g, Math.ceil(n / 2));
  st.flare = 1;
  SFX.orbArrive(Math.min(6, lit.length));
  spawnCanvasText(phys.gridX + phys.cellSize * COLS / 2, phys.gridY + phys.cellSize * (lit[0].r + 0.5), `LIGHT +${lit.length}`, '#3fd9a4', 14, 1.4);
  const orb = orbNeed(nodeLv('hs_orb'));
  if (orb && (st.orb += lit.length) >= orb) { st.orb %= orb; giftOrb(); SFX.orbArrive(6); }
  if (st.dawn <= 0) moveOn();
});
function moveOn(): void {
  const sky = nodeLv('hs_sky'), filled = phys.grid.map(row => row.filter(k => k?.kind === 'unit').length);
  const fullest = (not: number): number => filled.reduce((best, n, r) => (r !== not && n > (filled[best] ?? 0) ? r : best), filled.length - 1);
  st.band = sky >= 2 ? fullest(st.band) : nextBand(filled, st.band, Math.random());
  st.band2 = sky >= 3 ? nextBand(filled, st.band, Math.random()) : -1;
  st.left = skySecs(sky);
}
/** The enemy's ice has just melted (or was taken away): all cracks pay out. */
export function thaw(): void {
  if (!st.cracks && !st.coffin) return;
  const n = st.cracks, coffin = st.coffin;
  st.cracks = 0; st.full = 0; st.coffin = false;
  drawCracksOn(0);
  if (n && battle.bossHp > 0 && highClass() === 'witch') {
    st.kept = keptCracks(n, nodeLv('hw_black'));
    st.lock = THAW_LOCK;
    pay?.shatter(crackBlow(n, battle.playerMag) * brittleMult(nodeLv('hw_brittle')), n, coffin);
  }
}
/** `dt` = the time that runs on the board: it stands still while somebody strikes. */
export function tickHighClass(dt: number): void {
  if (st.lock > 0) st.lock = Math.max(0, st.lock - dt);
  if (st.full > 0 && (st.full -= dt) <= 0) { battle.bossFreezeTimer = 0; battle.bossFrozen = false; }
  if (battle.bossFreezeTimer <= 0) thaw();
  const id = highClass();
  if (id && battle.active && !st.told && dt > 0) { st.told = true; emitTutorialEvent(id === 'witch' ? 'class_witch' : 'class_sage'); }
  if (id !== 'sage') return;
  st.flare = Math.max(0, st.flare - dt * 1.6);
  if (st.dawn > 0) { st.dawn = Math.max(0, st.dawn - dt); if (!st.dawn) moveOn(); }
  else if ((st.left -= dt) <= 0) moveOn();
}

// ───────── the light on the board: ribbons of aurora that flow along a row ─────────
const HUES = ['#3fe0b0', '#59c8ff', '#b98cff'];
/** One ribbon from edge to edge in 2px steps: it waves, swells and thins out to nothing at both ends, so there is no box anywhere. */
function ribbon(c: CanvasRenderingContext2D, mid: number, t: number, i: number, thick: number, alpha: number): void {
  const cs = phys.cellSize, x0 = Math.round(phys.gridX), w = Math.round(cs * COLS);
  c.fillStyle = HUES[i];
  for (let x = 0; x < w; x += 2) {
    const u = x / w, end = Math.sin(Math.PI * u) ** 0.6;
    const y = mid + Math.sin(u * 7 + t * (1.3 + i * 0.35) + i * 2.1) * cs * 0.24 + Math.sin(u * 13 - t * 2 + i) * cs * 0.07;
    const h = Math.max(2, thick * end * (0.7 + 0.3 * Math.sin(u * 11 + t * 3 + i * 4)));
    c.globalAlpha = alpha * (0.35 + 0.65 * end);
    c.fillRect(x0 + x, Math.round((y - h / 2) / 2) * 2, 2, Math.round(h / 2) * 2);
  }
}
/** Small four-point stars that blink on the lit blocks. */
function twinkles(c: CanvasRenderingContext2D, row: number, t: number): void {
  const cs = phys.cellSize, r = Math.round(row);
  for (let col = 0; col < COLS; col++) {
    const k = Math.sin(t * 3 + col * 2.4 + r * 1.7);
    if (k < 0.3 || !phys.grid[r]?.[col]) continue;
    const x = Math.round(phys.gridX + cs * (col + 0.2 + 0.6 * Math.abs(Math.sin(col * 5.3 + r)))), y = Math.round(phys.gridY + cs * (r + 0.25)), n = k > 0.85 ? 6 : 4;
    c.globalAlpha = 1; c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - n, 2, n * 2); c.fillRect(x - n, y - 1, n * 2, 2);
  }
}
function light(c: CanvasRenderingContext2D, over: boolean): void {
  if (highClass() !== 'sage' || !battle.active) return;
  const t = performance.now() / 1000, cs = phys.cellSize, dawn = st.dawn > 0;
  // in its last two seconds the dawn flickers, so its end is no surprise
  const k = dawn && st.dawn < 2 && Math.floor(st.dawn * 6) % 2 ? 0.45 : 1;
  c.save();
  for (const row of dawn ? [2.2, 4.4, 6.6, 8.6] : st.band2 >= 0 ? [st.y, st.y2] : [st.y]) {
    const mid = phys.gridY + (row + 0.5) * cs;
    for (let i = 0; i < 3; i++) {
      // behind the blocks a soft wide band, over them only a thin thread so the colours stay readable
      if (!over) ribbon(c, mid, t + row, i, cs * 0.45, (0.28 + st.flare * 0.2) * k);
      else ribbon(c, mid, t + row, i, dawn ? 2 : 6 + st.flare * 4, (dawn ? 0.55 : 0.85) * k);
    }
    if (over) twinkles(c, Math.min(ROWS - 1, row), t);
  }
  c.restore();
}
registerBoardUnderlay(c => {
  // glides to its new row, fast first, soft at the end
  st.y += (st.band - st.y) * 0.14; if (Math.abs(st.band - st.y) < 0.01) st.y = st.band;
  if (st.band2 >= 0) st.y2 += (st.band2 - st.y2) * 0.14;
  light(c, false);
});
registerBoardOverlay(c => light(c, true));
