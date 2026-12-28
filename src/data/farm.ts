/**
 * THE FARM (PATCH 280), pure rules (tests/farm.test.ts).
 * Nothing here runs on a clock: a crop grows when blocks of ITS colour break in a fight, bait and petting come from won fights.
 * - Field: four crops, one per block colour. A neighbour of another colour helps a crop (+25% growth each side, up to +50%),
 *   four of the same crop in a 2x2 square merge when they are ripe, like a Power Block: bigger harvest. Mix for speed, or match for size.
 * - Land (PATCH 282): 14 x 13 cells, the player decides what lies where: tilled beds, compost, buildings, decorations. Every building has
 *   five levels, is built from Wilds materials, opens something on the farm and lends a LITTLE help in PvE fights (`farmHelp`).
 *   Rule from the owner: farm and fights support each other, but nobody is ever stuck without one of them. Keep the help small.
 * - Units eat what the field gives: red = POWER, green = TALENT, blue = SPIRIT, gold = HEART (bond). Bond hearts limit how much
 *   a unit can learn, so every unit is raised towards something. None of it counts in PvP.
 */
import { LOOT } from './exploreData';
import type { UnitColorGroup } from './units';

export type CropId = 'crop_red' | 'crop_blue' | 'crop_green' | 'crop_gold' | 'crop_bell' | 'crop_snap' | 'crop_chili' | 'crop_ghost' | 'crop_carrot' | 'crop_star' | 'crop_corn' | 'crop_pop';
export type Stat = 'power' | 'talent' | 'spirit';
export interface CropDef { id: CropId; name: string; color: UnitColorGroup; need: number; seed: number; teaches: Stat | 'heart'; col: number }
/** `need` = blocks of its colour until it is ripe; `col` = its row in the field sheet. */
export const CROPS: CropDef[] = [
  { id: 'crop_red', name: 'Ruby Radish', color: 'crimson', need: 24, seed: 5, teaches: 'power', col: 0 },
  { id: 'crop_blue', name: 'Ice Cabbage', color: 'frost', need: 24, seed: 5, teaches: 'spirit', col: 1 },
  { id: 'crop_green', name: 'Candy Mint', color: 'emerald', need: 24, seed: 5, teaches: 'talent', col: 2 },
  { id: 'crop_gold', name: 'Sun Pumpkin', color: 'gold', need: 24, seed: 5, teaches: 'heart', col: 3 }
];
/**
 * The world is always winter, the SEASON ENGINE (PATCH 284, owner's idea) changes the farm. Every season wakes strange crops: they
 * need a wild seed (dropped by monsters), sell well, are strong treats, and sleep while another season is on.
 */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const SEASONS: { id: Season; name: string; lv: number; boost: UnitColorGroup[]; seed: string }[] = [
  { id: 'winter', name: 'WINTER', lv: 0, boost: ['frost', 'crimson'], seed: 'seed_winter' },
  { id: 'spring', name: 'SPRING', lv: 1, boost: ['emerald', 'gold'], seed: 'seed_spring' },
  { id: 'summer', name: 'SUMMER', lv: 3, boost: ['emerald', 'frost'], seed: 'seed_summer' },
  { id: 'autumn', name: 'AUTUMN', lv: 2, boost: ['crimson', 'gold'], seed: 'seed_autumn' }
];
export interface WildCrop extends CropDef { season: Season; lv: number }
export const WILD_CROPS: WildCrop[] = ([
  ['crop_bell', 'Golden Bell Fruit', 'gold', 'spring', 1], ['crop_snap', 'Snapjaw', 'emerald', 'spring', 1],
  ['crop_chili', 'Dragon Chili', 'crimson', 'autumn', 2], ['crop_ghost', 'Ghost Cap', 'frost', 'autumn', 2],
  ['crop_carrot', 'Crystal Carrot', 'frost', 'winter', 3], ['crop_star', 'Star Fruit', 'gold', 'winter', 3],
  ['crop_corn', 'Rainbow Corn', 'emerald', 'summer', 3], ['crop_pop', 'Popsicle Flower', 'frost', 'summer', 3]
] as [CropId, string, UnitColorGroup, Season, number][]).map(([id, name, color, season, lv]) => ({ id, name, color, season, lv, need: 40, seed: 0, teaches: 'heart', col: ['crimson', 'frost', 'emerald', 'gold'].indexOf(color) }));
export const wildCrop = (id?: string): WildCrop | undefined => WILD_CROPS.find(c => c.id === id);
export const cropOf = (id?: string): CropDef | undefined => CROPS.find(c => c.id === id) || wildCrop(id);
export const STAT_TEXT: Record<Stat | 'heart', { name: string; what: string }> = {
  power: { name: 'POWER', what: 'block damage' },
  talent: { name: 'TALENT', what: 'own effect' },
  spirit: { name: 'SPIRIT', what: 'ULT charge' },
  heart: { name: 'HEART', what: 'bond' }
};

