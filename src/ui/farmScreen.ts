/**
 * MY FARM (PATCH 280, own land since 282): a clearing of 476 x 462 art px that is dragged around, with beds and buildings, the hero who
 * walks to every job and does it (farmHand.ts, PATCH 289), the units who live in their lodge, and one fixed panel under it (FIELD / BUILD / DECOR / UNITS / FISH). All rules are in src/data/farm.ts.
 */
import { seasonAir } from '../graphics/seasonAir';
import { coverSound, SFX } from '../audio/sfx';
import {
  asleep, clearWild, moveDecor, seasonOf, SEASONS, seasonsOpen, setSeason, wildCrop, wildKind, wildNow, type Season, type FarmSave,
  baitMax, BUILD_MAX, buildAt, buyDecor, DECOR, decorAt, decorCount, decorOf, DECOR_MAX, sellDecor, buildCost, buildOf, BUILDS, bedMax, beds, canPlace, careOf, cellsOf, COLS, compost, cropFor, cropOf, CROPS, FARM_LEVEL, FISH, giantAt, giants, growthOf, guarded, harvest,
  HEART_FOOD, HOOK, isFree, learned, lessonCost, lvOf, newFarm, newPull, petBond, plant, raiseBuilding, ripe, rollFish, roomFor, ROWS, stageOf, STAT_MAX, STAT_PCT, STAT_TEXT,
  stepPull, teach, till, unteach, type BuildId, type CropId, type FishDef, type Plot, type Pull, type Stat
} from '../data/farm';
import { zoneBeaten } from '../data/craft';
import { LOOT_BY_ID } from '../data/exploreData';
import { getBondLevel, BOND_THRESHOLDS } from '../data/tavernData';
import { COLOR_GROUP_STYLE, getUnitById, getUnitColorGroup } from '../data/units';
import { evoCrops, evolve, evoNeed, EVO_BOND, EVO_CROPS, EVO_LESSONS, EVO_PCT, isEvolved, unitName } from '../data/evolution';
import { evolving, paintEvolve, skipEvolve, startEvolve } from './evolveScene';
import { drawUnitIcon, EMBLEM_SHEET, UNIT_SHEET } from '../graphics/blockArt';
import { sharedImage } from '../graphics/assetLoader';
import { drawSquash, easeToward, hopPose } from '../graphics/motion';
import { bakeShade, groundShade, shadeOver, shadeWalker, SUN_X, SUN_Y, type Thing } from '../graphics/farmShade';
import { addJob, bringHand, clearHand, hand, handAt, handShape, jobAt, jobs, paintHand, tickHand, walkTo, warmHand } from './farmHand';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { goodsTile, hasGoodsArt, winterImage } from '../graphics/winterArt';
import { bumpQuest } from '../state/questState';
import { persistSave, save } from '../state/saveStore';
import { isCampQuestLocked } from './lobbyScreen';
import { refuse, showScreen, showToast } from './screenManager';

const TUFTS = 'assets/farm/tufts.webp', WOODS = 'assets/farm/wild.webp', SCENE = 'assets/farm/land.webp', SHEET = 'assets/farm/farm.webp', HOMES = 'assets/farm/build.webp', TRIM = 'assets/farm/decor.webp';
const LAND = 476, LANDH = 462, FX = 42, FY = 84, PW = 28, PH = 25; // land size, upper left cell and cell size in art px
let W = 185, H = 208, camX = 130, camY = 120; // what the window shows
/** CSS px of one art px: near 1.4, in whole pixels of this screen, so the squares stay square. */
function zoom(): number {
  const real = (window.devicePixelRatio || 1) * (Number(getComputedStyle(document.documentElement).getPropertyValue('--app-zoom')) || 1);
  return Math.max(1, Math.round(real * 1.4)) / real < 1.2 ? 2 / real : Math.round(real * 1.4) / real;
}
/** Column of build.webp for a building and its level: it looks grander at level 3 and 5. */
const LOOK: Record<BuildId, number[]> = { house: [0, 0, 1, 1, 2], scare: [3, 3, 4, 4, 5], pond: [6, 6, 7, 7, 8], barn: [9, 9, 10, 10, 11], mill: [12, 12, 13, 13, 14], season: [15, 16, 16, 17, 17] };
const cellX = (i: number): number => FX + (i % COLS) * PW, cellY = (i: number): number => FY + Math.floor(i / COLS) * PH;
const pan = (x: number, y: number): void => { camX = Math.max(0, Math.min(LAND - W, x)); camY = Math.max(0, Math.min(LANDH - H, y)); };
const focus = (x: number, y: number): void => pan(x - W / 2, y - H / 2);
/** The spot of the ice hole in the pond picture. */
const hole = (): { x: number; y: number } => { const at = save.farm?.build.pond?.at ?? 0; return { x: cellX(at) + (save.farm?.build.pond?.flipped?22:34), y: cellY(at) + 28 }; };
const $ = (id: string): HTMLElement | null => document.getElementById(id);
const shown = (): boolean => !!$('farmScreen')?.classList.contains('active');
export const farmReady = (): boolean => save.level >= FARM_LEVEL && !isCampQuestLocked();
const img = (p: string): HTMLImageElement => sharedImage(import.meta.env.BASE_URL + p);
const esc = (s: string): string => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const pic = (id: string): string => `<canvas class="px ic-12-2x" data-icon="${id}" width="12" height="12"></canvas>`;
const have = (id: string): number => save.loot?.[id] || 0;
const COLOR_WORD: Record<string, string> = { crimson: 'RED', frost: 'BLUE', emerald: 'GREEN', gold: 'GOLD' };

type Tool = CropId | 'axe' | 'hoe' | 'compost';
const handTool = (): Tool => tool;
let tab: 'field' | 'build' | 'decor' | 'units' | 'fish' = 'field';
let tool: Tool = 'crop_red', site: BuildId = 'house', trim = 'lamp', held = -1, placing = false, moving = -1, unit = '', look = -1, raf = 0, last = 0, drawn = 0;

// ───────── village button ─────────
export function farmFab(): void {
  const b = $('farmFab');
  if (!b) return;
  b.style.display = farmReady() ? '' : 'none';
  const n = save.farm?.plots.filter(p => ripe(p) && !(p as Plot).snow).length || 0, m = $('farmBadge')!;
  m.classList.toggle('on', n > 0 || !save.farm);
  m.textContent = save.farm ? String(n) : '!';
}
export function openFarm(): void {
  if (!farmReady()) { refuse(`🔒 The farm opens at hero LV.${FARM_LEVEL}`); return; }
  save.farm ||= newFarm();
  SFX.open();
  look = -1;
  if (!save.unlockedUnits.includes(unit)) unit = save.deck[0];
  walkers = []; landings = []; falls = []; follow = false;
  clearHand(); const d = yard(1)[0]; bringHand(d.x, d.y); warmHand();
  placing = false; held = -1;
  const at = save.farm.plots.findIndex(p => p !== null);
  requestAnimationFrame(() => { fit(); focus(cellX(Math.max(0, at)) + PW, cellY(Math.max(0, at)) + PH); });
  showScreen('farmScreen');
  const dressed = save.farm;
  for (const x of seasonsOpen(dressed)) for (const path of [SCENE, HOMES, TRIM]) dress(path, x.id); // ready before the engine turns
  img(WOODS); img(TUFTS); img(SHADE); sharedImage(EMBLEM_SHEET);
}
export function closeFarm(): void {
  coverSound(true);
  for (const j of jobs.splice(0)) perform(j, true); // what was asked for is done, without its noise, even if the player leaves
  coverSound(false);
  clearHand();
  SFX.close();
  reel = undefined;
  persistSave();
  showScreen('lobbyScreen');
}

// ───────── the meadow ─────────
interface Walker { id: string; x: number; y: number; tx: number; ty: number; face: number; go: number; phase: number; joy: number; out: boolean; cv: HTMLCanvasElement }
let walkers: Walker[] = [];
/** The units are no cattle: they live in the Unit Lodge, or with the hero in the Farmhouse until it is built (PATCH 289). */
const homeId = (): BuildId => save.farm?.build.barn ? 'barn' : 'house';
function door(): { x: number; y: number } { const at = save.farm?.build[homeId()]?.at ?? 0; return { x: cellX(at) + PW + (save.farm?.build[homeId()]?.flipped?14:-14), y: cellY(at) + PH * 2 - 4 }; }
interface Pop { x: number; y: number; t: number; text?: string; icon?: string; color?: string }
let pops: Pop[] = [];
const pop = (x: number, y: number, o: Partial<Pop>): void => { pops.push({ x: Math.max(camX + (o.text && o.text.length > 5 ? 38 : 16), Math.min(camX + W - 40, x)), y: Math.max(camY + 48, y), t: 0, ...o }); };
/** Free ground around the door, nearest first: that is where they line up when they are called out. */
function yard(n: number): { x: number; y: number }[] {
  const f = save.farm!, d = door(), at = f.build[homeId()]!.at;
  /** Trees one and two rows further down would hide whoever stands here. */
  const away = (q: { i: number; x: number; y: number }): number => Math.hypot(q.x - d.x, (q.y - d.y - 22) * 1.3) + [1, 2].filter(k => f.wild.includes(q.i + COLS * k)).length * 130 + [-1, 1].filter(k => f.wild.includes(q.i + k)).length * 45;
  const near: { x: number; y: number }[] = f.plots.map((_, i) => i).filter(i => isFree(f, i) && (Math.floor(i / COLS) > Math.floor(at / COLS) || Math.abs(i % COLS - at % COLS) > 1)).map(i => ({ i, x: cellX(i) + PW / 2, y: cellY(i) + PH - 5 })).sort((a, b) => away(a) - away(b)).slice(0, n);
  while (near.length < n) near.push({ x: d.x + (near.length % 3 - 1) * 24, y: d.y + 16 + near.length * 3 });
  return near;
}
let zoomed = 0;
window.addEventListener('resize', () => { zoomed = 0; });
/** The canvas always shows exactly what fits into its window. */
function fit(): void {
  const box = $('farmScene'), cv = $('farmCanvas') as HTMLCanvasElement | null;
  if (!box || !cv || !box.clientWidth) return;
  const z = zoomed ||= zoom(), w = Math.min(LAND, Math.ceil(box.clientWidth / z)), h = Math.min(LANDH, Math.ceil(box.clientHeight / z));
  if (w === cv.width && h === cv.height) return;
  W = cv.width = w; H = cv.height = h;
  cv.style.width = `${w * z}px`; cv.style.height = `${h * z}px`;
  pan(camX, camY);
}
function herd(): void {
  const ids = [...new Set(save.deck)];
  const sheet = sharedImage(UNIT_SHEET);
  if (!sheet.complete || !sheet.naturalWidth || walkers.map(w => w.id).join() === ids.join()) return;
  const d = door();
  walkers = ids.map((id, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    drawUnitIcon(cv, id);
    return { id, x: d.x, y: d.y, tx: d.x, ty: d.y, face: 1, go: 0, phase: i * 0.37, joy: 0, out: false, cv };
  });
}
/** UNITS calls them out: they come through the door one after the other and stand still. On every other page they are at home. */
function stroll(w: Walker, dt: number): void {
  const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
  if (d < 1.5) { w.go = easeToward(w.go, 0, dt); if (tab !== 'units') w.out = false; }
  else {
    w.go = easeToward(w.go, 1, dt);
    const s = Math.min(d, (tab === 'units' ? 62 : 90) * Math.max(0.25, w.go) * dt);
    w.x += (dx / d) * s; w.y += (dy / d) * s;
    if (Math.abs(dx) > 2) w.face = easeToward(w.face, Math.sign(dx), dt);
    w.phase += dt * 2.6;
  }
  w.joy = Math.max(0, w.joy - dt);
}
let called = '';
function callOut(): void {
  const d = door(), out = tab === 'units', key = `${out}|${Math.round(d.x)}|${Math.round(d.y)}|${save.farm!.plots.filter(p => p !== null).length}|${walkers.length}`;
  if (key === called) return;
  called = key;
  const at = yard(walkers.length);
  walkers.forEach((w, i) => { if (out) { if (!w.out) { w.x = d.x; w.y = d.y; w.out = true; } w.tx = at[i].x; w.ty = at[i].y; } else { w.tx = d.x; w.ty = d.y; } });
}

