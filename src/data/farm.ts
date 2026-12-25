/**
 * THE FARM (PATCH 280), pure rules (tests/farm.test.ts).
 * Nothing here runs on a clock: a crop grows when blocks of ITS colour break in a fight, bait and petting come from won fights.
 * - Field: four crops, one per block colour. A neighbour of another colour helps a crop (+25% growth each side, up to +50%),
 *   four of the same crop in a 2x2 square merge when they are ripe, like a Power Block: bigger harvest. Mix for speed, or match for size.
 * - Units eat what the field gives: red = POWER, green = TALENT, blue = SPIRIT, gold = HEART (bond). Bond hearts limit how much
 *   a unit can learn, so every unit is raised towards something. None of it counts in PvP.
 */
import type { UnitColorGroup } from './units';

export type CropId = 'crop_red' | 'crop_blue' | 'crop_green' | 'crop_gold';
export type Stat = 'power' | 'talent' | 'spirit';
export interface CropDef { id: CropId; name: string; color: UnitColorGroup; need: number; seed: number; teaches: Stat | 'heart'; col: number }
/** `need` = blocks of its colour until it is ripe; `col` = its row in the field sheet. */
export const CROPS: CropDef[] = [
  { id: 'crop_red', name: 'Ruby Radish', color: 'crimson', need: 24, seed: 5, teaches: 'power', col: 0 },
  { id: 'crop_blue', name: 'Ice Cabbage', color: 'frost', need: 24, seed: 5, teaches: 'spirit', col: 1 },
  { id: 'crop_green', name: 'Candy Mint', color: 'emerald', need: 24, seed: 5, teaches: 'talent', col: 2 },
  { id: 'crop_gold', name: 'Sun Pumpkin', color: 'gold', need: 24, seed: 5, teaches: 'heart', col: 3 }
];
export const cropOf = (id?: string): CropDef | undefined => CROPS.find(c => c.id === id);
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
export const BAIT_MAX = 5, FARM_LEVEL = 4, COLS = 4, ROWS = 3, NEIGHBOUR = 0.25, STAT_MAX = 5, STAT_PCT = 3, PET_BOND = 4, GIANT_YIELD = 7;
/** Field sizes and what each step costs. Plots open left to right, two rows first, so the first four are a 2x2. */
export const SIZES = [4, 6, 8, 12], GROW_COST = [150, 400, 900];
export const OPEN_ORDER = [0, 1, 4, 5, 2, 6, 3, 7, 8, 9, 10, 11];

export interface Plot { c: CropId; g: number; snow?: boolean }
export interface FarmSave { size: number; plots: (Plot | null)[]; care: Record<string, Partial<Record<Stat, number>>>; bait: number; pet: string[] }
export const newFarm = (): FarmSave => ({ size: 4, plots: Array(COLS * ROWS).fill(null), care: {}, bait: 3, pet: [] });
/** Old or damaged saves never break the farm. */
export function fixFarm(f: unknown): FarmSave {
  const n = newFarm(), o = f as Partial<FarmSave> | undefined;
  if (!o || typeof o !== 'object') return n;
  if (SIZES.includes(o.size!)) n.size = o.size!;
  if (Array.isArray(o.plots)) n.plots = n.plots.map((_, i) => { const p = o.plots![i]; return p && cropOf(p.c) ? { c: p.c, g: Math.max(0, Number(p.g) || 0), ...(p.snow ? { snow: true } : {}) } : null; });
  if (o.care && typeof o.care === 'object') n.care = o.care;
  n.bait = Math.max(0, Math.min(BAIT_MAX, Math.floor(Number(o.bait ?? 3)) || 0));
  if (Array.isArray(o.pet)) n.pet = o.pet.filter(x => typeof x === 'string').slice(0, 5);
  return n;
}

