/**
 * CLASS ARTS (PATCH 293, user: "the class passives should cost points too, skill points are far too easy to get, give them a
 * ladder that shows in the effects, the numbers and the mechanics"). Pure data. Rank 1 is free and is the passive every hero
 * already had; ranks 2-5 cost 2, 3, 4 and 5 points and ask for a hero level. Ranks 3 and 5 add a mechanic and an effect.
 */
import type { ClassId } from './racesAndClasses';

export const ART_MAX = 5;
/** Points and hero level to reach rank 2, 3, 4, 5. */
export const ART_COST = [2, 3, 4, 5];
export const ART_LEVEL = [6, 12, 20, 28];
/** Points for skill level 1, 2, 3, 4, 5 of a tree skill: the last two cost double (7 in all). */
export const SKILL_COST = [1, 1, 1, 2, 2];
export const artId = (cls: ClassId): string => `art_${cls}`;
export const artRank = (skills: Record<string, number> | undefined, cls: ClassId): number => Math.min(ART_MAX, 1 + (skills?.[artId(cls)] || 0));

/** Points a set of learned skills and arts has taken. */
export function spentPoints(skills: Record<string, number> | undefined): number {
  return Object.entries(skills || {}).reduce((sum, [id, lv]) => sum + (id.startsWith('art_') ? ART_COST : SKILL_COST).slice(0, lv).reduce((a, n) => a + n, 0), 0);
}

export interface ArtDef { name: string; icon: string; ranks: [string, string, string, string, string] }
export const ARTS: Record<ClassId, ArtDef> = {
  striker: { name: 'Flowing Blade', icon: '⚔️', ranks: [
    'Each combo step adds +0.15 more.', 'Each combo step adds +0.17.', 'NEW: a x3 combo strike gives HASTE for 3s.',
    'Each combo step adds +0.20.', 'NEW: a x4 combo strike cuts a second time for 35%.'] },
  vanguard: { name: 'Iron Weight', icon: '🛡️', ranks: [
    'Strikes add DEF + half your shield (shield part up to 1.5x DEF).', 'Adds 60% of your shield, up to 1.75x DEF.', 'NEW: RECOIL, a fifth of that weight comes back as shield.',
    'Adds 75% of your shield, up to 2.25x DEF.', 'NEW: ANVIL, a weight of 2x DEF or more knocks back the enemy gauge.'] },
  frost: { name: 'Winter Pulse', icon: '❄️', ranks: [
    'ULT gauge charges 25% faster.', 'ULT gauge charges 30% faster.', 'NEW: striking with a full ULT gauge chills the enemy.',
    'ULT gauge charges 38% faster.', 'NEW: strikes on a chilled or frozen enemy hit 25% harder.'] },
  cleric: { name: 'Saved Light', icon: '✨', ranks: [
    'Heals are kept as light (up to 2.5x MAG) and burst with your strike.', 'Keeps 115% of each heal, up to 3x MAG.', 'NEW: AFTERGLOW, a fifth of the burst becomes shield.',
    'Keeps 130% of each heal, up to 3.5x MAG.', 'NEW: DAWN, a full lamp bursts 30% harder and clears 3 junk blocks.'] },
  archer: { name: 'Hawk Eye', icon: '🎯', ranks: [
    'Critical hits deal 1.85x.', 'Critical hits deal 1.95x.', 'NEW: a critical strike charges 2 blocks of your next one.',
    'Critical hits deal 2.1x.', 'NEW: a critical strike looses a second arrow for 40%.'] },
  scythe: { name: 'Cold Eye', icon: '💀', ranks: [
    '+15% CRIT against chilled or frozen enemies.', '+19% CRIT against them.', 'NEW: strikes on them heal 4% of the damage.',
    '+25% CRIT against them.', 'NEW: below 35% HP they take 30% more from your strikes.'] }
};

const at = (list: number[], rank: number): number => list[rank - 1];
export const comboStep = (rank: number): number => at([0.15, 0.17, 0.17, 0.2, 0.2], rank);
export const ironShare = (rank: number): number => at([0.5, 0.6, 0.6, 0.75, 0.75], rank);
export const ironShieldCap = (rank: number): number => at([1.5, 1.75, 1.75, 2.25, 2.25], rank);
export const pulseBonus = (rank: number): number => at([0, 0.04, 0.04, 0.1, 0.1], rank); // on top of the class's own 1.25
export const lightKeep = (rank: number): number => at([1, 1.15, 1.15, 1.3, 1.3], rank);
export const lightRoom = (rank: number): number => at([1, 1.2, 1.2, 1.4, 1.4], rank);
export const hawkCrit = (rank: number): number => at([0, 0.1, 0.1, 0.25, 0.25], rank); // added to the class's 1.85x
export const coldCrit = (rank: number): number => at([15, 19, 19, 25, 25], rank);