// ───────── painting ─────────
const dark = document.createElement('canvas');
dark.width = dark.height = 40;
function goods(c: CanvasRenderingContext2D, id: string, x: number, y: number, shade = false): void {
  const [file, cols, n] = goodsTile(id), i = winterImage(file);
  if (!i.complete || n < 0) return;
  const sx = (n % cols) * 40, sy = Math.floor(n / cols) * 40;
  if (!shade) { c.drawImage(i, sx, sy, 40, 40, x, y, 40, 40); return; }
  const d = dark.getContext('2d')!;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, 40, 40); d.drawImage(i, sx, sy, 40, 40, 0, 0, 40, 40);
  d.globalCompositeOperation = 'source-in'; d.fillStyle = '#123258'; d.fillRect(0, 0, 40, 40);
  c.drawImage(dark, x, y);
}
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
/** A sheet in the clothes of a season: land.webp, land-spring.webp, land-autumn.webp. */
const dress = (path: string, s: Season): HTMLImageElement => img(s === 'winter' ? path : path.replace('.webp', `-${s}.webp`));
/** The change of season spreads as a circle from the engine. */
let wipe: { from: Season; x: number; y: number; r: number } | undefined;
const RIM: Record<Season, string> = { winter: '#b9c6e0', spring: '#6f9a4e', summer: '#4a8a40', autumn: '#8f7326' };
const SHEET_ROWS: Season[] = ['spring', 'autumn', 'winter', 'summer']; // rows of wild.webp and tufts.webp
const seasonAt = (x: number, y: number): Season => wipe && Math.hypot(x - wipe.x, (y - wipe.y) * 1.2) > wipe.r ? wipe.from : seasonOf(save.farm);
/**
 * Depth of the ground (PATCH 286, owner's reference picture): everything that stands throws one flat, slanted shadow, leaves of the
 * forest dapple the edges, and shadows of clouds sail over the land. All of it is gathered in one colour first, so shadows that
 * overlap never get darker.
 */