export interface FishDef { id: string; name: string; price: number; bond: number; weight: number; speed: number; zone: number; gems?: number }
/** `zone` = first guardian that must be beaten; `speed` = how wildly it pulls. */
export const FISH: FishDef[] = [
  { id: 'fish_minnow', name: 'Silver Minnow', price: 10, bond: 12, weight: 50, speed: 0.7, zone: 0 },
  { id: 'fish_trout', name: 'Ice Trout', price: 24, bond: 25, weight: 30, speed: 1.1, zone: 0 },
  { id: 'fish_carp', name: 'Candy Carp', price: 48, bond: 45, weight: 15, speed: 1.7, zone: 1 },
  { id: 'fish_koi', name: 'Star Koi', price: 110, bond: 90, weight: 5, speed: 3, zone: 3, gems: 1 }
];
export const fishOf = (id?: string): FishDef | undefined => FISH.find(f => f.id === id);
export const FARM_LEVEL = 4, COLS = 14, ROWS = 13, NEIGHBOUR = 0.25, STAT_MAX = 5, STAT_PCT = 3, PET_BOND = 4, GIANT_YIELD = 7, DECOR_MAX = 60;

export type BuildId = 'house' | 'scare' | 'pond' | 'barn' | 'mill' | 'season';
export interface BuildDef { id: BuildId; name: string; w: number; h: number; does: string[]; fight: (lv: number) => string }
/** `does` = what level 1-5 opens on the farm; `fight` = the small help in PvE fights. */
export const BUILDS: BuildDef[] = [
  { id: 'house', name: 'Farmhouse', w: 2, h: 2, does: ['8 garden beds', '12 garden beds', '16 garden beds', '20 garden beds', '24 garden beds'], fight: l => `+${l}% max HP` },
  { id: 'scare', name: 'Scarecrow', w: 1, h: 1, does: ['No snow on beds next to it', 'Those beds grow 10% faster', 'Guards 2 beds around it', 'Those beds grow 20% faster', 'Guards 3 beds around it'], fight: l => `${l * 1.5}% shield at the start` },
  { id: 'pond', name: 'Fishing Pond', w: 2, h: 2, does: ['Holds 5 bait', 'Holds 7 bait', '2 bait for every win', 'Rare fish bite twice as often', 'Holds 10 bait'], fight: l => `ULT starts ${l * 2}% higher` },
  { id: 'barn', name: 'Unit Lodge', w: 2, h: 2, does: ['1 more lesson for every unit', 'Patting gives twice the bond', '2 more lessons', 'Patting gives three times the bond', '3 more lessons'], fight: l => `+${l}% block damage` },
  { id: 'mill', name: 'Windmill', w: 2, h: 2, does: ['1 compost every 2nd win', '1 compost every win', 'Composted beds give 2 more', '2 compost every win', 'Composted beds give 3 more'], fight: l => `+${l}% HP after a win` },
  { id: 'season', name: 'Season Engine', w: 2, h: 2, does: ['Opens SPRING and two strange crops', 'Opens AUTUMN and two strange crops', 'Opens SUMMER, wakes strange WINTER crops', 'Strange crops grow 25% faster', 'Strange crops give 1 more'], fight: l => `+${l * 2}% XP from wins` }
];
export const buildOf = (id: string): BuildDef => BUILDS.find(b => b.id === id)!;
export const BUILD_MAX = 5;
/** Coins and pieces of BOTH monster materials of zone 1, 2, 3...: level N needs things from Zone N. */
export const BUILD_COST = [{ coins: 80, n: 4 }, { coins: 250, n: 6 }, { coins: 500, n: 8 }, { coins: 900, n: 10 }, { coins: 1500, n: 12 }];

