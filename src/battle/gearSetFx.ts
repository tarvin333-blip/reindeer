/** Gear sets + colour bonuses: equipped-gear queries used by combat / physics (PATCH 109). */
import { ITEMS, type ItemDef } from '../data/itemsAndStages';
import { countGearSets, GEAR_SETS, colorBonusValue, colorOfItem, RARITY_FACTOR, type GearColor, type GearSetDef, type SetP2 } from '../data/gearSets';
import { save } from '../state/saveStore';

function equippedItems(): ItemDef[] {
  const eq = save.equipped || ({} as typeof save.equipped);
  return [eq.head, eq.outfit, eq.weapon].map(id => ITEMS[id]).filter((x): x is ItemDef => !!x);
}

/** How many pieces of each set are worn. */
export function setCounts(items: ItemDef[] = equippedItems()): Record<string, number> {
  return countGearSets(items);
}

/** A set passive is on: from two worn pieces, or lent by the meal of this fight. */
export function hasSetP2(kind: SetP2): boolean {
  if (setState.meal === kind) return true;
  const c = setCounts();
  return Object.values(GEAR_SETS).some(s => s.p2.kind === kind && (c[s.id] || 0) >= 2);
}

/** Sets worn as a full 3 pieces (their skill is armed). */
export function fullSets(): GearSetDef[] {
  const c = setCounts();
  return Object.values(GEAR_SETS).filter(s => (c[s.id] || 0) >= 3);
}

/** Summed colour bonus of every rare+ worn piece of this colour. */
export function gearColorBonus(color: GearColor): number {
  let v = 0;
  for (const it of equippedItems()) {
    const r = it.rarity || 'common';
    if (RARITY_FACTOR[r] > 0 && colorOfItem(it) === color) v += colorBonusValue(color, r);
  }
  return v;
}

/** Can the current class equip this item? (weapons of a class's own kind are locked to it) */
export function canEquipItem(it: ItemDef | undefined, classId: string = save.classId): boolean {
  return !!it && (!it.classes || it.classes.includes(classId));
}

// ── per-battle state ──
export const setState = { cd: {} as Record<string, number>, sureCrit: false, regenT: 0, lastChill: 0,
  /** seconds the enemy still burns, time to the next tick, seconds until the veil is back */
  burn: 0, burnT: 0, veil: 0,
  /** passive lent by a cooked meal (PATCH 268) */
  meal: '' as SetP2 | '' };
export function resetSetState(): void {
  setState.cd = {};
  setState.meal = '';
  setState.sureCrit = false;
  setState.regenT = 0;
  setState.lastChill = 0;
  setState.burn = setState.burnT = setState.veil = 0;
}