const SHADE = `${import.meta.env.BASE_URL}assets/farm/shade.webp`, NIGHT: Record<Season, string> = { winter: '92,124,192', spring: '26,82,110', summer: '16,70,98', autumn: '92,44,64' };
const pool = document.createElement('canvas');
function gather(draw: (s: CanvasRenderingContext2D) => void, c: CanvasRenderingContext2D, rgb: string, a: number): void {
  if (pool.width !== W || pool.height !== H) { pool.width = W; pool.height = H; }
  const s = pool.getContext('2d')!;
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H); s.imageSmoothingEnabled = false;
  draw(s);
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = `rgb(${rgb})`; s.fillRect(0, 0, W, H);
  c.globalAlpha = a; c.drawImage(pool, Math.round(camX), Math.round(camY)); c.globalAlpha = 1;
}
const darkness = (now: Season): number => now === 'winter' ? 0.36 : 0.5;
/** Everything that stands on the land, for the shadows; what is still falling out of the sky has none yet. */
function bodies(f: FarmSave, now: Season, up: Set<string>): Thing[] {
  const all: Thing[] = [], homes = dress(HOMES, now), trims = dress(TRIM, now), woods = img(WOODS), sheet = img(SHEET), row = SHEET_ROWS.indexOf(now) * 64;
  for (const i of f.wild) all.push({ key: 'w' + i, img: woods, sx: wildKind(i) * 64, sy: row, size: 64, x: cellX(i) + PW / 2 + ((i * 13) % 5) - 2, foot: cellY(i) + PH - ((i * 7) % 4), up: 62, body: 'round' });
  for (const b of BUILDS) { const q = f.build[b.id]; if (q && !up.has(b.id)) { const col = LOOK[b.id][q.lv - 1]; all.push({ key: b.id, flipped:q.flipped, img: homes, sx: col * 64, sy: 0, size: 64, x: cellX(q.at) + (b.w * PW) / 2, foot: cellY(q.at) + b.h * PH - (b.id === 'pond' ? 4 : 0), up: 62, body: b.id === 'pond' ? 'flat' : b.id === 'house' || b.id === 'barn' ? 'house' : b.id === 'season' || col === 12 ? 'box' : 'round' }); } }
  for (const [id, i] of f.decor) { if (id === 'path' || up.has('at' + i)) continue; const k = DECOR.findIndex(d => d.id === id); all.push({ key: 'at' + i, img: trims, sx: (k % 10) * 64, sy: Math.floor(k / 10) * 64, size: 64, x: cellX(i) + PW / 2, foot: cellY(i) + PH, up: 62, body: 'round' }); }
  const big = giants(f), under = new Set(big.flatMap(g => [g, g + 1, g + COLS, g + COLS + 1]));
  for (const g of big) { const k = cropOf((f.plots[g] as Plot).c)!.col; all.push({ key: 'g' + g, img: sheet, sx: 128 + (k % 2) * 64, sy: (k >> 1) * 64, size: 64, x: cellX(g) + PW, foot: cellY(g) + PH * 2, up: 62, body: 'round' }); }
  f.plots.forEach((p, i) => { if (p && !p.snow && !under.has(i) && stageOf(p) && !(stageOf(p) === 3 && wildCrop(p.c))) all.push({ key: 'c' + i, img: sheet, sx: stageOf(p) * 32, sy: cropOf(p.c)!.col * 32, size: 32, x: cellX(i) + PW / 2, foot: cellY(i) + PH, up: 32, body: 'round' }); });
  return all.filter(q => q.img.complete && q.img.naturalWidth);
}
function castShadows(c: CanvasRenderingContext2D, f: FarmSave, t: number, now: Season): void {
  const X = Math.round(camX), Y = Math.round(camY), shade = img(SHADE), up = new Set(landings.filter(q => q.t < FALL).map(q => q.key));
  const ready = [dress(HOMES, now), dress(TRIM, now), img(WOODS), img(SHEET)].filter(i => i.complete && i.naturalWidth).length;
  const sign = [now, ready, f.wild.join(), BUILDS.map(b => { const q = f.build[b.id]; return q ? q.at + '.' + q.lv + '.' + !!q.flipped : ''; }).join(), f.decor.join(), [...up].join(), f.plots.map(p => p ? p.c[5] + stageOf(p) + (p.snow ? 's' : '') : '').join()].join('|');
  bakeShade(sign, LAND, LANDH, NIGHT[now], () => bodies(f, now, up));
  gather(s => {
    if (shade.complete && shade.naturalWidth) s.drawImage(shade, 476, 0, 476, 462, Math.round(Math.sin(t * 0.7) * 1.6) - X, Math.round(Math.sin(t * 0.45 + 1)) - Y, 476, 462);
    s.drawImage(groundShade, -X, -Y);
    // whoever walks: the figure laid down on the ground, away from the sun
    const lie = (x: number, y: number, lift: number, face: number, cv: CanvasImageSource, w: number, h: number, ox: number, oy: number): void => {
      s.setTransform(face, 0, -SUN_X, -SUN_Y * 1.5, Math.round(x + lift * SUN_X) - X, Math.round(y + lift * SUN_Y) - Y); s.drawImage(cv, -ox, -oy, w, h);
    };
    for (const w of walkers) if (w.out) lie(w.x, w.y, w.joy > 0 ? Math.abs(Math.sin(w.joy * 9)) * 7 : 0, w.face < 0 ? -1 : 1, w.cv, 32, 32, 16, 32);
    const m = handShape(t);
    lie(hand.x, hand.y, m.lift, m.face, m.cv, m.cv.width, m.cv.height, m.x, m.y);
  }, c, NIGHT[now], darkness(now));
}
function cloudShade(c: CanvasRenderingContext2D, t: number, now: Season): void {
  const shade = img(SHADE);
  if (!shade.complete || !shade.naturalWidth) return;
  const dx = Math.round(t * 5) % 476 - Math.round(camX), dy = Math.round(t * 1.6) % 462 - Math.round(camY);
  gather(s => { for (const x of [dx - 476, dx, dx + 476]) for (const y of [dy - 462, dy, dy + 462]) if (x < W && x > -476 && y < H && y > -462) s.drawImage(shade, 0, 0, 476, 462, x, y, 476, 462); }, c, NIGHT[now], now === 'winter' ? 0.17 : 0.27);
}
function paint(t: number, dt: number): void {
  const cv = $('farmCanvas') as HTMLCanvasElement | null, c = cv?.getContext('2d'), f = save.farm;
  if (!cv || !c || !f) return;
  fit();
  c.imageSmoothingEnabled = false;
  c.setTransform(1, 0, 0, 1, -Math.round(camX), -Math.round(camY));
  if (wipe && (wipe.r += dt * (90 + wipe.r * 1.6)) > 620) wipe = undefined;
  const now = seasonOf(f), bg = dress(SCENE, now), sheet = img(SHEET), woods = img(WOODS);
  if (bg.complete && bg.naturalWidth) {
    if (wipe) {
      c.drawImage(dress(SCENE, wipe.from), 0, 0);
      // stepped rows instead of a clip: a crisp pixel edge
      const R = wipe.r, ox = Math.round(wipe.x), top = Math.max(0, Math.floor(wipe.y - R / 1.2)), end = Math.min(LANDH, Math.ceil(wipe.y + R / 1.2));
      for (let y = top; y < end; y += 3) { const half = Math.sqrt(Math.max(0, R * R - ((y - wipe.y) * 1.2) ** 2)) | 0, x0 = Math.max(0, ox - half), w = Math.min(LAND, ox + half) - x0; if (w > 0) { c.drawImage(bg, x0, y, w, 3, x0, y, w, 3); c.fillStyle = '#fff6cf'; c.fillRect(x0, y, 2, 3); c.fillRect(x0 + w - 2, y, 2, 3); } }
    } else c.drawImage(bg, 0, 0);
  } else { c.fillStyle = '#e2e8f4'; c.fillRect(0, 0, LAND, LANDH); }
  const seen = (y: number): boolean => y > camY - 6 && y < camY + H + 70;
  const path = new Set(f.decor.filter(d => d[0] === 'path').map(d => d[1]));
  for (const i of path) if (seen(cellY(i))) paving(c, i, path);
  // soft ground: tufts, flowers, leaves and snow on the open cells, the grass sways in the wind
  const soft = img(TUFTS);
  if (soft.complete && soft.naturalWidth) f.plots.forEach((_, i) => {
    const h = (i * 73 + Math.floor(i / COLS) * 31) % 17;
    if (!seen(cellY(i)) || h > 7 || !isFree(f, i)) return;
    for (let k = 0; k < (h < 2 ? 2 : 1); k++) {
      const x = cellX(i) + ((i * 11 + k * 17) % 13) - 8, y = cellY(i) + ((i * 5 + k * 13) % 14) - 13, s = seasonAt(x + 16, y + 24), row = SHEET_ROWS.indexOf(s);
      if (s === 'winter' && h > 4) return;
      const kind = (i * 7 + k * 3 + h) % (s === 'winter' ? 4 : 6), still = row === 1 && (kind === 3 || kind === 5) || row === 2 && kind === 2, lean = still ? 0 : Math.round(Math.sin(t * 1.5 - x * 0.035 + y * 0.01));
      c.drawImage(soft, kind * 32, row * 32 + 24, 32, 8, x, y + 24, 32, 8);
      c.drawImage(soft, kind * 32, row * 32, 32, 24, x + lean, y, 32, 24);
    }
  });
  // beds: neighbours grow together into one field
  f.plots.forEach((p, i) => {
    if (p === null) return;
    const x = cellX(i), y = cellY(i), col = i % COLS, bed = (n: number, ok: boolean): boolean => ok && f.plots[n] !== null;
    if (!seen(y)) return;
    const l = bed(i - 1, col > 0) ? 0 : 1, r = bed(i + 1, col < COLS - 1) ? 0 : 1, u = bed(i - COLS, i >= COLS) ? 0 : 1, d = bed(i + COLS, i < COLS * (ROWS - 1)) ? 0 : 1;
    c.fillStyle = RIM[seasonAt(x, y)]; c.fillRect(x - l, y + 1 - u, PW + l + r, PH + u + d);
    c.fillStyle = '#5a3426'; c.fillRect(x + l, y + 1 + u, PW - l - r, PH - u - d);
    c.fillStyle = p && p.fert ? '#4e3018' : '#6d4130'; for (let k = 0; k < 4; k++) c.fillRect(x + 2, y + 4 + k * 6, PW - 4, 3);
    c.fillStyle = p && p.fert ? '#7c9a48' : '#8a5840'; for (let k = 0; k < 4; k++) c.fillRect(x + 3 + ((k * 7 + i * 5) % 12), y + 4 + k * 6, p && p.fert ? 4 : 9, 1);
    if (i === look && tab === 'field') corners(c, x, y, PW, PH, '#ffd98a');
  });
  if (tab === 'build' && !placing && site === 'scare' && f.build.scare) f.plots.forEach((_, i) => { if (guarded(f, i)) corners(c, cellX(i), cellY(i), PW, PH, '#7ddc8c'); });
  if (tab === 'field' && tool === 'hoe' || placing) f.plots.forEach((_, i) => {
    const ok = placing ? (tab === 'decor' ? isFree(f, i) : canPlace(f, site, i)) : isFree(f, i);
    if (ok) { c.fillStyle = placing ? 'rgba(60,150,90,.5)' : 'rgba(90,120,170,.45)'; const x = cellX(i), y = cellY(i); for (let k = 2; k < PW; k += 4) { c.fillRect(x + k, y + 1, 2, 1); c.fillRect(x + k, y + PH, 2, 1); } for (let k = 2; k < PH; k += 4) { c.fillRect(x, y + k, 1, 2); c.fillRect(x + PW - 1, y + k, 1, 2); } }
  });
  for (const j of jobs) corners(c, cellX(j.i), cellY(j.i), PW, PH, '#ffe9a8');
  castShadows(c, f, t, now);
  const night = darkness(now), rgb = NIGHT[now];
  // everything that stands up, from back to front
  const list: [number, () => void][] = [], big = giants(f), under = new Set(big.flatMap(g => [g, g + 1, g + COLS, g + COLS + 1]));
  if (sheet.complete) f.plots.forEach((p, i) => {
    if (!p) return;
    const x = cellX(i), y = cellY(i);
    if (!seen(y)) return;
    if (!under.has(i)) list.push([y + PH, () => {
      const s = stageOf(p), sway = s && Math.sin(t * 1.3 + i * 1.7) > 0.72 ? 1 : 0; // the leaves lean, the root stays
      const sx = s * 32, sy = cropOf(p.c)!.col * 32, X = x - 2, Y = y - 7;
      if (s === 3 && wildCrop(p.c)) { goods(c, p.c, x + PW / 2 - 20 + sway, y + PH - 39 - (Math.sin(t * 2.2 + i) > 0.6 ? 1 : 0)); if ((t * 1.4 + i * 0.37) % 2 < 0.3) star(c, X + 24, Y); return; }
      if (asleep(f, p)) c.globalAlpha = 0.55;
      c.drawImage(sheet, sx, sy, 32, 18, X + sway, Y, 32, 18);
      c.drawImage(sheet, sx, sy + 18, 32, 14, X, Y + 18, 32, 14);
      if (!p.snow) { shadeOver(c, 'c' + i, night, X + sway, Y, 32, 18, 32, 0, 18); shadeOver(c, 'c' + i, night, X, Y + 18, 32, 14, 32, 18, 14); }
      c.globalAlpha = 1;
      if (asleep(f, p)) { const z = Math.floor(t * 1.2 + i) % 3; c.fillStyle = '#fff'; c.fillRect(X + 20 + z * 3, Y + 4 - z * 4, 4, 1); c.fillRect(X + 22 + z * 3, Y + 5 - z * 4, 1, 1); c.fillRect(X + 20 + z * 3, Y + 6 - z * 4, 4, 1); }
      if (s === 3 && (t * 1.4 + i * 0.37) % 2 < 0.3) star(c, X + 24, Y + 6);
      if (p.snow) snowLump(c, x + 1, y + 3, PW - 2, PH - 3);
    }]);
  });
  if (sheet.complete) for (const g of big) list.push([cellY(g) + PH * 2, () => {
    const k = cropOf((f.plots[g] as Plot).c)!.col, beat = Math.sin(t * 4.6) > 0.92 ? 1 : 0;
    c.drawImage(sheet, 128 + (k % 2) * 64, (k >> 1) * 64, 64, 64, cellX(g) + PW - 32 - beat, cellY(g) + PH * 2 - 62 - beat * 2, 64 + beat * 2, 64 + beat * 2);
    shadeOver(c, 'g' + g, night, cellX(g) + PW - 32 - beat, cellY(g) + PH * 2 - 62 - beat * 2, 64 + beat * 2, 64 + beat * 2);
  }]);
  {
    for (const b of BUILDS) {
      const q = f.build[b.id];
      if (!q) continue;
      const x = cellX(q.at) + (b.w * PW) / 2 - 32, y = cellY(q.at) + b.h * PH - 62, mine = tab === 'build' && site === b.id, up = mine && !placing ? Math.round(Math.abs(Math.sin(t * 2.2)) * 2) : 0;
      list.push([b.id === 'pond' ? cellY(q.at) + 8 : y + 62, () => {
        if (placing && mine) c.globalAlpha = 0.45;
        c.save();
        if(q.flipped){c.translate(2*(x+32),0);c.scale(-1,1);}
        stand(c, dress(HOMES, seasonAt(x + 32, y + 50)), LOOK[b.id][q.lv - 1] * 64, 0, x + 32, y + 62, b.id === 'pond' ? 4 : up, b.id);
        c.restore();
        if (!landings.some(q => q.key === b.id)) shadeOver(c, b.id, night, x, y - (b.id === 'pond' ? 4 : up), 64, 64);
        c.globalAlpha = 1;
        if (b.id === 'pond') float(c, t);
        if (b.id === 'house' && Math.floor(t * 2) % 2 === 0) { c.fillStyle = '#fff'; c.fillRect(x + (q.flipped?16:46), y + 2 - (Math.floor(t * 3) % 6), 2, 2); }
      }]);
    }
  }
  {
    for (const [id, i] of f.decor) {
      if (id === 'path' || !seen(cellY(i))) continue;
      const k = DECOR.findIndex(d => d.id === id), x = cellX(i) + PW / 2, y = cellY(i) + PH;
      list.push([y - 1, () => {
        if (GLOW[id]) { c.fillStyle = `rgba(${GLOW[id]},${Math.sin(t * 3 + i) > 0 ? .28 : .21})`; c.fillRect(x - 13, y - 5, 26, 6); c.fillRect(x - 9, y - 7, 18, 10); }
        const hop = (i === held || i === moving) && tab === 'decor' ? Math.round(Math.abs(Math.sin(t * 2.2)) * 2) : 0;
        stand(c, dress(TRIM, seasonAt(x, y)), (k % 10) * 64, Math.floor(k / 10) * 64, x, y, hop, 'at' + i);
        if (!landings.some(q => q.key === 'at' + i)) shadeOver(c, 'at' + i, night, x - 32, y - 62 - hop, 64, 64);
      }]);
    }
  }
  for (const q of landings) {
    q.t += dt;
    list.push([q.y + 1, () => dust(c, q)]);
    if (q.hit || q.t < FALL) continue;
    q.hit = true;
    SFX.crunch(q.w > 20 ? 0 : 2);
    if (q.text) pop(q.x, q.y - 34, { text: q.text });
    walkers.forEach(w => { if (Math.hypot(w.x - q.x, w.y - q.y) < 70) w.joy = Math.max(w.joy, 0.5); }); // the neighbours jump
  }
  landings = landings.filter(q => q.t < FALL + WOBBLE);
  falls = falls.filter(q => (q.t += dt) < 0.2);
  if (woods.complete) for (const i of [...f.wild, ...falls.map(q => q.i)]) if (seen(cellY(i))) list.push([cellY(i) + PH + (wildKind(i) > 1 ? -4 : 0), () => {
    const gone = falls.find(q => q.i === i);
    const k = wildKind(i), x = cellX(i) + PW / 2 - 32 + ((i * 13) % 5) - 2, y = cellY(i) + PH - 62 - ((i * 7) % 4), drop = gone ? Math.min(60, Math.round((gone.t / 0.2) ** 2 * 60)) : 0; // it sinks into the ground, faster and faster
    c.drawImage(woods, k * 64, SHEET_ROWS.indexOf(seasonAt(x + 32, y + 60)) * 64, 64, 64 - drop, x + (drop ? (drop % 4 ? 1 : -1) : 0), y + drop, 64, 64 - drop);
    if (!drop) shadeOver(c, 'w' + i, night * 0.6, x, y, 64, 64);
  }]);
  herd(); callOut();
  walkers.forEach(w => stroll(w, dt));
  if (follow) { if (!jobs.length) follow = false; else pan(camX + (hand.x - W / 2 - camX) * Math.min(1, dt * 3), camY + (hand.y - H / 2 - camY) * Math.min(1, dt * 3)); }
  list.push([hand.y, () => shadeWalker(c, hand.x, hand.y, rgb, night, q => paintHand(q, t))]);
  if (tab !== 'units' && f.pet.length && walkers.some(w => f.pet.includes(w.id))) { const d = door(); list.push([d.y + 90, () => heart(c, Math.round(d.x), Math.round(d.y) - 62 + Math.round(Math.sin(t * 2.4)))]); }
  for (const w of walkers) if (w.out) list.push([w.y, () => {
    const h = hopPose(w.phase, w.go, 4, t, w.phase % 1), jump = w.joy > 0 ? Math.abs(Math.sin(w.joy * 9)) * 7 : 0;
    shadeWalker(c, w.x, w.y, rgb, night, q => drawSquash(q, w.cv, Math.round(w.x), Math.round(w.y - h.lift - jump) + 4, 32, h.sx, h.sy, w.face, 0));
    if (w.id === unit && tab === 'units') { c.fillStyle = '#ffd24a'; const y = Math.round(w.y) - 40 + Math.round(Math.sin(t * 3)); c.fillRect(Math.round(w.x) - 4, y, 9, 2); c.fillRect(Math.round(w.x) - 2, y + 2, 5, 2); c.fillRect(Math.round(w.x), y + 4, 1, 1); }
    else if (f.pet.includes(w.id)) heart(c, Math.round(w.x) - 4, Math.round(w.y) - 41 + Math.round(Math.sin(t * 2.4 + w.phase)));
  }]);
  list.sort((a, b) => a[0] - b[0]).forEach(x => x[1]());
  // the open places behind a tree are marked on top of its crown, or nobody would know they are there
  if (tab === 'field' && tool === 'hoe') f.plots.forEach((_, i) => { if (isFree(f, i) && f.wild.includes(i + COLS)) corners(c, cellX(i), cellY(i), PW, PH, '#e8f4d8'); });
  const here = handAt();
  if ([0, 1, 2].some(r => [-1, 0, 1].some(k => f.wild.includes(here + r * COLS + k)))) { c.globalAlpha = 0.4; paintHand(c, t); c.globalAlpha = 1; } // still seen behind a tree
  cloudShade(c, t, now);
  seasonAir(c, seasonOf(f), t, Math.round(camX), Math.round(camY), W, H);
  if (reel?.at === 'pull') { c.setTransform(1, 0, 0, 1, Math.round((W - 185) / 2), 0); paintPull(c, t); c.setTransform(1, 0, 0, 1, -Math.round(camX), -Math.round(camY)); }
  for (const p of pops) {
    const k = p.t / 1.1, y = p.y - Math.round(18 * (1 - (1 - k) * (1 - k)));
    if (k > 0.85 && Math.floor(t * 20) % 2) continue;
    if (p.icon) goods(c, p.icon, p.x - 20, y - 48);
    if (p.text) { c.font = '16px "Jersey 15"'; c.textAlign = 'center'; c.fillStyle = '#2a1d33'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillText(p.text, p.x + a, y + b); c.fillStyle = p.color || '#ffe9a8'; c.fillText(p.text, p.x, y); }
  }
  pops = pops.filter(p => (p.t += dt) < 1.1);
  if (evolving()) { c.setTransform(1, 0, 0, 1, 0, 0); if (paintEvolve(c, W, H, dt, (x, y) => goods(c, 'dream_egg', x, y))) evolved(); }
}
function evolved(): void { walkers = []; render(); }
const GLOW: Record<string, string> = { lamp: '255,214,130', street: '255,214,130', stump: '255,214,130', goldlamp: '255,214,130', xmas: '255,214,130', icelamp: '120,220,240', teallamp: '110,230,220', violet: '196,130,255', fire: '110,190,255', moon: '150,220,255', crystal: '110,230,220', glowtree: '130,210,255', startree: '160,200,255' };
/** Stepping stones that grow together with their neighbours. */
function paving(c: CanvasRenderingContext2D, i: number, all: Set<number>): void {
  const x = cellX(i), y = cellY(i) + 1, L = all.has(i - 1) && i % COLS > 0, R = all.has(i + 1) && i % COLS < COLS - 1, U = all.has(i - COLS), D = all.has(i + COLS);
  c.fillStyle = '#c3cde4'; c.fillRect(x + (L ? 0 : 2), y + (U ? 0 : 2), PW - (L ? 0 : 2) - (R ? 0 : 2), PH - (U ? 0 : 2) - (D ? 0 : 2));
  for (const [a, b, w, h, k] of [[3, 3, 10, 8, 0], [15, 4, 10, 6, 1], [3, 13, 7, 8, 1], [12, 12, 13, 9, 0]]) {
    c.fillStyle = '#8290b2'; c.fillRect(x + a, y + b + 1, w, h);
    c.fillStyle = (i + k) % 2 ? '#a9b5d0' : '#b6c0d8'; c.fillRect(x + a, y + b, w, h - 1);
    c.fillStyle = '#dfe7f5'; c.fillRect(x + a + 1, y + b, w - 3, 1);
  }
}
function corners(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = color;
  for (const [a, b, i, j] of [[1, 2, 6, 1], [1, 2, 1, 6], [w - 7, 2, 6, 1], [w - 2, 2, 1, 6], [1, h - 1, 6, 1], [1, h - 6, 1, 6], [w - 7, h - 1, 6, 1], [w - 2, h - 6, 1, 6]]) c.fillRect(x + a, y + b, i, j);
}
/** The float in the ice hole while a line is out. */
function float(c: CanvasRenderingContext2D, t: number): void {
  if (reel?.at !== 'wait' && reel?.at !== 'bite') return;
  const P = hole(), b = reel.at === 'bite' ? Math.round(Math.sin(t * 26) * 2) + 2 : Math.round(Math.sin(t * 2.4));
  c.fillStyle = '#e8f2ff'; for (let k = 0; k < 14; k++) c.fillRect(P.x + 1 + k, P.y - 3 - Math.round(k * 1.7), 1, 2);
  c.fillStyle = '#fff'; c.fillRect(P.x - 1, P.y - 1 + b, 4, 2);
  c.fillStyle = '#d8404c'; c.fillRect(P.x - 1, P.y - 4 + b, 4, 3);
  if (reel.at === 'bite') { c.fillStyle = '#ffd24a'; c.fillRect(P.x - 1, P.y - 24, 4, 10); c.fillRect(P.x - 1, P.y - 12, 4, 3); }
}
function star(c: CanvasRenderingContext2D, x: number, y: number): void { c.fillStyle = '#fff'; c.fillRect(x, y - 2, 1, 5); c.fillRect(x - 2, y, 5, 1); }
function heart(c: CanvasRenderingContext2D, x: number, y: number): void {
  ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'].forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') { c.fillStyle = j < 2 && i < 3 && i > 0 ? '#ff9aac' : '#e8485c'; c.fillRect(x + i, y + j, 1, 1); } }));
}

