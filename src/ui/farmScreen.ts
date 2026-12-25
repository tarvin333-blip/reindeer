/**
 * MY FARM (PATCH 280): one picture (185 x 208 art px at 2 CSS px) with the field, the deck in the meadow and the ice hole,
 * and one fixed panel under it (FIELD / UNITS / FISHING). All rules are in src/data/farm.ts.
 */
import { SFX } from '../audio/sfx';
import {
  BAIT_MAX, careOf, COLS, cropFor, cropOf, CROPS, expand, FARM_LEVEL, FISH, giantAt, giants, GROW_COST, growthOf, harvest, HEART_FOOD, HOOK, isOpen,
  learned, lessonCost, newFarm, newPull, PET_BOND, plant, ripe, rollFish, roomFor, ROWS, SIZES, stageOf, STAT_MAX, STAT_PCT, STAT_TEXT, stepPull, teach, unteach,
  type CropId, type FishDef, type Pull, type Stat
} from '../data/farm';
import { zoneBeaten } from '../data/craft';
import { LOOT_BY_ID } from '../data/exploreData';
import { getBondLevel, BOND_THRESHOLDS } from '../data/tavernData';
import { COLOR_GROUP_STYLE, getUnitById, getUnitColorGroup } from '../data/units';
import { drawUnitIcon, UNIT_SHEET } from '../graphics/blockArt';
import { sharedImage } from '../graphics/assetLoader';
import { drawSquash, easeToward, hopPose } from '../graphics/motion';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { winterImage } from '../graphics/winterArt';
import { bumpQuest } from '../state/questState';
import { persistSave, save } from '../state/saveStore';
import { isCampQuestLocked } from './lobbyScreen';
import { refuse, showScreen, showToast } from './screenManager';

const SCENE = 'assets/farm/scene.webp', SHEET = 'assets/farm/farm.webp';
const W = 185, H = 208, FX = 3, FY = 33, PW = 28, PH = 25; // field corner and plot size in art px
const POND = { x: 163, y: 94 }, MEADOW = 132;
const $ = (id: string): HTMLElement | null => document.getElementById(id);
const shown = (): boolean => !!$('farmScreen')?.classList.contains('active');
export const farmReady = (): boolean => save.level >= FARM_LEVEL && !isCampQuestLocked();
const img = (p: string): HTMLImageElement => sharedImage(import.meta.env.BASE_URL + p);
const esc = (s: string): string => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const pic = (id: string): string => `<canvas class="px ic-12-2x" data-icon="${id}" width="12" height="12"></canvas>`;
const have = (id: string): number => save.loot?.[id] || 0;
const COLOR_WORD: Record<string, string> = { crimson: 'RED', frost: 'BLUE', emerald: 'GREEN', gold: 'GOLD' };

let tab: 'field' | 'units' | 'fish' = 'field';
let seed: CropId = 'crop_red', unit = '', look = -1, raf = 0, last = 0, drawn = 0;

// ───────── village button ─────────
export function farmFab(): void {
  const b = $('farmFab');
  if (!b) return;
  b.style.display = farmReady() ? '' : 'none';
  const n = save.farm?.plots.filter(p => ripe(p) && !p!.snow).length || 0, m = $('farmBadge')!;
  m.classList.toggle('on', n > 0 || !save.farm);
  m.textContent = save.farm ? String(n) : '!';
}
export function openFarm(): void {
  if (!farmReady()) { refuse(`🔒 The farm opens at hero LV.${FARM_LEVEL}`); return; }
  save.farm ||= newFarm();
  SFX.open();
  look = -1;
  if (!save.unlockedUnits.includes(unit)) unit = save.deck[0];
  walkers = [];
  showScreen('farmScreen');
}
export function closeFarm(): void {
  SFX.close();
  reel = undefined;
  persistSave();
  showScreen('lobbyScreen');
}

