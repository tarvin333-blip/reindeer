/**
 * WHAT MONSTER MATERIALS ARE FOR (PATCH 268).
 * - Tavern > COOK: one meal per zone from its two materials. A meal is packed in the Bag; once eaten its effect stays for
 *   MEAL_FIGHTS fights (never in PvP). The effects are the 2-piece set passives, so a meal lends a hero what a set would give.
 * - Forge > CRAFT: any set piece of a zone whose guardian is beaten, chosen by the player (drops stay random).
 */
import { EMBER_PCT, EMBER_S, GEAR_SETS, REWIND_PCT, VEIL_S, type SetClass, type SetP2 } from './gearSets';
import { ITEMS, STAGES, type Rarity } from './itemsAndStages';
import { LOOT_BY_ID, lootForZone } from './exploreData';
import { SHOP_CONSUMABLES, type ShopConsumableDef } from './campFacilities';
import { BAG_STACK } from './shop';
import { catchOf, deepUse, FEASTS, FISH_GEAR } from './deepFish';

export const MEAL_FIGHTS = 5, MEAL_MATS = 3;
export interface MealDef extends ShopConsumableDef { type: 'meal'; zone: number; kind: SetP2 }
const meal = (zone: number, name: string, kind: SetP2, desc: string): MealDef =>
  ({ id: 'meal_' + zone, zone, name, kind, desc, type: 'meal', costCoins: 0, minShopLv: 0 });
export const MEALS: MealDef[] = [
  meal(1, 'Jelly Cookie Cake', 'startShield', 'Start with a shield of 10% max HP'),
  meal(2, 'Frostfang Broth', 'greenRegen', 'Heal 1% max HP every 3 s'),
  meal(3, 'Clockmaker Toast', 'redCrit', 'Red clears of 4+ make your next strike a sure CRIT'),
  meal(4, 'Wishing Tea', 'orbLuck', 'Crash Orbs come 25% more often'),
  meal(5, 'Krampus Curry', 'bloodPact', 'Very hot! ATK and MAG +30%, but max HP -25%'),
  meal(6, 'Magma Fondue', 'embers', `Strikes set the enemy on fire: ${EMBER_PCT}% ATK a second for ${EMBER_S} s`),
  meal(7, 'Gummy Parfait', 'sugarRush', 'Green clears of 4+ give HASTE for 5 s'),
  meal(8, 'Starfall Soda', 'fallingStar', 'Every CHAIN step drops a star on the enemy: 60% MAG'),
  meal(9, 'Cuckoo Roll', 'rewind', `Each strike turns the enemy's clock back ${REWIND_PCT}%`),
  meal(10, 'Aurora Mochi', 'veil', `A veil halves one hit every ${VEIL_S} s`)
];
/** Feasts from the deep pools (PATCH 285): a passive AND a stat boost. */
export const FEAST_MEALS: MealDef[] = FEASTS.map(f => ({ id: f.id, zone: 0, name: f.name, kind: f.kind, desc: f.what, type: 'meal', costCoins: 0, minShopLv: 0 }));
export const mealOf = (id?: string): MealDef | undefined => MEALS.find(m => m.id === id) || FEAST_MEALS.find(m => m.id === id);
/** Everything the bag can hold. */
export const BAG_ITEMS: ShopConsumableDef[] = [...SHOP_CONSUMABLES, ...MEALS, ...FEAST_MEALS];

/** Food for the bag from the farm's own field (PATCH 280). */
export const DISHES: { id: string; mats: Record<string, number> }[] = [
  { id: 'heal_soup', mats: { crop_green: 2, crop_gold: 1 } },
  { id: 'heal_stew', mats: { crop_green: 2, crop_blue: 2, crop_gold: 2 } }
];
export const dishOf = (id: string) => DISHES.find(d => d.id === id);
export function cookDish(s: Purse, id: string): boolean {
  const d = dishOf(id);
  if (!d || (s.bag?.[id] || 0) >= BAG_STACK || !canPay(s, { coins: 0, mats: d.mats })) return false;
  pay(s, { coins: 0, mats: d.mats });
  (s.bag ||= {})[id] = (s.bag[id] || 0) + 1;
  return true;
}

type Purse = { coins: number; stars: Record<number, number>; loot?: Record<string, number>; bag?: Record<string, number>; inventory: string[]; classId: string };
export interface Cost { coins: number; mats: Record<string, number> }
export const canPay = (s: Purse, c: Cost): boolean => s.coins >= c.coins && Object.entries(c.mats).every(([id, n]) => (s.loot?.[id] || 0) >= n);
function pay(s: Purse, c: Cost): void {
  s.coins -= c.coins;
  for (const [id, n] of Object.entries(c.mats)) if (!(s.loot![id] -= n)) delete s.loot![id];
}
const pair = (zone: number, n: number): Record<string, number> => Object.fromEntries(lootForZone(zone).map(l => [l.id, n]));
export const zoneBeaten = (s: Pick<Purse, 'stars'>, zone: number): boolean =>
  (s.stars[STAGES.find(x => x.isBoss && x.zone === zone)?.id ?? -1] || 0) > 0;