// ───────── fishing ─────────
interface Reel { at: 'wait' | 'bite' | 'pull'; t: number; fish: FishDef; pull: Pull }
let reel: Reel | undefined, hold = false;
function paintPull(c: CanvasRenderingContext2D, t: number): void {
  const r = reel!, x = 56, y = 14, w = 74, h = Math.min(140, H - 28), in_ = Math.abs(r.pull.fish - r.pull.hook) < HOOK / 2 + 0.02;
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
      SFX.farm('catch');
      bumpQuest('fish');
      pop(camX + W / 2, camY + 80, { icon: r.fish.id, text: `${r.fish.name}!` });
      showToast(`Caught a ${r.fish.name}!${r.fish.gems ? ` +${r.fish.gems} gem` : ''}`);
    } else { SFX.deny(); showToast('The line went slack. It swam away!'); }
    persistSave();
    render();
  }
}
function rod(): void {
  const f = save.farm!;
  if (!reel) {
    if (!f.bait) { refuse('No bait left. Every fight you win brings some.'); return; }
    SFX.farm('cast');
    reel = { at: 'wait', t: 1.2 + Math.random() * 2.2, fish: rollFish(z => zoneBeaten(save, z), Math.random, lvOf(f, 'pond')), pull: newPull() };
    focus(hole().x, hole().y);
  } else if (reel.at === 'bite') {
    f.bait--;
    persistSave();
    SFX.click();
    reel.at = 'pull';
  } else if (reel.at === 'wait') { SFX.click(); reel = undefined; }
  render();
}