// ───────── the meadow ─────────
interface Walker { id: string; x: number; y: number; tx: number; ty: number; face: number; go: number; phase: number; rest: number; joy: number; cv: HTMLCanvasElement }
let walkers: Walker[] = [];
interface Pop { x: number; y: number; t: number; text?: string; icon?: string; color?: string }
let pops: Pop[] = [];
const pop = (x: number, y: number, o: Partial<Pop>): void => { pops.push({ x: Math.max(o.text && o.text.length > 5 ? 38 : 16, Math.min(W - 40, x)), y: Math.max(48, y), t: 0, ...o }); };
const floor = (): number => Math.min(H, Math.floor(($('farmScene')?.clientHeight || 340) / 2)) - 5;
function herd(): void {
  const ids = [...new Set(save.deck)];
  const sheet = sharedImage(UNIT_SHEET);
  if (!sheet.complete || !sheet.naturalWidth || walkers.map(w => w.id).join() === ids.join()) return;
  walkers = ids.map((id, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    drawUnitIcon(cv, id);
    const x = 24 + i * 34, y = MEADOW + 22 + (i % 2) * 14;
    return { id, x, y, tx: x, ty: y, face: 1, go: 0, phase: i, rest: 1 + i * 0.7, joy: 0, cv };
  });
}
function stroll(w: Walker, dt: number): void {
  const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy), low = floor();
  if (d < 1.5) {
    w.go = easeToward(w.go, 0, dt);
    if ((w.rest -= dt) <= 0) { w.rest = 1.5 + Math.random() * 3.5; w.tx = 18 + Math.random() * (W - 36); w.ty = MEADOW + 16 + Math.random() * Math.max(4, low - MEADOW - 16); }
  } else {
    w.go = easeToward(w.go, 1, dt);
    const s = Math.min(d, 15 * w.go * dt);
    w.x += (dx / d) * s; w.y += (dy / d) * s;
    if (Math.abs(dx) > 2) w.face = easeToward(w.face, Math.sign(dx), dt);
    w.phase += dt * 1.9;
  }
  w.y = Math.min(w.y, low);
  w.joy = Math.max(0, w.joy - dt);
}