export interface DecorDef { id: string; name: string; cost: number; /** The guardian of this zone must be beaten. */ zone: number }
/** Just for looks. The order = the tiles of decor.webp; 'path' is drawn in code. */
export const DECOR: DecorDef[] = ([
  ['lamp', 'Holly Lamp', 40, 0], ['snowman', 'Snowman', 60, 0], ['candy', 'Candy Pole', 50, 0], ['street', 'Street Lamp', 70, 0], ['xmas', 'Christmas Tree', 120, 0], ['pine', 'Snowy Pine', 40, 0], ['berry', 'Holly Bush', 35, 0], ['hedge', 'Hedge', 25, 0], ['sign', 'Signpost', 45, 0], ['shroom', 'Red Mushrooms', 45, 0],
  ['stump', 'Lantern Stump', 60, 1], ['gifts', 'Gift Sleigh', 150, 1], ['pillar', 'Garland Pillar', 110, 1], ['fence', 'Rope Fence', 20, 0], ['barrel', 'Frosty Barrel', 45, 2], ['sled', 'Old Sled', 70, 2], ['icelamp', 'Ice Lantern', 90, 2],
  ['crystal', 'Teal Crystals', 160, 3], ['glowtree', 'Glowcap Tree', 200, 3], ['teallamp', 'Crystal Lamp', 140, 3], ['arch', 'Ice Arch', 260, 3], ['eye', 'Watching Flower', 180, 4], ['violet', 'Violet Lamp', 160, 4], ['owl', 'Owl Statue', 260, 4],
  ['roses', 'Ice Roses', 180, 5], ['topiary', 'Topiary', 160, 5], ['banner', 'Royal Banner', 220, 5], ['goldlamp', 'Golden Lamp', 260, 5], ['fire', 'Blue Fire Bowl', 320, 5], ['knight', 'Ice Knight', 450, 5], ['fountain', 'Frozen Fountain', 600, 5],
  ['scope', 'Telescope', 500, 8], ['planet', 'Little Planet', 650, 8], ['moon', 'Moon Altar', 700, 8], ['startree', 'Star Tree', 900, 8], ['path', 'Stone Path', 5, 0]
] as [string, string, number, number][]).map(([id, name, cost, zone]) => ({ id, name, cost, zone }));
export const decorOf = (id: unknown): DecorDef | undefined => DECOR.find(d => d.id === id);
export const decorAt = (f: FarmSave, i: number): string | undefined => f.decor.find(d => d[1] === i)?.[0];
/** Paths are cheap and do not count towards the limit of 60 things. */
export const decorCount = (f: FarmSave): number => f.decor.filter(d => d[0] !== 'path').length;
export function buyDecor(s: Store, id: string, i: number): boolean {
  const d = decorOf(id), f = s.farm!;
  if (!d || s.coins < d.cost || !isFree(f, i) || (id !== 'path' && decorCount(f) >= DECOR_MAX)) return false;
  s.coins -= d.cost;
  f.decor.push([id, i]);
  return true;
}
/** Moving is always free. */
export function moveDecor(f: FarmSave, from: number, to: number): boolean {
  const d = f.decor.find(q => q[1] === from);
  if (!d || !isFree(f, to)) return false;
  d[1] = to;
  return true;
}
/** Take it away: half the price comes back. */
export function sellDecor(s: Store, i: number): number {
  const f = s.farm!, d = decorOf(decorAt(f, i));
  if (!d) return 0;
  f.decor = f.decor.filter(q => q[1] !== i);
  const back = Math.floor(d.cost / 2);
  s.coins += back;
  return back;
}
export interface Plot { c: CropId; g: number; snow?: boolean; fert?: boolean }
/** null = snowy ground, 0 = a tilled empty bed. */
export type Cell = Plot | 0 | null;
export interface Built { lv: number; at: number; flipped?: boolean }
export interface FarmSave { v: 4; plots: Cell[]; build: Partial<Record<BuildId, Built>>; decor: [string, number][]; care: Record<string, Partial<Record<Stat, number>>>; bait: number; pet: string[]; wins?: number; season?: Season; /** Cells still under trees, rocks, logs and brambles. */ wild: number[] }
const cell = (x: number, y: number): number => y * COLS + x;
export const newFarm = (): FarmSave => {
  const plots: Cell[] = Array(COLS * ROWS).fill(null);
  for (const [x, y] of [[5, 5], [6, 5], [5, 6], [6, 6]]) plots[cell(x, y)] = 0;
  const f: FarmSave = { v: 4, plots, build: { house: { lv: 1, at: cell(3, 3) }, pond: { lv: 1, at: cell(8, 5) } }, decor: [], care: {}, bait: 3, pet: [], wild: [] };
  return overgrow(f);
};
const plotFrom = (p: unknown): Plot | undefined => { const q = p as Plot | null; return q && cropOf(q.c) ? { c: q.c, g: Math.max(0, Number(q.g) || 0), ...(q.snow ? { snow: true } : {}), ...(q.fert ? { fert: true } : {}) } : undefined; };
/** The land starts as a wild forest (PATCH 284): trees everywhere except right beside what already stands there. */
function overgrow(f: FarmSave): FarmSave {
  const near = (i: number): boolean => { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = (i % COLS) + x, Y = Math.floor(i / COLS) + y; if (X >= 0 && X < COLS && Y >= 0 && Y < ROWS && !isFree(f, cell(X, Y))) return true; } return false; };
  f.wild = f.plots.map((_, i) => i).filter(i => !near(i) && (i * 37 + 11) % 9 > 0); // a few gaps let the light in
  return f;
}
/** 0-4 = tree, tree, boulder, log, bramble: always the same thing on the same cell. */
export const wildKind = (i: number): number => [0, 1, 4, 0, 2, 1, 0, 3, 4, 1, 2][(i * 29 + Math.floor(i / COLS) * 7) % 11];
/** Clear one cell. Free, and the forest gives something back now and then. */
export function clearWild(s: Store, i: number, rnd: () => number = Math.random): { coins: number; id?: string } | undefined {
  const f = s.farm!;
  if (!f.wild.includes(i)) return undefined;
  f.wild = f.wild.filter(k => k !== i);
  const r = rnd(), id = r < 0.12 ? 'compost' : r < 0.16 ? 'seed_spring' : undefined, coins = id ? 0 : 1 + Math.floor(rnd() * 3);
  if (id) give(s, id, 1); else s.coins += coins;
  return { coins, id };
}
/** Old (PATCH 280: 4 x 3 beds, opened in steps) or damaged saves never break the farm. */
export function fixFarm(f: unknown): FarmSave {
  const n = newFarm(); let o = f as (Omit<Partial<FarmSave>, 'v'> & { v?: number; size?: number; lamps?: number[] }) | undefined;
  if (!o || typeof o !== 'object') return n;
  if (o.v === 2) { // PATCH 282 had 9 x 8 cells: the same farm in the middle of the bigger land
    const move = (i: unknown): number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 72 ? cell(((i as number) % 9) + 2, Math.floor((i as number) / 9) + 2) : -1;
    const plots: Cell[] = Array(COLS * ROWS).fill(null);
    if (Array.isArray(o.plots)) o.plots.slice(0, 72).forEach((p, i) => { plots[move(i)] = p; });
    o = { ...o, v: 4, plots, build: Object.fromEntries(Object.entries(o.build || {}).map(([k, b]) => [k, { lv: b?.lv, at: move(b?.at) }])) as FarmSave['build'], decor: (Array.isArray(o.lamps) ? o.lamps : []).map(i => ['lamp', move(i)]) };
  }
  const grown = o.v === 4 && Array.isArray(o.wild); // farms from before the forest get one round their own things
  n.wild = [];
  if (o.v === 3 || o.v === 4) {
    n.build = {};
    n.plots.fill(null);
    for (const b of BUILDS) {
      const q = o.build?.[b.id], lv = Math.max(1, Math.min(BUILD_MAX, Math.floor(Number(q?.lv) || 1)));
      if (q && Number.isInteger(q.at) && canPlace(n, b.id, q.at)) n.build[b.id] = { lv, at: q.at, ...(q.flipped===true?{flipped:true}:{}) };
    }
    if (!n.build.house || !n.build.pond) for (const id of ['house', 'pond'] as BuildId[]) if (!n.build[id]) { const at = n.plots.findIndex((_, i) => canPlace(n, id, i)); n.build[id] = { lv: 1, at }; }
    if (Array.isArray(o.plots)) o.plots.slice(0, COLS * ROWS).forEach((p, i) => { if (p !== null && isFree(n, i) && beds(n) < bedMax(n)) n.plots[i] = plotFrom(p) || 0; });
    if (Array.isArray(o.decor)) for (const q of o.decor.slice(0, COLS * ROWS)) if (Array.isArray(q) && decorOf(q[0]) && Number.isInteger(q[1]) && isFree(n, q[1]) && (q[0] === 'path' || decorCount(n) < DECOR_MAX)) n.decor.push([q[0], q[1]]);
  } else if (Array.isArray(o.plots)) {
    const size = [4, 6, 8, 12].includes(o.size!) ? o.size! : 4;
    if (size > 8) n.build.house!.lv = 2; // the beds that were paid for stay
    n.build.pond!.at = cell(9, 5);
    [0, 1, 4, 5, 2, 6, 3, 7, 8, 9, 10, 11].slice(0, size).forEach(k => { n.plots[cell(5 + (k % 4), 5 + Math.floor(k / 4))] = plotFrom(o.plots![k]) || 0; });
  }
  if (o.season && seasonsOpen(n).some(x => x.id === o!.season)) n.season = o.season;
  if (o.care && typeof o.care === 'object') n.care = o.care;
  n.bait = Math.max(0, Math.min(baitMax(n), Math.floor(Number(o.bait ?? 3)) || 0));
  if (grown) n.wild = [...new Set(o.wild!.filter(i => Number.isInteger(i) && isFree(n, i)))]; else overgrow(n);
  if (Array.isArray(o.pet)) n.pet = o.pet.filter(x => typeof x === 'string').slice(0, 5);
  n.wins = Math.max(0, Math.floor(Number(o.wins) || 0));
  return n;
}