export const mealCost = (m: MealDef): Cost => ({ coins: 0, mats: FEASTS.find(f => f.id === m.id)?.mats || pair(m.zone, MEAL_MATS) });
export const mealKnown = (s: Pick<Purse, 'stars'>, m: MealDef): boolean => m.zone < 2 || zoneBeaten(s, m.zone - 1);
export function cook(s: Purse, id: string): boolean {
  const m = mealOf(id);
  if (!m || !mealKnown(s, m) || (s.bag?.[id] || 0) >= BAG_STACK || !canPay(s, mealCost(m))) return false;
  pay(s, mealCost(m));
  (s.bag ||= {})[id] = (s.bag[id] || 0) + 1;
  return true;
}

const PRICE: Record<Rarity, { n: number; coins: number; extra: Record<string, number> }> = {
  common: { n: 6, coins: 100, extra: {} },
  rare: { n: 12, coins: 400, extra: {} },
  epic: { n: 16, coins: 900, extra: { bauble: 1 } },
  legendary: { n: 22, coins: 1800, extra: { bauble: 2, star_frag: 3 } }
};
/** The set pieces a class can make, set by set. */
export const setPieces = (classId: string): string[] =>
  Object.keys(GEAR_SETS).flatMap(s => [`set_${s}_head`, `set_${s}_outfit`, `set_${s}_wpn_${classId as SetClass}`]);
export function setPieceCost(id: string): Cost {
  const it = ITEMS[id], zone = it.dropZone!, p = PRICE[it.rarity || 'common'];
  return { coins: p.coins + Math.max(0, zone - 5) * 300, mats: { ...pair(zone, p.n), ...p.extra } };
}
export const setPieceKnown = (s: Pick<Purse, 'stars'>, id: string): boolean => !!ITEMS[id]?.set && zoneBeaten(s, ITEMS[id].dropZone!);
export function craftSetPiece(s: Purse, id: string): boolean {
  if (!setPieces(s.classId).includes(id) || !setPieceKnown(s, id) || s.inventory.includes(id) || !canPay(s, setPieceCost(id))) return false;
  pay(s, setPieceCost(id));
  s.inventory.push(id);
  return true;
}

export function craftFishGear(s: Purse, id: string): boolean {
  const c = FISH_GEAR[id];
  if (!c || s.inventory.includes(id) || !canPay(s, c)) return false;
  pay(s, c);
  s.inventory.push(id);
  return true;
}
/** One line for the shop and the bag: what a material is good for besides selling. '' = nothing. */
export function lootUse(id: string): string {
  if (catchOf(id)) return deepUse(id);
  const d = LOOT_BY_ID[id], out: string[] = [];
  if (d?.use) out.push(d.use);
  if (id === 'bauble' || id === 'star_frag') out.push(`Forge > CRAFT: ${id === 'bauble' ? 'Epic and ' : ''}Legendary set gear`);
  const dish = DISHES.filter(x => x.mats[id]).map(x => SHOP_CONSUMABLES.find(c => c.id === x.id)?.name).join(' and ');
  if (dish) out.push(`Tavern > COOK: ${dish}`);
  const m = MEALS.find(x => x.zone === d?.zone);
  if (m) out.push(`Tavern > COOK: ${m.name}`, `Forge > CRAFT: ${Object.values(GEAR_SETS).filter(s => s.zone === m.zone).map(s => s.name).join(', ')}`);
  return out.join('. ');
}

export type LootKind = 'monster' | 'farm' | 'forge';
export const lootKind = (id: string): LootKind =>
  id === 'enh_stone' || id === 'star_frag' || id === 'bauble' ? 'forge' : /^(crop_|seed_|compost|fish_|deep_|dream_egg)/.test(id) ? 'farm' : 'monster';
export type LootSort = 'value' | 'count' | 'zone';
export function sortLoot(list: [string, number][], by: LootSort): [string, number][] {
  const price = (id: string) => LOOT_BY_ID[id]?.price || 0, zone = (id: string) => LOOT_BY_ID[id]?.zone || 0;
  return [...list].sort((a, b) =>
    (by === 'count' ? b[1] - a[1] : by === 'zone' ? zone(b[0]) - zone(a[0]) : 0) || price(b[0]) * b[1] - price(a[0]) * a[1] || a[0].localeCompare(b[0]));
}
/** What a material would make right now, with the amount each needs (PATCH 337). Only things the hero can already do. */
export function lootNeeds(s: Purse, id: string): { name: string; need: number }[] {
  const out: { name: string; need: number }[] = [];
  for (const m of [...MEALS, ...FEAST_MEALS]) { const n = mealCost(m).mats[id]; if (n && mealKnown(s, m)) out.push({ name: m.name, need: n }); }
  for (const d of DISHES) if (d.mats[id]) out.push({ name: SHOP_CONSUMABLES.find(c => c.id === d.id)!.name, need: d.mats[id] });
  const gear = setPieces(s.classId).filter(p => setPieceKnown(s, p) && !s.inventory.includes(p) && setPieceCost(p).mats[id])
    .sort((a, b) => setPieceCost(a).mats[id] - setPieceCost(b).mats[id])[0];
  if (gear) out.push({ name: ITEMS[gear].name, need: setPieceCost(gear).mats[id] });
  for (const [g, c] of Object.entries(FISH_GEAR)) if (c.mats[id] && !s.inventory.includes(g) && ITEMS[g]) out.push({ name: ITEMS[g].name, need: c.mats[id] });
  return out;
}