// ───────── painting ─────────
const dark = document.createElement('canvas');
dark.width = dark.height = 40;
function goods(c: CanvasRenderingContext2D, id: string, x: number, y: number, shade = false): void {
  const i = winterImage('goods'), n = GOODS.indexOf(id);
  if (!i.complete || n < 0) return;
  const sx = ((45 + n) % 5) * 40, sy = Math.floor((45 + n) / 5) * 40;
  if (!shade) { c.drawImage(i, sx, sy, 40, 40, x, y, 40, 40); return; }
  const d = dark.getContext('2d')!;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, 40, 40); d.drawImage(i, sx, sy, 40, 40, 0, 0, 40, 40);
  d.globalCompositeOperation = 'source-in'; d.fillStyle = '#123258'; d.fillRect(0, 0, 40, 40);
  c.drawImage(dark, x, y);
}
const GOODS = ['crop_red', 'crop_blue', 'crop_green', 'crop_gold', 'fish_minnow', 'fish_trout', 'fish_carp', 'fish_koi', 'bait', 'watercan'];
/** A lump of snow over a plot: two rounded steps and a blue foot. */
function snowLump(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cut = [7, 4, 2, 1, 1]; // round shoulders
  for (let j = 0; j < h; j++) {
    const k = Math.max(cut[j] ?? 0, cut[h - 1 - j] ?? 0), lit = j < h * 0.4;
    c.fillStyle = j > h - 4 ? '#93add4' : j > h - 9 ? '#c3d3ec' : '#dde6f5'; c.fillRect(x + k, y + j, w - k * 2, 1);
    if (lit) { c.fillStyle = '#f7faff'; c.fillRect(x + k + 2, y + j, Math.max(0, w - k * 2 - 9 - j), 1); }
  }
  c.fillStyle = '#c3d3ec'; c.fillRect(x + w - 11, y + Math.round(h * 0.55), 5, 1); c.fillRect(x + 6, y + Math.round(h * 0.6), 7, 1);
}
function paint(t: number, dt: number): void {
  const cv = $('farmCanvas') as HTMLCanvasElement | null, c = cv?.getContext('2d'), f = save.farm;
  if (!cv || !c || !f) return;
  c.imageSmoothingEnabled = false;
  const bg = img(SCENE), sheet = img(SHEET);
  if (bg.complete && bg.naturalWidth) c.drawImage(bg, 0, 0); else { c.fillStyle = '#e2e8f4'; c.fillRect(0, 0, W, H); }
  // beds
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = FX + (i % COLS) * PW, y = FY + Math.floor(i / COLS) * PH;
    if (!isOpen(f, i)) { snowLump(c, x - 1, y, PW + 2, PH + 1); continue; }
    c.fillStyle = '#5a3426'; c.fillRect(x + 1, y + 2, PW - 2, PH - 3);
    c.fillStyle = '#6d4130'; for (let k = 0; k < 4; k++) c.fillRect(x + 2, y + 4 + k * 5, PW - 4, 3);
    c.fillStyle = '#8a5840'; for (let k = 0; k < 4; k++) c.fillRect(x + 3 + ((k * 7) % 5), y + 4 + k * 5, 9, 1);
    if (i === look) { c.fillStyle = '#ffd98a'; for (const [a, b, w2, h2] of [[1, 2, 6, 1], [1, 2, 1, 6], [PW - 7, 2, 6, 1], [PW - 2, 2, 1, 6], [1, PH - 2, 6, 1], [1, PH - 7, 1, 6], [PW - 7, PH - 2, 6, 1], [PW - 2, PH - 7, 1, 6]]) c.fillRect(x + a, y + b, w2, h2); }
  }
  // plants, row by row; a merged one stands in the middle of its four beds
  const big = giants(f), under = new Set(big.flatMap(g => [g, g + 1, g + COLS, g + COLS + 1]));
  for (let i = 0; i < COLS * ROWS; i++) {
    const p = f.plots[i], x = FX + (i % COLS) * PW, y = FY + Math.floor(i / COLS) * PH;
    const g = i - COLS - 1 >= 0 && big.includes(i - COLS - 1) ? i - COLS - 1 : -1; // painted with its lower right bed
    if (g >= 0 && sheet.complete) {
      const k = cropOf(f.plots[g]!.c)!.col, beat = Math.max(0, Math.sin(t * 4.6)) > 0.92 ? 1 : 0;
      c.drawImage(sheet, 128 + (k % 2) * 64, (k >> 1) * 64, 64, 64, x - PW + PW - 32 - beat, y + PH - 62 - beat * 2, 64 + beat * 2, 64 + beat * 2);
    }
    if (!p || !sheet.complete) continue;
    if (!under.has(i)) {
      const s = stageOf(p), sway = s && Math.sin(t * 1.3 + i * 1.7) > 0.72 ? 1 : 0; // the leaves lean, the root stays
      const sx = s * 32, sy = cropOf(p.c)!.col * 32, X = x - 2, Y = y - 8;
      c.drawImage(sheet, sx, sy, 32, 18, X + sway, Y, 32, 18);
      c.drawImage(sheet, sx, sy + 18, 32, 14, X, Y + 18, 32, 14);
      if (s === 3 && (t * 1.4 + i * 0.37) % 2 < 0.3) star(c, X + 24, Y + 6);
    }
    if (p.snow) snowLump(c, x + 1, y + 3, PW - 2, PH - 3);
  }
  // ice hole and the float
  if (reel?.at === 'wait' || reel?.at === 'bite') {
    const b = reel.at === 'bite' ? Math.round(Math.sin(t * 26) * 2) + 2 : Math.round(Math.sin(t * 2.4));
    c.fillStyle = '#e8f2ff'; for (let k = 0; k < 14; k++) c.fillRect(POND.x + 1 + k, POND.y - 3 - Math.round(k * 1.7), 1, 2);
    c.fillStyle = '#fff'; c.fillRect(POND.x - 1, POND.y - 1 + b, 4, 2);
    c.fillStyle = '#d8404c'; c.fillRect(POND.x - 1, POND.y - 4 + b, 4, 3);
    if (reel.at === 'bite') { c.fillStyle = '#ffd24a'; c.fillRect(POND.x - 1, POND.y - 24, 4, 10); c.fillRect(POND.x - 1, POND.y - 12, 4, 3); }
  }
  herd();
  walkers.forEach(w => stroll(w, dt));
  for (const w of [...walkers].sort((a, b) => a.y - b.y)) {
    const h = hopPose(w.phase, w.go, 4, t, w.phase % 1), jump = w.joy > 0 ? Math.abs(Math.sin(w.joy * 9)) * 7 : 0;
    c.fillStyle = 'rgba(70,92,140,.35)'; const sw = 18 - Math.round((h.lift + jump) * 0.8); c.fillRect(Math.round(w.x - sw / 2), Math.round(w.y) - 2, sw, 3);
    drawSquash(c, w.cv, Math.round(w.x), Math.round(w.y - h.lift - jump) + 4, 32, h.sx, h.sy, w.face, 0);
    if (w.id === unit && tab === 'units') { c.fillStyle = '#ffd24a'; const y = Math.round(w.y) - 40 + Math.round(Math.sin(t * 3)); c.fillRect(Math.round(w.x) - 4, y, 9, 2); c.fillRect(Math.round(w.x) - 2, y + 2, 5, 2); c.fillRect(Math.round(w.x), y + 4, 1, 1); }
    else if (f.pet.includes(w.id)) heart(c, Math.round(w.x) - 4, Math.round(w.y) - 41 + Math.round(Math.sin(t * 2.4 + w.phase)));
  }
  if (reel?.at === 'pull') paintPull(c, t);
  for (const p of pops) {
    const k = p.t / 1.1, y = p.y - Math.round(18 * (1 - (1 - k) * (1 - k)));
    if (k > 0.85 && Math.floor(t * 20) % 2) continue;
    if (p.icon) { const i = GOODS.indexOf(p.icon); if (i >= 0) goods(c, p.icon, p.x - 20, y - 48); }
    if (p.text) { c.font = '16px "Jersey 15"'; c.textAlign = 'center'; c.fillStyle = '#2a1d33'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(p.text, p.x + a, y + b); c.fillStyle = p.color || '#ffe9a8'; c.fillText(p.text, p.x, y); }
  }
  pops = pops.filter(p => (p.t += dt) < 1.1);
}
function star(c: CanvasRenderingContext2D, x: number, y: number): void { c.fillStyle = '#fff'; c.fillRect(x, y - 2, 1, 5); c.fillRect(x - 2, y, 5, 1); }
function heart(c: CanvasRenderingContext2D, x: number, y: number): void {
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') { c.fillStyle = j < 2 && i < 3 && i > 0 ? '#ff9aac' : '#e8485c'; c.fillRect(x + i, y + j, 1, 1); } }));
}