// ───────── the land ─────────
export const lvOf = (f: FarmSave | undefined, id: BuildId): number => f?.build[id]?.lv || 0;
export const seasonOf = (f: FarmSave | undefined): Season => f?.season || 'winter';
export const seasonsOpen = (f: FarmSave): typeof SEASONS => SEASONS.filter(x => x.lv <= lvOf(f, 'season'));
export function setSeason(f: FarmSave, id: Season): boolean {
  if (id === seasonOf(f) || !seasonsOpen(f).some(x => x.id === id)) return false;
  f.season = id;
  if (id !== 'winter') f.plots.forEach(p => { if (p) delete p.snow; }); // it thaws
  return true;
}
/** Strange crops that can be planted now. */
export const wildNow = (f: FarmSave): WildCrop[] => WILD_CROPS.filter(c => c.season === seasonOf(f) && c.lv <= lvOf(f, 'season'));
/** A strange crop sleeps while its season is not on. */
export const asleep = (f: FarmSave, p: Plot): boolean => { const w = wildCrop(p.c); return !!w && w.season !== seasonOf(f) && !ripe(p); };
/** Wild seeds fall from Wilds monsters once the farm exists; before the engine stands only spring seeds, and rarely. */
export function rollSeed(f: FarmSave | undefined, elite: boolean, boss: boolean, rnd: () => number = Math.random): string | undefined {
  if (!f) return undefined;
  const lv = lvOf(f, 'season'), kinds = lv ? [...new Set(WILD_CROPS.filter(c => c.lv <= lv).map(c => SEASONS.find(x => x.id === c.season)!.seed))] : ['seed_spring'];
  return rnd() < (boss ? 0.8 : elite ? 0.4 : 0.14) * (lv ? 1 : 0.4) ? kinds[Math.floor(rnd() * kinds.length)] : undefined;
}
/** Now and then a wild seed hangs in the weed round the catch. */
export function weedSeed(f: FarmSave | undefined, rnd: () => number = Math.random): string | undefined {
  if (!f || rnd() > 0.25) return undefined;
  const lv = Math.max(1, lvOf(f, 'season')), c = WILD_CROPS.filter(x => x.lv <= lv);
  return SEASONS.find(x => x.id === c[Math.floor(rnd() * c.length)].season)!.seed;
}