// ───────── field ─────────
const cellOf = (x: number, y: number): number => { const a = Math.floor((x - FX) / PW), b = Math.floor((y - FY) / PH); return a >= 0 && a < COLS && b >= 0 && b < ROWS ? b * COLS + a : -1; };
/** The tree or rock whose picture lies under the finger, the one in front first; a bed under a crown stays reachable. */
function wildAt(x: number, y: number): number {
  const f = save.farm!, here = cellOf(x, y);
  if (here >= 0 && (f.plots[here] !== null || decorAt(f, here) || buildAt(f, here))) return -1;
  let best = -1;
  for (const i of f.wild) {
    const k = wildKind(i), foot = cellY(i) + PH - 1, dx = Math.abs(x - cellX(i) - PW / 2);
    if (i > best && dx < (k > 1 ? 23 : 19) && y <= foot && y > foot - (k > 1 ? 34 : 52)) best = i;
  }
  return best >= 0 ? best : here >= 0 && f.wild.includes(here) ? here : -1;
}
/** Things just put down fall from a little height, hit the ground with a puff of dust and wobble as hard as they are heavy (PATCH 284). */
interface Landing { key: string; t: number; x: number; y: number; w: number; hit?: boolean; text?: string }
let landings: Landing[] = [];
const FALL = 0.24, WOBBLE = 0.75;
function letFall(key: string, x: number, y: number, w: number, text?: string): void { landings = landings.filter(q => q.key !== key); landings.push({ key, t: 0, x, y, w, text }); }
/** Draw a 64px tile with its feet on `foot` (row 62), falling or wobbling when it has just been put down. */
function stand(c: CanvasRenderingContext2D, i: CanvasImageSource, sx: number, sy: number, x: number, foot: number, up: number, key: string): void {
  const q = landings.find(k => k.key === key);
  if (!q) { c.drawImage(i, sx, sy, 64, 64, x - 32, foot - 62 - up, 64, 64); return; }
  if (q.t < FALL) {
    const k = q.t / FALL, high = Math.round(44 * (1 - k * k)), w = Math.round(q.w * (0.35 + 0.3 * k)); // gravity: slow at the top, fastest at the ground
    c.fillStyle = 'rgba(30,24,50,.28)'; c.fillRect(x - w, foot - 4, w * 2, 5); c.fillRect(x - w + 4, foot - 6, w * 2 - 8, 9);
    c.drawImage(i, sx, sy, 64, 64, x - 31, foot - 64 - high, 62, 66);
    return;
  }
  // flat on the blow, then up and down again, each time weaker
  const k = q.t - FALL, d = Math.cos(k * 21) * Math.exp(-k * 6.5) * (q.w > 20 ? 0.17 : 0.22), h = Math.round(64 * (1 - d)), w = Math.round(32 * (1 + d * 0.7)) * 2;
  c.drawImage(i, sx, sy, 64, 64, x - w / 2, foot + 2 - h, w, h);
}
/** Round puffs roll outwards along the ground, swell and tear apart; snow, earth or grass dust, whatever lies there. */
function dust(c: CanvasRenderingContext2D, q: Landing): void {
  const k = (q.t - FALL) / 0.55;
  if (k < 0 || k > 1) return;
  const [lit, mid, low] = { winter: ['#ffffff', '#e3ecfa', '#b4c4e2'], spring: ['#efe6c4', '#d3c394', '#a4925f'], summer: ['#efe6c4', '#d3c394', '#a4925f'], autumn: ['#f2dfb4', '#d5b57a', '#9c7a42'] }[seasonAt(q.x, q.y)], go = 1 - (1 - k) ** 3, n = q.w > 20 ? 5 : 3;
  for (const side of [-1, 1]) for (let j = 0; j < n; j++) {
    const far = q.w * 0.55 + go * (8 + j * (q.w > 20 ? 7 : 5)), X = Math.round(q.x + side * far), Y = Math.round(q.y - 2 - go * (n - j) * 2.4 + (j % 2)), R = Math.round((k < 0.25 ? 2 + k * 14 : 5.5 * (1 - (k - 0.25) * 1.25)) - j * 0.5);
    if (R < 1) continue;
    for (let y = -R; y <= R; y++) { const half = Math.round(Math.sqrt(R * R - y * y)); c.fillStyle = y > R * 0.4 ? low : y < -R * 0.2 ? lit : mid; if (k > 0.65 && (y + j) % 2) continue; c.fillRect(X - half, Y + y, half * 2 + 1, 1); }
  }
}
let falls: { i: number; t: number }[] = [];
/** A tap or a stroke over the forest clears it, whatever tool is in the hand. */
function chop(i: number): void {
  const got = clearWild(save, i);
  if (!got) return;
  SFX.crunch(wildKind(i) === 2 ? 3 : wildKind(i));
  if (got.id) { SFX.note(); pop(cellX(i) + PW / 2, cellY(i) + 4, { icon: got.id, text: '+1' }); } else pop(cellX(i) + PW / 2, cellY(i) + 6, { text: `+${got.coins} G` });
  falls.push({ i, t: 0 });
  bumpQuest('clear_land');
  persistSave();
  const coins = $('farmCoins');
  if (coins) coins.textContent = String(save.coins);
}
/** The camera walks along with a long list of jobs until the player moves the land. */
let follow = false;
/** Would this tool change this cell? Otherwise the tap only tells the player why not, at once. */
function worth(i: number, by: Tool): boolean {
  const f = save.farm!, p = f.plots[i];
  if (p && (p.snow || ripe(p))) return true;
  if (by === 'hoe') return p === 0 || p === null && beds(f) + jobs.filter(j => j.by === 'hoe' && f.plots[j.i] === null && !f.wild.includes(j.i)).length < bedMax(f) && isFree(f, i);
  if (by === 'compost') return !!p && !p.fert && have('compost') > 0;
  if (p !== 0 || by === 'axe') return false;
  const seed = SEASONS.find(x => x.id === wildCrop(by)?.season)?.seed;
  return seed ? have(seed) > 0 : save.coins >= cropOf(by)!.seed;
}
/** Send the hero there. Digging and felling is a swing of the weapon, everything else is done with the hands. */
let told = false; // one word per stroke is enough
function order(i: number, dragging: boolean): void {
  if (jobAt(i)) return;
  const f = save.farm!, wild = f.wild.includes(i), p = f.plots[i];
  if (!wild && !worth(i, tool)) {
    if (tool === 'hoe' && isFree(f, i)) { if (!told) { told = true; refuse(`The Farmhouse allows ${bedMax(f)} beds. Raise it in BUILD.`); } return; }
    touchPlot(i, dragging);
    return;
  }
  addJob({ i, by: tool, swing: wild || tool === 'hoe' && !(p && (p.snow || ripe(p))) });
}
function perform(j: { i: number; by: string }, quiet: boolean): void {
  if (save.farm!.wild.includes(j.i)) chop(j.i); else if (worth(j.i, j.by as Tool)) touchPlot(j.i, true, j.by as Tool, quiet);
}
function touchPlot(i: number, dragging: boolean, tool: Tool = handTool(), quiet = false): void {
  const f = save.farm!, p = f.plots[i], x = cellX(i) + PW / 2, y = cellY(i) + 6;
  if (p && p.snow) { delete p.snow; SFX.farm('sweep'); pop(x, y, { text: 'SWEPT' }); }
  else if (p && ripe(p)) {
    const g = giantAt(f, i), got = harvest(save, i)!;
    SFX.farm(got.giant ? 'giant' : 'pluck');
    if (wildCrop(got.id)) bumpQuest('wild_crop', got.n); else bumpQuest('harvest', got.n);
    if (got.giant) { bumpQuest('giant_crop'); pop(cellX(g) + PW, cellY(g) + PH + 8, { icon: got.id, text: `GIANT! +${got.n}` }); }
    else pop(x, y, { icon: got.id, text: `+${got.n}` });
  } else if (tool === 'hoe') {
    if (p) { if (!dragging) refuse('Something grows here. Harvest it first.'); return; }
    const r = till(f, i);
    if (r === 'no') return;
    if (r === 'full') { if (!dragging) refuse(`The Farmhouse allows ${bedMax(f)} beds. Raise it in BUILD.`); return; }
    if (r === 'dug') bumpQuest('till');
    SFX.crunch(r === 'dug' ? 1 : 3);
  } else if (tool === 'compost') {
    if (!compost(save, i)) { if (!dragging) refuse(!have('compost') ? 'No compost. The Windmill makes it, the Item Shop sells it.' : p ? 'It has compost already.' : 'Compost goes on a growing crop.'); return; }
    SFX.note(); bumpQuest('compost');
    pop(x, y, { text: 'RICH SOIL', color: '#b8f0a0' });
  } else if (p === 0) {
    if (tool === 'axe') return;
    const seed = SEASONS.find(x => x.id === wildCrop(tool)?.season)?.seed;
    if (!plant(save, i, tool)) { if (!dragging) refuse(seed ? `You need a ${LOOT_BY_ID[seed].name}. Wilds monsters carry them.` : `Seeds cost ${cropOf(tool)!.seed}\u00a0G`); return; }
    SFX.farm('seed');
    pop(x, y, seed ? { icon: seed, text: '-1', color: '#ffb0a8' } : { text: `-${cropOf(tool)!.seed} G`, color: '#ffb0a8' });
  } else if (dragging) return;
  else SFX.click();
  if (quiet) return;
  look = i;
  persistSave();
  render();
}
function harvestAll(): void {
  const f = save.farm!, all = f.plots.map((_, i) => i).filter(i => { const p = f.plots[i]; return p && ripe(p) && !p.snow && !jobAt(i); }), big = giants(f);
  // row by row, there and back again; a giant is pulled out once
  all.filter(i => { const g = giantAt(f, i); return g < 0 || g === i || !big.includes(g); }).sort((a, b) => { const r = Math.floor(a / COLS) - Math.floor(b / COLS); return r || (Math.floor(a / COLS) % 2 ? b - a : a - b); }).forEach(i => addJob({ i, by: 'axe', swing: false }));
  follow = jobs.length > 1;
}

