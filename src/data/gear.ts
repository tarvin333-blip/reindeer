import type { Difficulty } from './difficulty';
// Gear enhancement (+0..+18) and gear drops from Wilds monsters.
import { SUMMIT } from './tower';
import { facilityLimit } from './campFacilities';
import { ITEMS, BASE_PLUS, MAX_PLUS, RARITY_ORDER, itemRarity, plusMult, type ItemDef, type Rarity } from './itemsAndStages';
import { save } from '../state/saveStore';

/** Rare Forge materials: never sold by SELL ALL. */
export const FORGE_MATS = ['enh_stone', 'star_frag', 'bauble'];
/** SELL ALL never takes these: forge materials and what the farm gave. */
export const keepLoot = (id: string): boolean => FORGE_MATS.includes(id) || /^(crop_|fish_|deep_|seed_|compost|dream_egg)/.test(id);

export const gearPlus = (id: string): number => save.gearPlus?.[id] || 0;

export const SUMMIT_FLOORS = [SUMMIT, SUMMIT + 4, SUMMIT + 8];
export function craftLevel(id: string): number {
  if (ITEMS[id]?.summit) return 10;
  return id === 'wpn_krampaxe' ? 3 : id === 'head_antler' || id === 'outfit_yukata' ? 2 : 1;
}

export function blueprintReady(id: string): boolean {
  return !!ITEMS[id]?.cost && Math.min(save.facilities.forge || 0, facilityLimit(save)) >= craftLevel(id)
    && (!ITEMS[id].summit || (save.towerBest || 0) >= SUMMIT);
}

/** Highest + the Forge can reach: Forge LV.1 = +4 … LV.7–8 = +10. Advanced tiers require both village progress and a Forge upgrade. */
export function maxPlusForForge(forgeLv: number): number {
  const level = Math.min(forgeLv, facilityLimit(save));
  if (level >= 10) return 15 + SUMMIT_FLOORS.filter(f => (save.towerBest || 0) >= f).length;
  if (level >= 9) return 12;
  return level > 0 ? Math.min(BASE_PLUS, level + 3) : 0;
}

/** Base success chance of going from +cur to +cur+1 (before pity). */
const BASE_RATE = [1, 1, 1, 1, 1, 0.8, 0.65, 0.5, 0.38, 0.25, 0.24, 0.22, 0.20, 0.18, 0.16];
/** Each failed try on an item adds this much until it succeeds. */
export const PITY_STEP = 0.08;

export function enhanceRate(id: string): number {
  const cur = gearPlus(id);
  if (cur >= MAX_PLUS) return 0;
  if (cur >= 15) return 1; // Tower milestones replace the success roll.
  return Math.min(1, BASE_RATE[cur] + (save.gearPity?.[id] || 0) * PITY_STEP);
}

const RARITY_COST: Record<Rarity, number> = { common: 1, rare: 1.5, epic: 2.2, legendary: 3.2 };

export interface EnhanceCost { coins: number; stones: number; stars: number }

export function enhanceCost(id: string): EnhanceCost {
  const cur = gearPlus(id);
  const k = RARITY_COST[itemRarity(id)];
  // One fixed payment per summit rank, no repeated losses.
  if (cur >= 15) {
    const step = cur - 15;
    return { coins: Math.round((4000 + step * 1000) * k), stones: Math.round((20 + step * 5) * k), stars: 10 + step * 2 };
  }
  return {
    coins: Math.round((40 + 30 * Math.pow(cur + 1, 1.7)) * k / 5) * 5,
    stones: Math.ceil((1 + cur) * k),
    stars: cur >= 6 ? cur - 5 : 0 // +7 and up also need Star Fragments
  };
}

export type EnhanceResult = 'ok' | 'fail' | 'max' | 'cap' | 'poor';

export function tryEnhance(id: string, forgeLv: number): EnhanceResult {
  if (!ITEMS[id] || !save.inventory.includes(id)) return 'poor';
  const cur = gearPlus(id);
  if (cur >= MAX_PLUS) return 'max';
  if (cur >= maxPlusForForge(Math.min(forgeLv, save.facilities.forge || 0))) return 'cap';
  const c = enhanceCost(id);
  const loot = save.loot || (save.loot = {});
  if (save.coins < c.coins || (loot.enh_stone || 0) < c.stones || (loot.star_frag || 0) < c.stars) return 'poor';
  save.coins -= c.coins;
  loot.enh_stone -= c.stones;
  if (c.stars) loot.star_frag -= c.stars;
  if (!loot.enh_stone) delete loot.enh_stone;
  if (!loot.star_frag) delete loot.star_frag;
  if (!save.gearPlus) save.gearPlus = {};
  if (!save.gearPity) save.gearPity = {};
  // Failing never breaks or downgrades the item: only the materials are lost.
  if (Math.random() < enhanceRate(id)) {
    save.gearPlus[id] = cur + 1;
    delete save.gearPity[id];
    return 'ok';
  }
  save.gearPity[id] = (save.gearPity[id] || 0) + 1;
  return 'fail';
}

/** Enhance Stones you get back for salvaging (or a duplicate drop of) an item. */
export function salvageValue(id: string): number {
  const base = [2, 5, 12, 30][RARITY_ORDER[itemRarity(id)]];
  return base + Math.floor(gearPlus(id) * 1.5);
}

export function salvageItem(id: string): number {
  if (!ITEMS[id] || !save.inventory.includes(id)) return 0;
  if (Object.values(save.equipped).includes(id)) return 0;
  if (save.inventory.length <= 3) return 0;
  const n = salvageValue(id);
  save.inventory = save.inventory.filter(x => x !== id);
  if (save.gearPlus) delete save.gearPlus[id];
  if (save.gearPity) delete save.gearPity[id];
  if (!save.loot) save.loot = {};
  save.loot.enh_stone = (save.loot.enh_stone || 0) + n;
  return n;
}