export const bedMax = (f: FarmSave): number => 4 + 4 * Math.max(1, lvOf(f, 'house'));
export const beds = (f: FarmSave): number => f.plots.filter(p => p !== null).length;
export const baitMax = (f: FarmSave): number => [5, 5, 7, 7, 7, 10][lvOf(f, 'pond')];
export const cellsOf = (id: BuildId, at: number): number[] => { const b = buildOf(id); return Array.from({ length: b.w * b.h }, (_, k) => at + (k % b.w) + Math.floor(k / b.w) * COLS); };
export function buildAt(f: FarmSave, i: number): BuildId | undefined { return BUILDS.find(b => f.build[b.id] && cellsOf(b.id, f.build[b.id]!.at).includes(i))?.id; }
export const isFree = (f: FarmSave, i: number): boolean => i >= 0 && i < COLS * ROWS && f.plots[i] === null && !buildAt(f, i) && !decorAt(f, i) && !f.wild.includes(i);
/** `at` = the upper left cell. A building may stand on its own old place. */
export function canPlace(f: FarmSave, id: BuildId, at: number): boolean {
  const b = buildOf(id);
  return at >= 0 && (at % COLS) + b.w <= COLS && Math.floor(at / COLS) + b.h <= ROWS && cellsOf(id, at).every(i => f.plots[i] === null && !decorAt(f, i) && !f.wild.includes(i) && [undefined, id].includes(buildAt(f, i)));
}
/** Hoe: snowy ground becomes a bed, an empty bed becomes ground again. */
export function till(f: FarmSave, i: number): 'dug' | 'filled' | 'full' | 'no' {
  if (f.plots[i] === 0) { f.plots[i] = null; return 'filled'; }
  if (!isFree(f, i)) return 'no';
  if (beds(f) >= bedMax(f)) return 'full';
  f.plots[i] = 0;
  return 'dug';
}
export function buildCost(id: BuildId, lv: number): { coins: number; mats: Record<string, number> } | undefined {
  const c = BUILD_COST[lv - 1];
  return c && { coins: c.coins, mats: Object.fromEntries(LOOT.filter(l => l.zone === lv && !l.rare).slice(0, 2).map(l => [l.id, c.n])) };
}
/** Next level, or a new building at `at`. */
export function raiseBuilding(s: Store, id: BuildId, at?: number): boolean {
  const f = s.farm!, have = f.build[id], cost = buildCost(id, (have?.lv || 0) + 1);
  if (!cost || s.coins < cost.coins || Object.entries(cost.mats).some(([k, n]) => (s.loot?.[k] || 0) < n) || (!have && (at === undefined || !canPlace(f, id, at)))) return false;
  s.coins -= cost.coins;
  for (const [k, n] of Object.entries(cost.mats)) if (!(s.loot![k] -= n)) delete s.loot![k];
  if (have) have.lv++; else f.build[id] = { lv: 1, at: at! };
  return true;
}
/** How far a cell is from the scarecrow, if it guards it. */
export function guarded(f: FarmSave, i: number): boolean {
  const b = f.build.scare;
  if (!b) return false;
  return Math.max(Math.abs((b.at % COLS) - (i % COLS)), Math.abs(Math.floor(b.at / COLS) - Math.floor(i / COLS))) <= [0, 1, 1, 2, 2, 3][b.lv];
}
/** What the farm lends to PvE fights, in percent of max HP / damage / gauge. All small on purpose. */
export const farmHelp = (f: FarmSave | undefined): { hp: number; shield: number; ult: number; dmg: number; heal: number; xp: number } =>
  ({ hp: lvOf(f, 'house'), shield: lvOf(f, 'scare') * 1.5, ult: lvOf(f, 'pond') * 2, dmg: lvOf(f, 'barn'), heal: lvOf(f, 'mill'), xp: lvOf(f, 'season') * 2 });