// ───────── buildings ─────────
/** A tap on the land while something is being placed. */
function putDown(i: number): void {
  const f = save.farm!;
  if (tab === 'decor' && moving >= 0) {
    if (!moveDecor(f, moving, i)) { refuse('Not here. Pick a marked place.'); return; }
    placing = false; moving = -1; held = i;
    letFall('at' + i, cellX(i) + PW / 2, cellY(i) + PH, 14);
  } else if (tab === 'decor') {
    const d = decorOf(trim)!;
    if (!isFree(f, i)) { refuse('Not here. Pick a marked place.'); return; }
    if (!buyDecor(save, trim, i)) { placing = false; refuse(save.coins < d.cost ? `Not enough coins (need ${d.cost}\u00a0G)` : `The farm holds ${DECOR_MAX} decorations.`); render(); return; }
    bumpQuest('decor');
    SFX.pay();
    if (trim === 'path') SFX.crunch(1); else letFall('at' + i, cellX(i) + PW / 2, cellY(i) + PH, 14);
    if (save.coins < d.cost) placing = false;
  } else {
    const b = buildOf(site), old = f.build[site];
    // the tap may land on any part of the new place
    const at = [i, i - 1, i - COLS, i - COLS - 1].find(k => canPlace(f, site, k) && cellsOf(site, k).includes(i));
    if (at === undefined) { refuse('Not here. Pick a marked place.'); return; }
    if (old) old.at = at;
    else if (!raiseBuilding(save, site, at)) { placing = false; render(); return; }
    else { bumpQuest('farm_build'); SFX.pay(); }
    placing = false;
    letFall(site, cellX(at) + (b.w * PW) / 2, cellY(at) + b.h * PH, b.w * 14, old ? 'MOVED' : 'BUILT!');
    if (cellsOf(site, at).includes(handAt())) bringHand(cellX(at) + PW, cellY(at) + b.h * PH + 10);
  }
  persistSave();
  render();
}
function buildPanel(): string {
  const f = save.farm!, tile = (id: BuildId, name: string, badge: string): string => `<button class="icon-tile ${id === site ? 'sel' : ''} ${badge === '-' ? 'locked' : ''}" title="${name}" onclick="farmAct('site','${id}')"><canvas class="px" data-home="${id}" width="64" height="64"></canvas>${badge === '-' ? '' : `<span class="slot-badge">${badge}</span>`}</button>`;
  const tiles = `<div class="farm-seeds">${BUILDS.map(b => tile(b.id, b.name, f.build[b.id] ? `LV${f.build[b.id]!.lv}` : '-')).join('')}</div>`;
  if (placing) return `${tiles}<div class="info-text"><b>Tap a marked place on your land.</b><br>Drag the land to look around.</div><div class="info-actions"><button class="px-btn" onclick="farmAct('stop')">CANCEL</button></div>`;
  const b = buildOf(site), lv = lvOf(f, site), cost = buildCost(site, lv + 1);
  const mats = cost ? Object.entries(cost.mats).map(([k, n]) => `<span class="farm-mat">${matIcon(k)}<b class="${have(k) < n ? 'short' : ''}">${have(k)}/${n}</b></span>`).join('') : '';
  const ok = cost && save.coins >= cost.coins && Object.entries(cost.mats).every(([k, n]) => have(k) >= n);
  const open = seasonsOpen(f), seasons = site === 'season' && lv ? `<div class="farm-seasons">${SEASONS.map(x => `<button class="px-btn ${x.id === seasonOf(f) ? 'btn-gold' : ''}" ${open.includes(x) ? '' : 'disabled'} onclick="farmAct('season','${x.id}')">${open.includes(x) ? x.name : `${x.name} LV.${x.lv}`}</button>`).join('')}</div>` : '';
  return `${tiles}${seasons}<div class="info-text">${lv ? `<button class="px-btn" style="float:right;padding:2px 7px" onclick="farmAct('flip')">FLIP</button>` : ''}<b>${b.name}${lv ? ` LV.${lv}` : ''}</b>${lv ? `: ${b.does[lv - 1]}` : ''}${cost ? `<br><span class="farm-good">${lv ? 'NEXT' : 'LV.1'}: ${b.does[lv]}</span>` : ''}<br><small>⚔ ${lv ? `In fights: ${b.fight(lv)}${cost ? `, next ${b.fight(lv + 1)}` : ''}` : `In fights: ${b.fight(1)}`}</small></div>
    <div class="info-actions farm-cost">${cost ? `<span class="farm-mats">${mats}<span class="farm-mat"><b class="${save.coins < cost.coins ? 'short' : ''}">${cost.coins}\u00a0G</b></span></span>` : '<b>HIGHEST LEVEL</b>'}${lv ? '<button class="px-btn" onclick="farmAct(\'place\')">MOVE</button>' : ''}${cost ? `<button class="px-btn ${ok ? 'btn-gold' : 'dim'}" onclick="farmAct('${lv ? 'raise' : 'place'}')">${lv ? 'UPGRADE' : 'BUILD'}</button>` : ''}</div>`;
}
function decorPanel(): string {
  const f = save.farm!, d = decorOf(held >= 0 ? decorAt(f, held) : trim) || DECOR[0], open = !d.zone || zoneBeaten(save, d.zone);
  const strip = `<div class="farm-strip">${DECOR.slice(-1).concat(DECOR.slice(0, -1)).map(x => `<button class="icon-tile ${x === d ? 'sel' : ''} ${!x.zone || zoneBeaten(save, x.zone) ? '' : 'locked'}" title="${x.name}" onclick="farmAct('trim','${x.id}')"><canvas class="px" data-trim="${x.id}" width="64" height="64"></canvas></button>`).join('')}</div>`;
  if (held >= 0) return `${strip}<div class="info-text"><b>${d.name}</b> stands here. Moving is free, taking it back returns ${Math.floor(d.cost / 2)}\u00a0G.</div><div class="info-actions"><button class="px-btn" onclick="farmAct('sell')">TAKE BACK</button><button class="px-btn" onclick="farmAct('shift')">MOVE</button><button class="px-btn btn-gold" onclick="farmAct('trim','${d.id}')">MORE</button></div>`;
  if (moving >= 0) return `${strip}<div class="info-text"><b>${d.name}:</b> tap its new place.</div><div class="info-actions"><button class="px-btn" onclick="farmAct('stop')">CANCEL</button></div>`;
  if (placing) return `${strip}<div class="info-text"><b>${d.name}:</b> tap marked places, as many as you like. Drag the land to look around.</div><div class="info-actions"><span class="info-price">${d.cost}\u00a0G</span><button class="px-btn" onclick="farmAct('stop')">DONE</button></div>`;
  return `${strip}<div class="info-text"><b>${d.name}${open ? ':' : ''}</b> ${open ? 'just for looks. Tap one on your land to move it or take it back.' : `is sold once the guardian of Zone ${d.zone} is beaten.`}<br><small>${decorCount(f)}/${DECOR_MAX} decorations. Paths do not count.</small></div>
    <div class="info-actions"><span class="info-price ${save.coins < d.cost ? 'short' : ''}">${d.cost}\u00a0G</span><button class="px-btn btn-gold" ${open ? '' : 'disabled'} onclick="farmAct('place')">${open ? 'PLACE' : `🔒 ZONE ${d.zone}`}</button></div>`;
}
const matIcon = (id: string): string => hasGoodsArt(id) ? pic(id) : LOOT_BY_ID[id].icon;

// ───────── units ─────────
function bond(id: string, xp: number, sound: () => void = SFX.heal): boolean {
  const was = getBondLevel(save.unitBonds[id] || 0);
  save.unitBonds[id] = (save.unitBonds[id] || 0) + xp;
  const up = getBondLevel(save.unitBonds[id]) > was, w = walkers.find(q => q.id === id);
  if (w) { w.joy = 1.05; pop(w.x, w.y - 30, { text: up ? 'BOND UP!' : `+${xp} BOND`, color: '#ffb3c4' }); }
  if (up) { SFX.win(); showToast(`♥ ${getUnitById(id).name} is at BOND LV.${getBondLevel(save.unitBonds[id])}: room for more lessons!`); } else sound();
  return up;
}
function touchUnit(w: Walker): void {
  const f = save.farm!;
  unit = w.id;
  if (f.pet.includes(w.id)) { f.pet = f.pet.filter(x => x !== w.id); if (getBondLevel(save.unitBonds[w.id] || 0) < 5) bond(w.id, petBond(f), () => SFX.farm('pat')); else { w.joy = 1.05; SFX.farm('pat'); } persistSave(); }
  else SFX.click();
  if (tab !== 'units' && !reel) tab = 'units';
  placing = false;
  render();
}