// ───────── fishing ─────────
interface Reel { at: 'wait' | 'bite' | 'pull'; t: number; fish: FishDef; pull: Pull }
let reel: Reel | undefined, hold = false;
function paintPull(c: CanvasRenderingContext2D, t: number): void {
  const r = reel!, x = 56, y = 14, w = 74, h = 104, in_ = Math.abs(r.pull.fish - r.pull.hook) < HOOK / 2 + 0.02;
  c.fillStyle = '#2a1d33'; c.fillRect(x - 3, y - 3, w + 6, h + 6);
  c.fillStyle = '#dfb96e'; c.fillRect(x - 2, y - 2, w + 4, h + 4);
  ['#2f7fb4', '#256a9f', '#1d578a', '#174676'].forEach((q, i) => { c.fillStyle = q; c.fillRect(x, y + (i * h) / 4, w, h / 4); });
  c.fillStyle = '#4f9cc8'; for (let i = 0; i < 5; i++) { const by = (h - ((t * 14 + i * 23) % h)) | 0; c.fillRect(x + 8 + ((i * 17) % (w - 22)), y + by, 2, 2); }
  const X = x + 2, bw = w - 14, at = (v: number): number => Math.round(y + (1 - v) * h);
  // the net
  const top = at(r.pull.hook + HOOK / 2), nh = Math.round(HOOK * h);
  c.fillStyle = in_ ? 'rgba(130,226,150,.42)' : 'rgba(240,232,210,.26)'; c.fillRect(X, top, bw, nh);
  c.fillStyle = in_ ? '#9af0a8' : '#efe2c0'; c.fillRect(X, top, bw, 2); c.fillRect(X, top + nh - 2, bw, 2); c.fillRect(X, top, 2, nh); c.fillRect(X + bw - 2, top, 2, nh);
  goods(c, r.fish.id, X + bw / 2 - 20 + Math.round(Math.sin(t * 5) * 2), Math.max(y - 6, Math.min(y + h - 34, at(r.pull.fish) - 20)), true);
  // the line
  const lh = Math.round(r.pull.line * (h - 4));
  c.fillStyle = '#14223a'; c.fillRect(x + w - 10, y + 2, 8, h - 4);
  c.fillStyle = r.pull.line < 0.25 ? '#e8485c' : r.pull.line > 0.7 ? '#7ddc8c' : '#f2c14a'; c.fillRect(x + w - 9, y + h - 2 - lh, 6, lh);
}
function tickReel(dt: number): void {
  const r = reel;
  if (!r) return;
  r.t -= dt;
  if (r.at === 'wait' && r.t <= 0) { r.at = 'bite'; r.t = 1.6; SFX.note(); render(); }
  else if (r.at === 'bite' && r.t <= 0) { reel = undefined; showToast('It let go. Your bait is still there.'); render(); }
  else if (r.at === 'pull') {
    stepPull(r.pull, dt, hold, r.fish.speed);
    if (!r.pull.done) return;
    const won = r.pull.done === 1;
    reel = undefined; hold = false;
    if (won) {
      (save.loot ||= {})[r.fish.id] = have(r.fish.id) + 1;
      if (r.fish.gems) save.gems += r.fish.gems;
      SFX.win();
      bumpQuest('fish');
      pop(92, 80, { icon: r.fish.id, text: `${r.fish.name}!` });
      showToast(`Caught a ${r.fish.name}!${r.fish.gems ? ` +${r.fish.gems} gem` : ''}`);
    } else { SFX.deny(); showToast('The line went slack. It swam away!'); }
    persistSave();
    render();
  }
}
function rod(): void {
  const f = save.farm!;
  if (!reel) {
    if (!f.bait) { refuse('No bait left. Every fight you win brings 1.'); return; }
    SFX.click();
    reel = { at: 'wait', t: 1.2 + Math.random() * 2.2, fish: rollFish(z => zoneBeaten(save, z)), pull: newPull() };
  } else if (reel.at === 'bite') {
    f.bait--;
    persistSave();
    SFX.click();
    reel.at = 'pull';
  } else if (reel.at === 'wait') { SFX.click(); reel = undefined; }
  render();
}