export const ripe = (p: Cell | undefined): boolean => !!p && p.g >= cropOf(p.c)!.need;
/** 0 sprout, 1 young, 2 leafy, 3 ripe. */
export const stageOf = (p: Plot): number => ripe(p) ? 3 : Math.min(2, Math.floor((p.g / cropOf(p.c)!.need) * 3));
function around(i: number): number[] {
  const x = i % COLS, y = Math.floor(i / COLS);
  return [x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, y > 0 ? i - COLS : -1, y < ROWS - 1 ? i + COLS : -1].filter(n => n >= 0);
}
/** Crops of another colour next door, compost and the scarecrow add up. */
export function growthOf(f: FarmSave, i: number): number {
  const p = f.plots[i];
  if (!p) return 1;
  const next = around(i).filter(n => { const q = f.plots[n]; return q && q.c !== p.c; }).length, sc = lvOf(f, 'scare');
  return 1 + NEIGHBOUR * Math.min(2, next) + (lvOf(f, 'season') && SEASONS.find(x => x.id === seasonOf(f))!.boost.includes(cropOf(p.c)!.color as UnitColorGroup) ? 0.25 : 0) + (wildCrop(p.c) && lvOf(f, 'season') > 3 ? 0.25 : 0) + (p.fert ? 0.5 : 0) + (sc > 1 && guarded(f, i) ? (sc > 3 ? 0.2 : 0.1) : 0);
}
/** `n` blocks of a colour broke. Returns how many crops became ripe. */
export function grow(f: FarmSave, color: string, n: number): number {
  let done = 0;
  f.plots.forEach((p, i) => {
    if (!p || p.snow || ripe(p) || asleep(f, p) || cropOf(p.c)!.color !== color) return;
    p.g = Math.min(cropOf(p.c)!.need, p.g + n * growthOf(f, i));
    if (ripe(p)) done++;
  });
  return done;
}
/** The 2x2 squares of one ripe crop, as their top left plots; no plot is used twice. */
export function giants(f: FarmSave): number[] {
  const used = new Set<number>(), out: number[] = [];
  for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) {
    const i = y * COLS + x, four = [i, i + 1, i + COLS, i + COLS + 1];
    if (four.every(k => !used.has(k) && ripe(f.plots[k]) && !wildCrop((f.plots[k] as Plot).c) && !(f.plots[k] as Plot).snow && (f.plots[k] as Plot).c === (f.plots[i] as Plot).c)) { four.forEach(k => used.add(k)); out.push(i); }
  }
  return out;
}
export const giantAt = (f: FarmSave, i: number): number => giants(f).find(g => [g, g + 1, g + COLS, g + COLS + 1].includes(i)) ?? -1;