// ───────── panel ─────────
export function farmAct(a: string, v = ''): void {
  const f = save.farm!;
  if (evolving()) return;
  if (a === 'tab') { if (reel?.at === 'pull') return; SFX.click(); reel = undefined; placing = false; held = -1; moving = -1; stripX = 0; tab = v as typeof tab; if (tab === 'fish') focus(hole().x, hole().y); if (tab === 'units') { const d = door(); focus(d.x, d.y + 20); } }
  else if (a === 'tool') { SFX.click(); tool = v as Tool; look = -1; }
  else if (a === 'flip') {
    const q=f.build[site];
    if(!q || placing || tab!=='build')return;
    q.flipped=!q.flipped;
    SFX.click(); persistSave();
  }
  else if (a === 'site') { SFX.click(); site = v as BuildId; placing = false; const q = f.build[site]; if (q) focus(cellX(q.at) + PW, cellY(q.at) + PH); }
  else if (a === 'trim') { SFX.click(); trim = v; held = -1; moving = -1; if (placing) placing = !decorOf(v)!.zone || zoneBeaten(save, decorOf(v)!.zone); }
  else if (a === 'shift') { SFX.open(); moving = held; held = -1; placing = true; }
  else if (a === 'season') {
    const from = seasonOf(f), q = f.build.season!;
    if (!setSeason(f, v as Season)) return;
    if (dress(SCENE, v as Season).complete) wipe = { from, x: cellX(q.at) + PW, y: cellY(q.at) + PH, r: 8 };
    focus(cellX(q.at) + PW, cellY(q.at) + PH);
    SFX.learn(); SFX.wind(1500); bumpQuest('season'); persistSave(); look = -1; tool = wildCrop(tool) ? 'hoe' : tool;
  }
  else if (a === 'sell') { if (sellDecor(save, held)) { SFX.coins(false); persistSave(); } held = -1; }
  else if (a === 'stop') { SFX.close(); placing = false; moving = -1; }
  else if (a === 'all') harvestAll();
  else if (a === 'place' && tab === 'decor') {
    const d = decorOf(trim)!;
    if (save.coins < d.cost) { refuse(`Not enough coins (need ${d.cost}\u00a0G)`); return; }
    if (trim !== 'path' && decorCount(f) >= DECOR_MAX) { refuse(`The farm holds ${DECOR_MAX} decorations.`); return; }
    SFX.open(); placing = true;
  } else if (a === 'place' || a === 'raise') {
    if (a === 'raise' || !f.build[site]) {
      const c = buildCost(site, lvOf(f, site) + 1)!, lack = Object.entries(c.mats).find(([k, n]) => have(k) < n);
      if (lack) { refuse(`Needs ${lack[1]} ${LOOT_BY_ID[lack[0]].name} from Wilds Zone ${LOOT_BY_ID[lack[0]].zone}`); return; }
      if (save.coins < c.coins) { refuse(`Not enough coins (need ${c.coins}\u00a0G)`); return; }
    }
    if (a === 'place') {
      if (!f.plots.some((_, i) => canPlace(f, site, i))) { refuse('No room yet. Clear some trees first.'); return; }
      SFX.open(); placing = true;
    }
    else if (raiseBuilding(save, site)) {
      const at = f.build[site]!.at;
      SFX.pay(); SFX.learn(); bumpQuest('farm_build'); persistSave();
      pop(cellX(at) + (buildOf(site).w * PW) / 2, cellY(at) + 4, { text: `LV.${lvOf(f, site)}!` });
      if (lvOf(f, site) >= BUILD_MAX) showToast(`${buildOf(site).name}: the best there is!`);
    }
  } else if (a === 'unit') { SFX.click(); unit = v; }
  else if (a === 'teach') {
    const lv = getBondLevel(save.unitBonds[unit] || 0), c = cropFor(v as Stat), n = lessonCost(careOf(f, unit, v as Stat));
    if (!teach(save, unit, v as Stat, lv)) { refuse(learned(f, unit) >= roomFor(lv, f) ? 'Raise the bond first: every heart makes room for 2 lessons.' : `Needs ${n} ${c.name}`); return; }
    SFX.learn(); bumpQuest('raise'); persistSave();
    const w = walkers.find(q => q.id === unit);
    if (w) { w.joy = 1.05; pop(w.x, w.y - 30, { text: `${STAT_TEXT[v as Stat].name} UP!` }); }
  } else if (a === 'evolve') {
    const lv = getBondLevel(save.unitBonds[unit] || 0), n = evoNeed(save, unit, lv);
    if (!evolve(save, unit, lv)) {
      refuse(!n.egg ? 'Needs a Dream Egg: guardians in the Wilds sleep on them.' : n.crops < EVO_CROPS ? `Needs ${EVO_CROPS} strange crops: ${evoCrops(unit).map(x => LOOT_BY_ID[x].name).join(' or ')}` : `Needs ${EVO_LESSONS} lessons`);
      return;
    }
    bumpQuest('evolve'); persistSave(); startEvolve(unit); return;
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
  const f = save.farm!, p = look >= 0 ? f.plots[look] || null : null, n = f.plots.filter(q => q && ripe(q) && !q.snow).length;
  const nowWild = wildNow(f), c = cropOf(p?.c || (cropOf(tool) ? tool : 'crop_red'))!, w = wildCrop(c.id), seedId = w && SEASONS.find(x => x.id === w.season)!.seed, more = p ? Math.round((growthOf(f, look) - 1) * 100) : 0;
  const info = p && asleep(f, p) ? `<b>${c.name}</b> ${Math.floor(p.g)}/${c.need} sleeps. It grows again when it is ${SEASONS.find(x => x.id === w!.season)!.name}.` : p ? `<b>${c.name}</b> ${Math.floor(p.g)}/${c.need} ${tag(c.color)} ${more ? `<span class="farm-good">+${more}% growth</span>` : 'no help from its neighbours'}`
    : tool === 'hoe' ? `<b>Hoe:</b> ${beds(f)}/${bedMax(f)} beds. Tap or stroke over open ground: your hero tills it. Tap an empty bed to fill it in.`
    : tool === 'compost' ? '<b>Compost</b> on a growing crop: +50% growth and a bigger harvest.'
    : w ? `<b>${c.name}</b> grows when ${tag(c.color)} blocks break, only in ${SEASONS.find(x => x.id === w.season)!.name}. Sells for ${LOOT_BY_ID[c.id].price}\u00a0G. ${LOOT_BY_ID[seedId!].name}: <b class="${have(seedId!) ? '' : 'short'}">${have(seedId!)}</b>`
    : `<b>${c.name}</b> grows when ${tag(c.color)} blocks break in your fights. Teaches <b>${STAT_TEXT[c.teaches].name}</b>.`;
  const tip = tool === 'hoe' || tool === 'compost' || w ? (f.wild.length ? 'Tap the foot of a tree to clear it; the hoe clears many in one stroke and tills every marked place, also behind trees. Drag open ground to look around.' : 'Drag the land to look around.') : f.wild.length > 100 ? 'Tap the foot of a tree to clear it; the hoe clears many in one stroke and tills every marked place, also behind trees. Drag open ground to look around.' : `Tap a bed: plant for ${c.seed}\u00a0G, harvest, sweep snow. Mixed colours grow faster, a ripe 2x2 of one crop turns GIANT.`;
  const tile = (id: Tool, name: string, badge: string): string => `<button class="icon-tile ${id === tool ? 'sel' : ''}" title="${name}" onclick="farmAct('tool','${id}')">${pic(id)}${badge ? `<span class="slot-badge">${badge}</span>` : ''}</button>`;
  return `<div class="farm-strip">${tile('hoe', 'Hoe', '')}${CROPS.map(x => tile(x.id, x.name, `x${have(x.id)}`)).join('')}${nowWild.map(x => tile(x.id, x.name, `x${have(x.id)}`)).join('')}${tile('compost', 'Compost', `x${have('compost')}`)}</div>
    <div class="info-text">${info}<br><small>${tip}</small></div>
    <div class="info-actions"><button class="px-btn btn-gold" ${n ? '' : 'disabled'} onclick="farmAct('all')">HARVEST${n ? ` ${n}` : ''}</button></div>`;
}
function unitPanel(): string {
  const f = save.farm!, u = getUnitById(unit), xp = save.unitBonds[unit] || 0, lv = getBondLevel(xp), used = learned(f, unit), room = roomFor(lv, f);
  const ids = [...new Set([...save.deck, ...save.unlockedUnits])], next = BOND_THRESHOLDS[lv], from = BOND_THRESHOLDS[lv - 1] || 0;
  const row = (s: Stat): string => {
    const n = careOf(f, unit, s), c = cropFor(s), need = lessonCost(n), ok = n < STAT_MAX && used < room && have(c.id) >= need;
    return `<div class="farm-stat"><b>${STAT_TEXT[s].name}</b><span class="farm-pips">${Array.from({ length: STAT_MAX }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>+${n * STAT_PCT}% ${STAT_TEXT[s].what}</small>
      <button class="px-btn ${ok ? 'btn-sage' : 'dim'}" ${n >= STAT_MAX ? 'disabled' : ''} onclick="farmAct('teach','${s}')">${n >= STAT_MAX ? 'MAX' : `${pic(c.id)}<span class="${have(c.id) < need ? 'short' : ''}">${need}</span>`}</button></div>`;
  };
  const need = evoNeed(save, unit, lv), done = isEvolved(save, unit), crop = evoCrops(unit).sort((a, b) => have(b) - have(a))[0];
  const evo = done ? `<small>★ EVOLVED: +${EVO_PCT}% block damage and own effect in the Wilds.</small>`
    : `${pic('dream_egg')}<span class="${need.egg ? '' : 'short'}">${need.egg}/1</span>${pic(crop)}<span class="${need.crops < EVO_CROPS ? 'short' : ''}">${need.crops}/${EVO_CROPS}</span><span class="evo-les ${need.lessons < EVO_LESSONS ? 'short' : ''}">LESSONS ${need.lessons}/${EVO_LESSONS}</span><button class="px-btn ${need.ready ? 'btn-gold' : 'dim'}" onclick="farmAct('evolve')">EVOLVE</button>`;
  const treats = HEART_FOOD.filter(x => have(x.id));
  return `<div class="farm-strip">${ids.map(id => { const x = COLOR_GROUP_STYLE[getUnitColorGroup(getUnitById(id))]; return `<button class="icon-tile ${id === unit ? 'sel' : ''}" style="background-color:${x.bg};border-color:${x.rim}" title="${esc(getUnitById(id).name)}" onclick="farmAct('unit','${id}')"><canvas class="px" data-unit="${id}" width="32" height="32"></canvas></button>`; }).join('')}</div>
    <div class="farm-name"><b>${esc(unitName(save, unit))}</b><span>♥ ${lv}${lv < 5 ? ` <small>${xp - from}/${next - from}</small>` : ' MAX'}</span><span>LESSONS ${used}/${room}</span>${used ? `<button class="px-btn" onclick="farmAct('reset')">↺</button>` : ''}</div>
    ${row('power')}${row('talent')}${row('spirit')}
    <div class="farm-treats ${lv >= EVO_BOND ? 'evo' : ''}">${lv >= EVO_BOND ? evo : ''}<small>${lv >= EVO_BOND ? '' : treats.length ? 'TREATS:' : 'Pumpkins and fish raise the bond. At ♥5 a unit can EVOLVE.'}</small>${lv >= 5 ? '' : treats.map(x => `<button class="px-btn" title="${LOOT_BY_ID[x.id].name}" onclick="farmAct('treat','${x.id}')">${pic(x.id)}<span>♥+${x.bond}</span></button>`).join('')}</div>`;
}
function fishPanel(): string {
  const f = save.farm!, at = reel?.at;
  const text = at === 'pull' ? '<b>Hold anywhere</b> to lift the net, let go to lower it. Keep the fish inside until the line is full!'
    : at === 'bite' ? '<b>A BITE! Pull now!</b>' : at === 'wait' ? 'Quiet now. Wait until the float dips...' : `Every fight you win brings bait (up to ${baitMax(f)}). Fish are treats for your units, or sell them in the Item Shop.`;
  return `<div class="farm-seeds">${FISH.map(x => { const open = !x.zone || zoneBeaten(save, x.zone); return `<span class="icon-tile ${open ? '' : 'locked'}" title="${open ? x.name : `Beat the Zone ${x.zone} guardian`}"><canvas class="px ic-12-2x ${open ? '' : 'mystery-silhouette'}" data-icon="${x.id}" width="12" height="12"></canvas>${open ? `<span class="slot-badge">x${have(x.id)}</span>` : `<span class="slot-badge">Z${x.zone}</span>`}</span>`; }).join('')}</div>
    <div class="info-text">${text}</div>
    <div class="info-actions">${at ? '' : '<button class="px-btn" onclick="openTackle()">TACKLE BOX</button>'}<span class="info-price">${pic('bait')} <b class="${f.bait ? '' : 'short'}">${f.bait}/${baitMax(f)}</b></span><button class="px-btn ${at === 'bite' ? 'btn-berry' : 'btn-gold'} farm-rod" ${!at && !f.bait ? 'disabled' : ''} ${at === 'pull' ? 'data-hold' : `onclick="farmAct('rod')"`}>${at === 'pull' ? 'HOLD' : at === 'bite' ? 'PULL!' : at === 'wait' ? 'STOP' : 'CAST THE LINE'}</button></div>`;
}
let stripX = 0, drags = false;
function render(): void {
  const body = $('farmPanel'), tabs = $('farmTabs');
  $('farmScreen')!.dataset.tab = tab === 'build' && site === 'season' && lvOf(save.farm, 'season') ? 'engine' : tab;
  if (!body || !tabs || !save.farm) return;
  stripX = body.querySelector('.farm-strip')?.scrollLeft ?? stripX;
  tabs.innerHTML = ([['field', 'FIELD'], ['build', 'BUILD'], ['decor', 'DECOR'], ['units', 'UNITS'], ['fish', 'FISH']] as const).map(([k, n]) => `<button class="inv-filter-btn ${tab === k ? 'active' : ''}" onclick="farmAct('tab','${k}')">${n}</button>`).join('');
  body.dataset.tab = tab;
  body.innerHTML = tab === 'field' ? fieldPanel() : tab === 'build' ? buildPanel() : tab === 'decor' ? decorPanel() : tab === 'units' ? unitPanel() : fishPanel();
  const strip = body.querySelector('.farm-strip');
  if (strip) strip.scrollLeft = stripX;
  body.querySelectorAll<HTMLCanvasElement>('[data-unit]').forEach(el => drawUnitIcon(el, el.dataset.unit!));
  const homes = dress(HOMES, seasonOf(save.farm));
  if (tab === 'build' && !homes.complete) homes.addEventListener('load', render, { once: true });
  if (homes.complete) body.querySelectorAll<HTMLCanvasElement>('[data-home]').forEach(el => { const id = el.dataset.home as BuildId, c = el.getContext('2d')!; c.imageSmoothingEnabled = false; if(save.farm?.build[id]?.flipped){c.translate(64,0);c.scale(-1,1);} c.drawImage(homes, LOOK[id][Math.max(1, lvOf(save.farm, id)) - 1] * 64, 0, 64, 64, 0, 0, 64, 64); });
  const trims = dress(TRIM, seasonOf(save.farm));
  if (tab === 'decor' && !trims.complete) trims.addEventListener('load', render, { once: true });
  if (trims.complete) body.querySelectorAll<HTMLCanvasElement>('[data-trim]').forEach(el => {
    const k = DECOR.findIndex(d => d.id === el.dataset.trim), c = el.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    if (el.dataset.trim === 'path') { c.setTransform(2, 0, 0, 2, 4 - cellX(0) * 2, 6 - cellY(0) * 2); paving(c, 0, new Set()); }
    else c.drawImage(trims, (k % 10) * 64, Math.floor(k / 10) * 64, 64, 64, 0, 0, 64, 64);
  });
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
  if (now - drawn < (reel?.at === 'pull' || evolving() || jobs.length || hand.go > 0.02 || walkers.some(w => w.go > 0.02) || drags ? 30 : 62)) return;
  drawn = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tickReel(dt);
  if (save.farm) tickHand(save.farm, dt, j => perform(j, false)); // before painting: a picture never shows half a harvest
  paint(now / 1000, dt);
}

export function initFarmInputs(): void {
  const scene = $('farmScene'), cv = $('farmCanvas'), screen = $('farmScreen');
  if (!scene || !cv || !screen) return;
  let down = -1, cutting = false, drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | undefined;
  const at = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [camX + ((e.clientX - r.left) / r.width) * W, camY + ((e.clientY - r.top) / r.height) * H]; };
  const inUnit = (x: number, y: number): Walker | undefined => [...walkers].sort((a, b) => b.y - a.y).find(q => tab === 'units' && q.out && Math.abs(q.x - x) < 14 && y < q.y + 4 && y > q.y - 32);
  scene.addEventListener('pointerdown', e => {
    if (!save.farm) return;
    if (evolving()) { if (skipEvolve()) evolved(); return; }
    if (reel) { if (reel.at === 'bite') rod(); return; }
    const [x, y] = at(e), i = cellOf(x, y);
    // a stroke over beds works them; a stroke that starts anywhere else moves the land
    // with the hoe, open ground wins over the crown of a tree standing in front of it (PATCH 291: such places could never be tilled)
    const tree = placing || inUnit(x, y) || tab === 'field' && tool === 'hoe' && isFree(save.farm, i) ? -1 : wildAt(x, y);
    if (tree >= 0 && tab === 'field' && tool === 'hoe') { down = tree; cutting = true; order(tree, false); return; } // the hoe strokes through the forest
    if (tree < 0 && !placing && i >= 0 && !inUnit(x, y) && (save.farm.plots[i] !== null || (tab === 'field' && tool === 'hoe' && isFree(save.farm, i)))) { down = i; cutting = false; tab = 'field'; order(i, false); return; }
    drags = true;
    drag = { x: e.clientX, y: e.clientY, cx: camX, cy: camY, moved: false };
  });
  scene.addEventListener('pointermove', e => {
    if (!save.farm) return;
    if (drag) {
      const k = cv.getBoundingClientRect().width / W, dx = (e.clientX - drag.x) / k, dy = (e.clientY - drag.y) / k;
      if (drag.moved || Math.hypot(dx, dy) > 4) { drag.moved = true; follow = false; pan(drag.cx - dx, drag.cy - dy); }
      return;
    }
    if (down < 0) return;
    const f = save.farm, i = cutting ? wildAt(...at(e)) : cellOf(...at(e));
    if (i < 0 || i === down) return;
    down = i;
    if (cutting) { order(i, true); return; }
    if (f.wild.includes(i)) return;
    if (f.plots[i] !== null ? !(tool === 'hoe' && f.plots[i] === 0) : tool === 'hoe') order(i, true);
  });
  scene.addEventListener('pointerup', e => {
    const d = drag;
    drag = undefined;
    if (!d || d.moved || !save.farm) return;
    const [x, y] = at(e), i = cellOf(x, y), f = save.farm;
    if (placing) { if (i >= 0) putDown(i); return; }
    const w = inUnit(x, y);
    if (w) { touchUnit(w); return; }
    const tree = wildAt(x, y);
    if (tree >= 0) { order(tree, false); return; }
    if (i < 0) { if (tab === 'field' && tool === 'hoe') refuse('Your land ends here.'); return; }
    if (decorAt(f, i)) { SFX.click(); tab = 'decor'; held = i; trim = decorAt(f, i)!; render(); return; }
    const b = buildAt(f, i);
    if (!b) { if (tab !== 'units') walkTo(f, x, y); return; }
    SFX.click();
    if (b === homeId() && tab !== 'build') { farmAct('tab', 'units'); return; }
    if (b === 'pond' && tab !== 'build') tab = 'fish'; else { tab = 'build'; site = b; }
    render();
  });
  screen.addEventListener('pointerdown', e => { if (reel?.at === 'pull' && !(e.target as HTMLElement).closest('.lobby-top')) { hold = true; e.preventDefault(); } });
  const up = (): void => { hold = false; down = -1; drags = false; told = false; };
  window.addEventListener('pointercancel', () => { drag = undefined; });
  window.addEventListener('pointerup', e => { if (!(e.target as HTMLElement)?.closest?.('#farmScene')) drag = undefined; });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('blur', up);
  window.addEventListener('keydown', e => { if (e.code === 'Space' && shown() && reel) { e.preventDefault(); if (reel.at === 'bite' && !e.repeat) rod(); else if (reel.at === 'pull') hold = true; } });
  window.addEventListener('keyup', e => { if (e.code === 'Space') hold = false; });
}
export const farmDebug = (): { reel?: Reel; cam: { x: number; y: number; w: number }; hold: (v: boolean) => void; pan: typeof pan; units: Walker[] } => ({ pan, units: walkers, reel, cam: { x: Math.round(camX), y: Math.round(camY), w: W }, hold: v => { hold = v; } });
/** For the DEV bot: what is on the screen, and where a finger has to go (the land is dragged there first, as a player would). */
export function botFarm() {
  const spot = (wx: number, wy: number): { x: number; y: number } => {
    const r = $('farmCanvas')!.getBoundingClientRect();
    return { x: r.left + ((wx - camX) / W) * r.width, y: r.top + ((wy - camY) / H) * r.height };
  };
  return {
    tab, tool, site, unit, trim, placing, queued: jobs.length, busy: new Set(jobs.map(j => j.i)), evolving: evolving(),
    reel: reel ? { at: reel.at, fish: reel.pull.fish, hook: reel.pull.hook, v: reel.pull.v } : undefined,
    cellPoint: (i: number) => { const x = cellX(i) + PW / 2, y = cellY(i) + PH - 8; focus(x, y); return spot(x, y); },
    unitPoint: (id: string) => {
      const w = walkers.find(q => q.id === id);
      if (!w || !w.out || Math.hypot(w.tx - w.x, w.ty - w.y) > 2) return undefined; // still on the way out
      focus(w.x, w.y);
      return spot(w.x, w.y - 12);
    }
  };
}