/** Pieces of gear without a weapon of the hero's own class before the next one must be it. */
export const WEAPON_WAIT = 5;

export interface GearDrop { id: string; dup: boolean; stones: number }

/**
 * Roll a gear drop after a Wilds win. Chance and rarity depend on the monster:
 * elites and bosses drop more often, deeper zones raise the odds of epic /
 * legendary. Legacy Legendary gear drops from elites/bosses in zone 3+; new Hell gear starts in zone 1.
 */
export function rollGearDrop(zone: number, elite: boolean, boss: boolean, monsterLv: number, mode: Difficulty = 'normal', sure: boolean | 'rare' = false): GearDrop | null {
  const normalChance = boss ? 0.35 : elite ? 0.15 : 0.04 + Math.min(0.03, monsterLv * 0.0015);
  const chance = mode === 'hell' ? (boss ? 0.52 : elite ? 0.25 : 0.12) : mode === 'hard' ? (boss ? 0.42 : elite ? 0.19 : 0.09) : normalChance;
  if (!sure && Math.random() >= chance) return null;
  const z = Math.min(5, Math.max(1, zone)), deep = Math.max(1, zone); // odds stop growing at Zone 5, the pool does not
  const w: Record<Rarity, number> = {
    common: Math.max(10, 60 - z * 8),
    rare: 28 + z * 2,
    epic: (boss || elite ? 12 : 6) * (1 + 0.35 * (z - 1)),
    legendary: (boss ? 4 : elite ? 1.5 : 0) * (z >= 3 ? 1 + 0.5 * (z - 3) : 0)
  };
  const pools: Record<Rarity, ItemDef[]> = { common: [], rare: [], epic: [], legendary: [] };
  for (const it of Object.values(ITEMS)) {
    if (it.summit) continue;
    if (it.hellOnly && (mode !== 'hell' || !(elite || boss))) continue;
    const r = it.rarity || 'common';
    if (r === 'common' ? !it.cost : (it.dropZone || 99) <= deep) pools[r].push(it);
  }
  if (mode === 'hard') {
    // Boost rare and epic, but retain Normal's absolute legendary odds per encounter.
    const total = (Object.keys(w) as Rarity[]).reduce((sum, r) => sum + (pools[r].length ? w[r] : 0), 0);
    const legendaryP = total > 0 && pools.legendary.length ? (normalChance / chance) * w.legendary / total : 0;
    w.common *= 0.8;
    w.rare *= 1.2;
    w.epic *= 1.35;
    const other = (['common', 'rare', 'epic'] as Rarity[]).reduce((sum, r) => sum + (pools[r].length ? w[r] : 0), 0);
    w.legendary = legendaryP > 0 ? other * legendaryP / (1 - legendaryP) : 0;
  }
  if (mode === 'hell') {
    w.common *= 0.6; w.rare *= 1.3; w.epic *= 1.6;
    w.legendary = (boss ? 8 : elite ? 3 : 0) * (1 + 0.25 * (z - 1));
  }
  if (sure === 'rare') w.common = 0;
  const tiers = (Object.keys(w) as Rarity[]).filter(r => pools[r].length && w[r] > 0);
  let roll = Math.random() * tiers.reduce((a, r) => a + w[r], 0);
  let tier = tiers[0];
  for (const r of tiers) { roll -= w[r]; if (roll <= 0) { tier = r; break; } }
  const mine = (x: ItemDef): boolean => !!x.classes?.includes(save.classId);
  let pool = pools[tier];
  // Class weapons (PATCH 262): the hero's own kind counts in full, the other classes' stay rare finds
  // for selling / the market. After five pieces without one, the next piece is a weapon for this hero.
  // Beyond the story every zone mostly drops its own set.
  const wOf = (x: ItemDef) => (!x.classes || mine(x) ? 1 : x.set ? 0.1 : 0.3) * (deep > 5 && x.dropZone === deep ? 5 : 1);
  // Heroes from before this rule who never found one get theirs first.
  const wait = save.wpnWait ?? (save.inventory.some(i => ITEMS[i]?.dropZone && mine(ITEMS[i])) ? 0 : WEAPON_WAIT);
  const owed = wait >= WEAPON_WAIT ? pool.filter(x => mine(x) && !save.inventory.includes(x.id)) : [];
  if (owed.length) pool = owed;
  let pr = Math.random() * pool.reduce((a, x) => a + wOf(x), 0);
  let it = pool[pool.length - 1];
  for (const x of pool) { pr -= wOf(x); if (pr <= 0) { it = x; break; } }
  save.wpnWait = mine(it) ? 0 : wait + 1;
  if (save.inventory.includes(it.id)) {
    // Already owned: it is broken down into Enhance Stones for that item instead.
    const stones = [2, 5, 12, 30][RARITY_ORDER[tier]];
    if (!save.loot) save.loot = {};
    save.loot.enh_stone = (save.loot.enh_stone || 0) + stones;
    return { id: it.id, dup: true, stones };
  }
  save.inventory.push(it.id);
  return { id: it.id, dup: false, stones: 0 };
}

/** Enhance Stones dropped by a normal win (on top of the zone loot). */
export function rollStoneDrop(elite: boolean, boss: boolean): number {
  if (boss) return 3 + Math.floor(Math.random() * 3);
  if (elite) return 1 + (Math.random() < 0.5 ? 1 : 0);
  return Math.random() < 0.3 ? 1 : 0;
}

export const plusStat = (id: string, v: number): number => Math.round(v * plusMult(gearPlus(id)));
