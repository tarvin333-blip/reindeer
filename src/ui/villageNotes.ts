/**
 * Small "something is ready here" marks on the village bar (PATCH 274). A mark needs a real, affordable thing to do,
 * and goes away once the player has opened that building: it comes back only for something new.
 */
import { canPay, MEALS, mealCost, mealKnown } from '../data/craft';
import type { FacilityId } from '../data/campFacilities';
import { enhanceCost, enhanceRate, gearPlus, maxPlusForForge } from '../data/gear';
import { artReady, availableSkillPoints, MAX_SKILL_LV, skillCost, skillLevel, skillReqMet, SKILLS } from '../data/skills';
import { save } from '../state/saveStore';

const looked = new Map<FacilityId, string>();

/** What is ready ('' = nothing); the text also names the state, so a new one shows again. */
export function readyIn(id: FacilityId): string {
  if (!save.facilities[id]) return '';
  if (id === 'cabin') {
    const sp = availableSkillPoints();
    return artReady() || SKILLS[save.classId].some(d => skillLevel(d.id) < MAX_SKILL_LV && sp >= skillCost(skillLevel(d.id)) && skillReqMet(d)) ? `sp${sp}` : '';
  }
  if (id === 'forge') {
    const cap = maxPlusForForge(save.facilities.forge || 0);
    const sure = Object.values(save.equipped).filter((g): g is string => {
      if (!g || gearPlus(g) >= cap || enhanceRate(g) < 1) return false;
      const c = enhanceCost(g);
      return save.coins >= c.coins && (save.loot?.enh_stone || 0) >= c.stones && (save.loot?.star_frag || 0) >= c.stars;
    });
    return sure.map(g => `${g}+${gearPlus(g)}`).join();
  }
  if (id === 'tavern') return !(save.meal?.left) && MEALS.some(m => mealKnown(save, m) && canPay(save, mealCost(m))) ? 'cook' : '';
  return '';
}
export const lookedIn = (id: FacilityId): void => { looked.set(id, readyIn(id)); };
export function hasNote(id: FacilityId): boolean {
  const r = readyIn(id);
  if (!r) looked.delete(id);
  return !!r && looked.get(id) !== r;
}