export const isOpen = (f: FarmSave, i: number): boolean => OPEN_ORDER.indexOf(i) < f.size;
export const ripe = (p: Plot | null | undefined): boolean => !!p && p.g >= cropOf(p.c)!.need;
/** 0 sprout, 1 young, 2 leafy, 3 ripe. */
export const stageOf = (p: Plot): number => ripe(p) ? 3 : Math.min(2, Math.floor((p.g / cropOf(p.c)!.need) * 3));
function around(i: number): number[] {
  const x = i % COLS, y = Math.floor(i / COLS);
  return [x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, y > 0 ? i - COLS : -1, y < ROWS - 1 ? i + COLS : -1].filter(n => n >= 0);
}
/** 1, 1.25 or 1.5: crops of another colour next door. */
export function growthOf(f: FarmSave, i: number): number {
  const p = f.plots[i];
  return p ? 1 + NEIGHBOUR * Math.min(2, around(i).filter(n => f.plots[n] && f.plots[n]!.c !== p.c).length) : 1;
}
/** `n` blocks of a colour broke. Returns how many crops became ripe. */
export function grow(f: FarmSave, color: string, n: number): number {
  let done = 0;
  f.plots.forEach((p, i) => {
    if (!p || p.snow || ripe(p) || cropOf(p.c)!.color !== color) return;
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
    if (four.every(k => !used.has(k) && ripe(f.plots[k]) && !f.plots[k]!.snow && f.plots[k]!.c === f.plots[i]!.c)) { four.forEach(k => used.add(k)); out.push(i); }
  }
  return out;
}
export const giantAt = (f: FarmSave, i: number): number => giants(f).find(g => [g, g + 1, g + COLS, g + COLS + 1].includes(i)) ?? -1;

export type Store = { coins: number; loot?: Record<string, number>; farm?: FarmSave };
const give = (s: Store, id: string, n: number): void => { (s.loot ||= {})[id] = (s.loot[id] || 0) + n; };
export function plant(s: Store, i: number, id: CropId): boolean {
  const f = s.farm!, c = cropOf(id);
  if (!c || !isOpen(f, i) || f.plots[i] || s.coins < c.seed) return false;
  s.coins -= c.seed;
  f.plots[i] = { c: id, g: 0 };
  return true;
}
export function harvest(s: Store, i: number): { id: CropId; n: number; giant: boolean } | undefined {
  const f = s.farm!, p = f.plots[i];
  if (!p || p.snow || !ripe(p)) return undefined;
  const g = giantAt(f, i), id = p.c, n = g < 0 ? 1 : GIANT_YIELD;
  for (const k of g < 0 ? [i] : [g, g + 1, g + COLS, g + COLS + 1]) f.plots[k] = null;
  give(s, id, n);
  return { id, n, giant: g >= 0 };
}
export function expand(s: Store): boolean {
  const f = s.farm!, k = SIZES.indexOf(f.size), cost = GROW_COST[k];
  if (cost === undefined || s.coins < cost) return false;
  s.coins -= cost;
  f.size = SIZES[k + 1];
  return true;
}
/** A fight was won: bait, one snowed-in plot now and then, and the deck wants a pat on the head. */
export function farmWin(f: FarmSave, deck: string[], rnd: () => number = Math.random): void {
  f.bait = Math.min(BAIT_MAX, f.bait + 1);
  f.pet = [...new Set(deck)];
  const bare = f.plots.filter((p): p is Plot => !!p && !p.snow && !ripe(p));
  if (bare.length && f.plots.filter(p => p?.snow).length < 2 && rnd() < 0.35) bare[Math.floor(rnd() * bare.length)].snow = true;
}

// ───────── raising units ─────────
export const careOf = (f: FarmSave | undefined, unit: string, stat: Stat): number => Math.max(0, Math.min(STAT_MAX, Math.floor(f?.care[unit]?.[stat] || 0)));
export const learned = (f: FarmSave | undefined, unit: string): number => careOf(f, unit, 'power') + careOf(f, unit, 'talent') + careOf(f, unit, 'spirit');
/** Every heart of bond makes room for two lessons: at LV.5 ten of the fifteen, so a unit has to choose. */
export const roomFor = (bondLv: number): number => bondLv * 2;
export const careMult = (f: FarmSave | undefined, unit: string, stat: Stat): number => 1 + (careOf(f, unit, stat) * STAT_PCT) / 100;
export const lessonCost = (lv: number): number => lv + 1;
export const cropFor = (stat: Stat): CropDef => CROPS.find(c => c.teaches === stat)!;
export function teach(s: Store, unit: string, stat: Stat, bondLv: number): boolean {
  const f = s.farm!, lv = careOf(f, unit, stat), id = cropFor(stat).id, n = lessonCost(lv);
  if (lv >= STAT_MAX || learned(f, unit) >= roomFor(bondLv) || (s.loot?.[id] || 0) < n) return false;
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
export const HEART_FOOD: { id: string; bond: number }[] = [{ id: 'crop_gold', bond: 15 }, ...FISH.map(f => ({ id: f.id, bond: f.bond }))];

// ───────── fishing ─────────
export function rollFish(beaten: (zone: number) => boolean, rnd: () => number = Math.random): FishDef {
  const list = FISH.filter(f => !f.zone || beaten(f.zone));
  let r = rnd() * list.reduce((a, f) => a + f.weight, 0);
  return list.find(f => (r -= f.weight) < 0) || list[0];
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