// ───────── field ─────────
function touchPlot(i: number, dragging: boolean): void {
  const f = save.farm!, p = f.plots[i], x = FX + (i % COLS) * PW + PW / 2, y = FY + Math.floor(i / COLS) * PH + 6;
  if (!isOpen(f, i)) { if (!dragging) { look = -1; refuse(`Snow lies here. CLEAR SNOW opens more beds.`); } return; }
  if (p?.snow) { delete p.snow; SFX.crunch(2); pop(x, y, { text: 'SWEPT' }); }
  else if (ripe(p)) {
    const g = giantAt(f, i), got = harvest(save, i)!;
    SFX.coins(got.giant);
    bumpQuest('harvest', got.n);
    if (got.giant) { bumpQuest('giant_crop'); pop(FX + (g % COLS + 1) * PW, FY + (Math.floor(g / COLS) + 1) * PH + 8, { icon: got.id, text: `GIANT! +${got.n}` }); }
    else pop(x, y, { icon: got.id, text: '+1' });
  } else if (!p) {
    if (!plant(save, i, seed)) { if (!dragging) refuse(`Seeds cost ${cropOf(seed)!.seed}\u00a0G`); return; }
    SFX.note();
    pop(x, y, { text: `-${cropOf(seed)!.seed} G`, color: '#ffb0a8' });
  } else if (dragging) return;
  else SFX.click();
  look = i;
  persistSave();
  render();
}
function harvestAll(): void {
  const f = save.farm!;
  let n = 0;
  for (let i = 0; i < f.plots.length; i++) {
    const g = giantAt(f, i), got = harvest(save, i);
    if (!got) continue;
    n += got.n;
    if (got.giant) bumpQuest('giant_crop');
    const at = got.giant ? g : i;
    pop(FX + (at % COLS + (got.giant ? 1 : 0.5)) * PW, FY + (Math.floor(at / COLS) + (got.giant ? 1 : 0)) * PH + 6, { icon: got.id, text: got.giant ? `GIANT! +${got.n}` : '+1' });
  }
  if (!n) return;
  bumpQuest('harvest', n);
  SFX.coins(true);
  persistSave();
}