export type Store = { coins: number; loot?: Record<string, number>; farm?: FarmSave };
const give = (s: Store, id: string, n: number): void => { (s.loot ||= {})[id] = (s.loot[id] || 0) + n; };
export function plant(s: Store, i: number, id: CropId): boolean {
  const f = s.farm!, c = cropOf(id);
  if (!c || f.plots[i] !== 0 || s.coins < c.seed) return false;
  const w = wildCrop(id);
  if (w) {
    const seed = SEASONS.find(x => x.id === w.season)!.seed;
    if (!wildNow(f).includes(w) || !s.loot?.[seed]) return false;
    if (!(s.loot[seed] -= 1)) delete s.loot[seed];
  }
  s.coins -= c.seed;
  f.plots[i] = { c: id, g: 0 };
  return true;
}
export function harvest(s: Store, i: number): { id: CropId; n: number; giant: boolean } | undefined {
  const f = s.farm!, p = f.plots[i];
  if (!p || p.snow || !ripe(p)) return undefined;
  const g = giantAt(f, i), id = p.c, four = g < 0 ? [i] : [g, g + 1, g + COLS, g + COLS + 1], mill = lvOf(f, 'mill'), more = mill > 4 ? 3 : mill > 2 ? 2 : 1;
  const n = (g < 0 ? 1 : GIANT_YIELD) + four.filter(k => (f.plots[k] as Plot).fert).length * more + (wildCrop(id) && lvOf(f, 'season') > 4 ? 1 : 0);
  for (const k of four) f.plots[k] = 0;
  give(s, id, n);
  return { id, n, giant: g >= 0 };
}
/** Compost makes a growing crop faster and its harvest bigger. */
export function compost(s: Store, i: number): boolean {
  const p = s.farm!.plots[i];
  if (!p || p.fert || ripe(p) || !s.loot?.compost) return false;
  if (!(s.loot.compost -= 1)) delete s.loot.compost;
  p.fert = true;
  return true;
}
/** A fight was won: bait, one snowed-in plot now and then, and the deck wants a pat on the head. */
export function farmWin(s: { farm?: FarmSave; loot?: Record<string, number> }, deck: string[], rnd: () => number = Math.random): void {
  const f = s.farm!, mill = lvOf(f, 'mill');
  f.wins = (f.wins || 0) + 1;
  f.bait = Math.max(f.bait, Math.min(baitMax(f), f.bait + (lvOf(f, 'pond') > 2 ? 2 : 1)));
  f.pet = [...new Set(deck)];
  const heap = mill > 3 ? 2 : mill > 1 ? 1 : mill && f.wins % 2 === 0 ? 1 : 0;
  if (heap) (s.loot ||= {}).compost = (s.loot!.compost || 0) + heap;
  const bare = f.plots.filter((p, i): p is Plot => !!p && !p.snow && !ripe(p) && !guarded(f, i));
  if (seasonOf(f) === 'winter' && bare.length && f.plots.filter(p => p && p.snow).length < 2 && rnd() < 0.35) bare[Math.floor(rnd() * bare.length)].snow = true;
}

