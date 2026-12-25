/**
 * Units grow up (PATCH 287, owner's idea: "like Digimon"). One evolved form per unit: a new look everywhere, a small bonus against
 * monsters (never in PvP), and its own burst when its blocks break (src/battle/evoBurst.ts). Pure rules, no DOM.
 */
import { getUnitById, getUnitColorGroup } from './units';
import { learned, WILD_CROPS, type FarmSave } from './farm';

/** How the emblems of a burst move. */
export type Boom = 'spin' | 'ring' | 'rise' | 'fall' | 'dash' | 'slam' | 'rain' | 'toss';
/** In the column order of units-32.png (row 1 = evolved) and emblems-32.png. */
export const EVOS: Record<string, { name: string; boom: Boom }> = {
  ginger_scout: { name: 'Gingerbread Knight', boom: 'spin' }, elf_barista: { name: 'Forest Ranger', boom: 'rise' },
  stag_knight: { name: 'Antler King', boom: 'dash' }, snow_princess: { name: 'Ice Queen', boom: 'fall' },
  polar_guardian: { name: 'Glacier Bulwark', boom: 'ring' }, cocoa_slime: { name: 'Cocoa King', boom: 'toss' },
  penguin_mage: { name: 'Arch Penguin', boom: 'rain' }, candy_rogue: { name: 'Crimson Phantom', boom: 'dash' },
  yeti_cub: { name: 'Horned Yeti', boom: 'slam' }, bell_fairy: { name: 'Bell Queen', boom: 'ring' },
  nutcracker: { name: 'Royal General', boom: 'dash' }, winter_owl: { name: 'Blizzard Owl', boom: 'fall' },
  pine_spirit: { name: 'Elder Treant', boom: 'rise' }, ice_fox: { name: 'Nine-Tailed Fox', boom: 'spin' },
  snowman_king: { name: 'Snow Emperor', boom: 'ring' }, krampus_imp: { name: 'Demon Lord', boom: 'rise' },
  mrs_claus: { name: 'Grand Chef', boom: 'toss' }, crystal_golem: { name: 'Crystal Titan', boom: 'slam' },
  star_angel: { name: 'Seraph', boom: 'rain' }, santa_brawler: { name: 'Golden Fist', boom: 'slam' }
};
export const EVO_PCT = 8, EVO_LESSONS = 8, EVO_CROPS = 2, EVO_BOND = 5, EGG_WAIT = 3;

export interface EvoStore { evolved?: string[]; eggWait?: number; loot?: Record<string, number>; farm?: FarmSave }
export const isEvolved = (s: EvoStore, unit: string): boolean => !!s.evolved?.includes(unit);
export const fixEvolved = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v)].filter((x): x is string => typeof x === 'string' && Object.prototype.hasOwnProperty.call(EVOS, x)) : []);
export const unitName = (s: EvoStore, unit: string): string => isEvolved(s, unit) ? EVOS[unit].name : getUnitById(unit).name;
/** Block damage and own effect of an evolved unit, against monsters only. */
export const evoMult = (s: EvoStore, unit: string): number => isEvolved(s, unit) ? 1 + EVO_PCT / 100 : 1;
/** Strange crops of the unit's own colour. */
export const evoCrops = (unit: string): string[] => WILD_CROPS.filter(c => c.color === getUnitColorGroup(getUnitById(unit))).map(c => c.id);
export interface EvoNeed { egg: number; crops: number; lessons: number; bond: number; ready: boolean }
export function evoNeed(s: EvoStore, unit: string, bondLv: number): EvoNeed {
  const egg = s.loot?.dream_egg || 0, crops = evoCrops(unit).reduce((n, id) => n + (s.loot?.[id] || 0), 0), lessons = learned(s.farm, unit);
  return { egg, crops, lessons, bond: bondLv, ready: !isEvolved(s, unit) && !!EVOS[unit] && egg > 0 && crops >= EVO_CROPS && lessons >= EVO_LESSONS && bondLv >= EVO_BOND };
}
export function evolve(s: EvoStore, unit: string, bondLv: number): boolean {
  if (!evoNeed(s, unit, bondLv).ready) return false;
  const loot = s.loot!, take = (id: string): void => { if (!(loot[id] -= 1)) delete loot[id]; };
  take('dream_egg');
  for (let i = 0; i < EVO_CROPS; i++) take(evoCrops(unit).sort((a, b) => (loot[b] || 0) - (loot[a] || 0))[0]);
  s.evolved = [...(s.evolved || []), unit];
  return true;
}
/** Dream Eggs lie with the guardians: about every third one, at the latest every fourth. Elites have one now and then. */
export function rollEgg(s: EvoStore, elite: boolean, boss: boolean, rnd: () => number = Math.random): boolean {
  if (!s.farm || !(elite || boss)) return false;
  if (!boss) return rnd() < 0.04;
  if (rnd() >= 0.35 && (s.eggWait || 0) < EGG_WAIT) { s.eggWait = (s.eggWait || 0) + 1; return false; }
  s.eggWait = 0;
  return true;
}