// ───────── units ─────────
function bond(id: string, xp: number): boolean {
  const was = getBondLevel(save.unitBonds[id] || 0);
  save.unitBonds[id] = (save.unitBonds[id] || 0) + xp;
  const up = getBondLevel(save.unitBonds[id]) > was, w = walkers.find(q => q.id === id);
  if (w) { w.joy = 1.05; pop(w.x, w.y - 30, { text: up ? 'BOND UP!' : `+${xp} BOND`, color: '#ffb3c4' }); }
  if (up) { SFX.win(); showToast(`♥ ${getUnitById(id).name} is at BOND LV.${getBondLevel(save.unitBonds[id])}: room for 2 more lessons!`); } else SFX.heal();
  return up;
}
function touchUnit(w: Walker): void {
  const f = save.farm!;
  unit = w.id;
  if (f.pet.includes(w.id)) { f.pet = f.pet.filter(x => x !== w.id); if (getBondLevel(save.unitBonds[w.id] || 0) < 5) bond(w.id, PET_BOND); else { w.joy = 1.05; SFX.heal(); } persistSave(); }
  else SFX.click();
  w.rest = 2; w.tx = w.x; w.ty = w.y;
  if (tab !== 'units' && !reel) tab = 'units';
  render();
}

// ───────── panel ─────────
export function farmAct(a: string, v = ''): void {
  const f = save.farm!;
  if (a === 'tab') { if (reel?.at === 'pull') return; SFX.click(); reel = undefined; tab = v as typeof tab; }
  else if (a === 'seed') { SFX.click(); seed = v as CropId; look = -1; }
  else if (a === 'all') harvestAll();
  else if (a === 'grow') {
    if (!expand(save)) { refuse(`Not enough coins (need ${GROW_COST[SIZES.indexOf(f.size)]}\u00a0G)`); return; }
    SFX.pay(); SFX.crunch(3); persistSave(); showToast(`The field has ${f.size} beds now!`);
  } else if (a === 'unit') { SFX.click(); unit = v; }
  else if (a === 'teach') {
    const lv = getBondLevel(save.unitBonds[unit] || 0), c = cropFor(v as Stat), n = lessonCost(careOf(f, unit, v as Stat));
    if (!teach(save, unit, v as Stat, lv)) { refuse(learned(f, unit) >= roomFor(lv) ? 'Raise the bond first: every heart makes room for 2 lessons.' : `Needs ${n} ${c.name}`); return; }
    SFX.learn(); bumpQuest('raise'); persistSave();
    const w = walkers.find(q => q.id === unit);
    if (w) { w.joy = 1.05; pop(w.x, w.y - 30, { text: `${STAT_TEXT[v as Stat].name} UP!` }); }
  } else if (a === 'treat') {
    const food = HEART_FOOD.find(x => x.id === v);
    if (!food || !have(v) || getBondLevel(save.unitBonds[unit] || 0) >= 5) return;
    if (!(save.loot![v] -= 1)) delete save.loot![v];
    bond(unit, food.bond); bumpQuest('gift'); persistSave();
  } else if (a === 'reset') {
    const n = unteach(save, unit);
    SFX.close(); persistSave(); showToast(`${n} crops are back in your store`);
  } else if (a === 'rod') { rod(); return; }
  render();
}
const tag = (g: string): string => { const s = COLOR_GROUP_STYLE[g as keyof typeof COLOR_GROUP_STYLE]; return `<span class="unit-col-tag" style="background:${s.bg}; border-color:${s.rim}; color:${s.rim};">${COLOR_WORD[g]}</span>`; };

