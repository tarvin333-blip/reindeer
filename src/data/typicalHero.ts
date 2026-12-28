/**
 * TYPICAL HERO (PATCH 253): what a hero who has just reached a zone usually looks like: level, village, gear of the
 * zone before, skills. DEV MODE > ZONE TEST plays any zone with it, and the balance check in tests/zoneHero.test.ts
 * reads the same numbers.
 */
import { ART_COST, ART_LEVEL, artId, SKILL_COST } from './classArts';
import type { SaveState } from '../state/saveStore';
import { GEAR_SETS } from './gearSets';
import { ITEMS, STAGES } from './itemsAndStages';
import type { ClassId } from './racesAndClasses';
import { mainBranch, MAX_SKILL_LV, SKILLS } from './skills';
import { UNITS } from './units';

/** the set a hero usually wears when a zone opens (index = zone; the cursed one is nobody's everyday gear) */
const WORN = ['', '', 'ginger', 'snowking', 'nutcracker', 'star', 'queen', 'caldera', 'sugar', 'astral', 'clockwork'];

/** Skill points spent from the top of each branch down, always legally. */
export function spendPoints(cls: ClassId, points: number): Record<string, number> {
  const out: Record<string, number> = {}, list = SKILLS[cls] || [];
  // the class art first, as far as the level allows
  for (let i = 0; i < ART_COST.length && points >= ART_LEVEL[i] && points > ART_COST[i] * 3; i++) { out[artId(cls)] = i + 1; points -= ART_COST[i]; }
  while (points > 0) {
    const main=mainBranch(list,out);
    const open = list.filter(k => (main===undefined || k.branch===main || (out[k.id]||0)<2) && (out[k.id] || 0) < MAX_SKILL_LV && SKILL_COST[out[k.id] || 0] <= points && (!k.req || (out[k.req] || 0) >= (k.reqLv || 1)));
    if (!open.length) break;
    // new skills first (2 points each), then the strongest get finished
    const next = open.find(k => (out[k.id] || 0) < 2) || open[0];
    points -= SKILL_COST[out[next.id] || 0];
    out[next.id] = (out[next.id] || 0) + 1;
  }
  return out;
}

export function typicalHero(zone: number, cls: ClassId): Partial<SaveState> {
  const level = 2 + (zone - 1) * 4, fac = Math.min(8, 1 + Math.round((zone - 1) * 1.6)), set = GEAR_SETS[WORN[zone]];
  const equipped = set ? { head: `set_${set.id}_head`, outfit: `set_${set.id}_outfit`, weapon: `set_${set.id}_wpn_${cls}` } : { head: 'head_beanie', outfit: cls === 'scythe' ? 'outfit_reaper' : `outfit_${cls}`, weapon: { striker: 'wpn_sword', vanguard: 'wpn_shield', frost: 'wpn_icestaff', cleric: 'wpn_bellwand', archer: 'wpn_bow', scythe: 'wpn_scythe' }[cls] };
  const worn = Object.values(equipped).filter(id => ITEMS[id]);
  const plus = zone < 2 ? 0 : Math.min(7, zone);
  return {
    level, xp: 0, coins: 400 * zone, equipped, inventory: worn, gearPlus: Object.fromEntries(worn.map(id => [id, plus])), gearPity: {},
    facilities: { cabin: fac, forge: fac, tavern: fac, shop: fac, gate: fac },
    unlockedUnits: UNITS.map(u => u.id), unitLevels: Object.fromEntries(UNITS.map(u => [u.id, Math.min(8, fac)])),
    skills: spendPoints(cls, level), questSp: 0, ultLv: { [cls]: Math.min(5, 1 + Math.floor((zone - 1) / 2)) }, bossCores: 0,
    stars: Object.fromEntries(STAGES.filter(s => s.zone < zone).map(s => [s.id, 3])),
    clearedCampaign: zone > 5, endingSeen: zone > 5, hardUnlocked: zone > 5, hardCleared: {}, hellCleared: {}, towerBest: 0, runes: [],
    bag: { heal_soup: 3 }, activeBuffs: [], expedition: null, currentHp: undefined,
    campQuestStep: 9, seenTutorial: true, seenCampTut: true, seenClassTut: true
  };
}