// ───────── raising units ─────────
export const careOf = (f: FarmSave | undefined, unit: string, stat: Stat): number => Math.max(0, Math.min(STAT_MAX, Math.floor(f?.care[unit]?.[stat] || 0)));
export const learned = (f: FarmSave | undefined, unit: string): number => careOf(f, unit, 'power') + careOf(f, unit, 'talent') + careOf(f, unit, 'spirit');
/** Every heart of bond makes room for two lessons: at LV.5 ten of the fifteen, so a unit has to choose. */
export const roomFor = (bondLv: number, f?: FarmSave): number => bondLv * 2 + [0, 1, 1, 2, 2, 3][lvOf(f, 'barn')];
export const petBond = (f: FarmSave): number => PET_BOND * (lvOf(f, 'barn') > 3 ? 3 : lvOf(f, 'barn') > 1 ? 2 : 1);
export const careMult = (f: FarmSave | undefined, unit: string, stat: Stat): number => 1 + (careOf(f, unit, stat) * STAT_PCT) / 100;
export const lessonCost = (lv: number): number => lv + 1;
export const cropFor = (stat: Stat): CropDef => CROPS.find(c => c.teaches === stat)!;
export function teach(s: Store, unit: string, stat: Stat, bondLv: number): boolean {
  const f = s.farm!, lv = careOf(f, unit, stat), id = cropFor(stat).id, n = lessonCost(lv);
  if (lv >= STAT_MAX || learned(f, unit) >= roomFor(bondLv, f) || (s.loot?.[id] || 0) < n) return false;
  if (!(s.loot![id] -= n)) delete s.loot![id];
  (f.care[unit] ||= {})[stat] = lv + 1;
  return true;
}
/** Start over: every crop it ate comes back. */
export function unteach(s: Store, unit: string): number {
  let n = 0;
  for (const stat of ['power', 'talent', 'spirit'] as Stat[]) {
    const lv = careOf(s.farm, unit, stat), back = (lv * (lv + 1)) / 2;
    if (back) give(s, cropFor(stat).id, back);
    n += back;
  }
  delete s.farm!.care[unit];
  return n;
}
/** Food that only makes a unit happy: pumpkins and fish. */
export const HEART_FOOD: { id: string; bond: number }[] = [{ id: 'crop_gold', bond: 15 }, ...WILD_CROPS.map(c => ({ id: c.id, bond: 70 })), ...FISH.map(f => ({ id: f.id, bond: f.bond }))];

// ───────── fishing ─────────
export function rollFish(beaten: (zone: number) => boolean, rnd: () => number = Math.random, pond = 0): FishDef {
  const list = FISH.filter(f => !f.zone || beaten(f.zone)), w = (f: FishDef): number => f.weight * (pond > 3 && f.zone ? 2 : 1);
  let r = rnd() * list.reduce((a, f) => a + w(f), 0);
  return list.find(f => (r -= w(f)) < 0) || list[0];
}
export interface Pull { fish: number; goal: number; wait: number; hook: number; v: number; line: number; done: 0 | 1 | -1 }
export const HOOK = 0.3, newPull = (): Pull => ({ fish: 0.4, goal: 0.5, wait: 0.8, hook: 0.35, v: 0, line: 0.35, done: 0 });
/** One step of the pull: hold = the net rises, let go = it sinks. The line fills while the fish is inside the net. */
export function stepPull(p: Pull, dt: number, hold: boolean, speed: number, rnd: () => number = Math.random): Pull {
  if (p.done) return p;
  if ((p.wait -= dt) <= 0) { p.goal = 0.06 + rnd() * 0.88; p.wait = (0.7 + rnd() * 0.9) / speed; }
  p.fish += (p.goal - p.fish) * Math.min(1, dt * 1.9 * speed);
  p.v = Math.max(-0.95, Math.min(0.95, p.v + (hold ? 2.3 : -2.0) * dt));
  p.hook += p.v * dt;
  if (p.hook < HOOK / 2) { p.hook = HOOK / 2; p.v = Math.max(0, -p.v * 0.25); }
  if (p.hook > 1 - HOOK / 2) { p.hook = 1 - HOOK / 2; p.v = Math.min(0, p.v); }
  p.line = Math.max(0, Math.min(1, p.line + (Math.abs(p.fish - p.hook) < HOOK / 2 + 0.02 ? 0.2 : -0.15) * dt));
  p.done = p.line >= 1 ? 1 : p.line <= 0 ? -1 : 0;
  return p;
}
/** Crops that became ripe since the last victory window. */
export const farmRun = { ripe: 0 };