function fieldPanel(): string {
  const f = save.farm!, p = look >= 0 ? f.plots[look] : null, c = cropOf(p?.c || seed)!, cost = GROW_COST[SIZES.indexOf(f.size)];
  const n = f.plots.filter(q => ripe(q) && !q!.snow).length;
  const info = p
    ? `<b>${c.name}</b> ${Math.floor(p.g)}/${c.need} ${tag(c.color)} ${growthOf(f, look) > 1 ? `<span class="farm-good">+${Math.round((growthOf(f, look) - 1) * 100)}% from neighbours</span>` : 'no other colour next to it'}`
    : `<b>${c.name}</b> grows when ${tag(c.color)} blocks break in your fights. Teaches <b>${STAT_TEXT[c.teaches].name}</b>.`;
  return `<div class="farm-seeds">${CROPS.map(x => `<button class="icon-tile ${x.id === seed ? 'sel' : ''}" title="${x.name}" onclick="farmAct('seed','${x.id}')">${pic(x.id)}<span class="slot-badge">x${have(x.id)}</span></button>`).join('')}</div>
    <div class="info-text">${info}<br><small>Tap a bed: plant for ${c.seed}\u00a0G, harvest, sweep snow. Mixed colours grow faster, a ripe 2x2 of one crop turns GIANT.</small></div>
    <div class="info-actions">${cost === undefined ? '' : `<button class="px-btn" onclick="farmAct('grow')">CLEAR SNOW ${cost}\u00a0G</button>`}<button class="px-btn btn-gold" ${n ? '' : 'disabled'} onclick="farmAct('all')">HARVEST${n ? ` ${n}` : ''}</button></div>`;
}
function unitPanel(): string {
  const f = save.farm!, u = getUnitById(unit), xp = save.unitBonds[unit] || 0, lv = getBondLevel(xp), used = learned(f, unit), room = roomFor(lv);
  const ids = [...new Set([...save.deck, ...save.unlockedUnits])], next = BOND_THRESHOLDS[lv], from = BOND_THRESHOLDS[lv - 1] || 0;
  const row = (s: Stat): string => {
    const n = careOf(f, unit, s), c = cropFor(s), need = lessonCost(n), ok = n < STAT_MAX && used < room && have(c.id) >= need;
    return `<div class="farm-stat"><b>${STAT_TEXT[s].name}</b><span class="farm-pips">${Array.from({ length: STAT_MAX }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>+${n * STAT_PCT}% ${STAT_TEXT[s].what}</small>
      <button class="px-btn ${ok ? 'btn-sage' : 'dim'}" ${n >= STAT_MAX ? 'disabled' : ''} onclick="farmAct('teach','${s}')">${n >= STAT_MAX ? 'MAX' : `${pic(c.id)}<span class="${have(c.id) < need ? 'short' : ''}">${need}</span>`}</button></div>`;
  };
  const treats = HEART_FOOD.filter(x => have(x.id));
  return `<div class="farm-strip">${ids.map(id => { const x = COLOR_GROUP_STYLE[getUnitColorGroup(getUnitById(id))]; return `<button class="icon-tile ${id === unit ? 'sel' : ''}" style="background-color:${x.bg};border-color:${x.rim}" title="${esc(getUnitById(id).name)}" onclick="farmAct('unit','${id}')"><canvas class="px" data-unit="${id}" width="32" height="32"></canvas></button>`; }).join('')}</div>
    <div class="farm-name"><b>${esc(u.name)}</b><span>♥ ${lv}${lv < 5 ? ` <small>${xp - from}/${next - from}</small>` : ' MAX'}</span><span>LESSONS ${used}/${room}</span>${used ? `<button class="px-btn" onclick="farmAct('reset')">↺</button>` : ''}</div>
    ${row('power')}${row('talent')}${row('spirit')}
    <div class="farm-treats"><small>${lv >= 5 ? 'Best friends: the bond is full.' : treats.length ? 'TREATS:' : 'Pumpkins and fish are treats: they raise the bond.'}</small>${lv >= 5 ? '' : treats.map(x => `<button class="px-btn" title="${LOOT_BY_ID[x.id].name}" onclick="farmAct('treat','${x.id}')">${pic(x.id)}<span>♥+${x.bond}</span></button>`).join('')}</div>`;
}
function fishPanel(): string {
  const f = save.farm!, at = reel?.at;
  const text = at === 'pull' ? '<b>Hold anywhere</b> to lift the net, let go to lower it. Keep the fish inside until the line is full!'
    : at === 'bite' ? '<b>A BITE! Pull now!</b>' : at === 'wait' ? 'Quiet now. Wait until the float dips...' : `Every fight you win brings 1 bait (up to ${BAIT_MAX}). Fish are treats for your units, or sell them in the Item Shop.`;
  return `<div class="farm-seeds">${FISH.map(x => { const open = !x.zone || zoneBeaten(save, x.zone); return `<span class="icon-tile ${open ? '' : 'locked'}" title="${open ? x.name : `Beat the Zone ${x.zone} guardian`}"><canvas class="px ic-12-2x ${open ? '' : 'mystery-silhouette'}" data-icon="${x.id}" width="12" height="12"></canvas>${open ? `<span class="slot-badge">x${have(x.id)}</span>` : `<span class="slot-badge">Z${x.zone}</span>`}</span>`; }).join('')}</div>
    <div class="info-text">${text}</div>
    <div class="info-actions"><span class="info-price">${pic('bait')} <b class="${f.bait ? '' : 'short'}">${f.bait}/${BAIT_MAX}</b></span><button class="px-btn ${at === 'bite' ? 'btn-berry' : 'btn-gold'} farm-rod" ${!at && !f.bait ? 'disabled' : ''} ${at === 'pull' ? 'data-hold' : `onclick="farmAct('rod')"`}>${at === 'pull' ? 'HOLD' : at === 'bite' ? 'PULL!' : at === 'wait' ? 'STOP' : 'CAST THE LINE'}</button></div>`;
}
let stripX = 0;
function render(): void {
  const body = $('farmPanel'), tabs = $('farmTabs');
  if (!body || !tabs || !save.farm) return;
  stripX = body.querySelector('.farm-strip')?.scrollLeft ?? stripX;
  tabs.innerHTML = ([['field', 'FIELD'], ['units', 'UNITS'], ['fish', 'FISHING']] as const).map(([k, n]) => `<button class="inv-filter-btn ${tab === k ? 'active' : ''}" onclick="farmAct('tab','${k}')">${n}</button>`).join('');
  body.dataset.tab = tab;
  body.innerHTML = tab === 'field' ? fieldPanel() : tab === 'units' ? unitPanel() : fishPanel();
  const strip = body.querySelector('.farm-strip');
  if (strip) strip.scrollLeft = stripX;
  body.querySelectorAll<HTMLCanvasElement>('[data-unit]').forEach(el => drawUnitIcon(el, el.dataset.unit!));
  const coins = $('farmCoins');
  if (coins) coins.textContent = String(save.coins);
  hydrateAllIcons();
}
export function renderFarmScreen(): void {
  save.farm ||= newFarm();
  render();
  last = 0;
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(now: number): void {
  raf = 0;
  if (!shown()) return;
  raf = requestAnimationFrame(frame);
  if (!last) last = now;
  // 30 pictures a second while a fish pulls, 15 otherwise
  if (now - drawn < (reel?.at === 'pull' ? 30 : 62)) return;
  drawn = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tickReel(dt);
  paint(now / 1000, dt);
}

export function initFarmInputs(): void {
  const scene = $('farmScene'), cv = $('farmCanvas'), screen = $('farmScreen');
  if (!scene || !cv || !screen) return;
  let down = -1;
  const at = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const bed = (x: number, y: number): number => { const a = Math.floor((x - FX) / PW), b = Math.floor((y - FY) / PH); return a >= 0 && a < COLS && b >= 0 && b < ROWS ? b * COLS + a : -1; };
  scene.addEventListener('pointerdown', e => {
    if (!save.farm) return;
    if (reel) { if (reel.at === 'bite') rod(); return; }
    const [x, y] = at(e), i = bed(x, y);
    if (i >= 0) { down = i; tab = 'field'; touchPlot(i, false); return; }
    const w = [...walkers].sort((a, b) => b.y - a.y).find(q => Math.abs(q.x - x) < 15 && y < q.y + 5 && y > q.y - 38);
    if (w) { touchUnit(w); return; }
    if (x > 128 && y > 60 && y < 121) { tab = 'fish'; SFX.click(); render(); }
  });
  // one stroke works along a row of beds
  scene.addEventListener('pointermove', e => {
    if (down < 0 || !save.farm) return;
    const i = bed(...at(e));
    if (i >= 0 && i !== down) { down = i; touchPlot(i, true); }
  });
  screen.addEventListener('pointerdown', e => { if (reel?.at === 'pull' && !(e.target as HTMLElement).closest('.lobby-top')) { hold = true; e.preventDefault(); } });
  const up = (): void => { hold = false; down = -1; };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('blur', up);
  window.addEventListener('keydown', e => { if (e.code === 'Space' && shown() && reel) { e.preventDefault(); if (reel.at === 'bite' && !e.repeat) rod(); else if (reel.at === 'pull') hold = true; } });
  window.addEventListener('keyup', e => { if (e.code === 'Space') hold = false; });
}
export const farmDebug = (): { reel?: Reel; hold: (v: boolean) => void } => ({ reel, hold: v => { hold = v; } });
