import { passiveRanks, tier } from './skillTiers';
import type { ClassId, } from './racesAndClasses';
import { ART_COST, ART_LEVEL, ART_MAX, artId, artRank, SKILL_COST, spentPoints } from './classArts';
import { save } from '../state/saveStore';

export type SkillColor = 'crimson' | 'frost' | 'emerald' | 'gold';
export type ActiveEffect = 'dmg' | 'heavy' | 'heal' | 'shield' | 'haste' | 'freeze' | 'chill' | 'blizzard' | 'cuts' | 'quake' | 'judgement' | 'barrage' | 'execute';
export type PassiveKind = 'drop' | 'bomb' | 'orb' | 'reflect' | 'momentum' | 'coldsnap' | 'longfreeze' | 'healamp' | 'sanctuary' | 'volley' | 'shatter' | 'siphon' | 'glacierarmor' | 'tailwind' | 'counter' | 'zeal' | 'miracle' | 'snare' | 'frostbite';

export interface SkillDef {
  id: string;
  kind: 'active' | 'passive';
  name: string;
  icon: string; // emoji (auto converted to pixel icon where available)
  desc: string; // short description with {v} placeholder for the current-level value
  // active
  color?: SkillColor;
  need?: number; // blocks of `color` that trigger it automatically
  effect?: ActiveEffect;
  base?: number;
  perLv?: number;
  vfx?: 'skill_smite' | 'skill_judgement' | 'skill_holylight' | 'skill_battlerest' | 'skill_blizzard' | 'skill_shieldslam' | 'skill_bulwark' | 'skill_earthsplit' | 'skill_slash' | 'skill_flurry' | 'skill_wind' | 'skill_adrenaline' | 'skill_ice' | 'skill_icelance' | 'skill_holy' | 'skill_quake' | 'skill_haste' | 'skill_ward' | 'skill_freeze' | 'skill_arrow' | 'skill_scythe' | 'skill_icelance' | 'skill_reap' | 'skill_execute' | 'skill_chain' | 'skill_pierce' | 'skill_barrage' | 'skill_snare' | 'skill_volley';
  // passive
  pkind?: PassiveKind;
  pcolor?: SkillColor; // for 'drop'
  perLvStat?: number; // value gained per level
  // skill tree (classes with a tree): branch column, prerequisite skill + its level, capstone star
  branch?: 0 | 1;
  req?: string;
  reqLv?: number;
  capstone?: boolean;
}

export const MAX_SKILL_LV = 5;

export const SKILLS: Record<ClassId, SkillDef[]> = {
  striker: [
    // Branch A — BLADE (offense)
    { id: 'st_flurry', kind: 'active', name: 'Flurry Slash', icon: '⚔️', color: 'gold', need: 6, effect: 'dmg', base: 1.4, perLv: 0.5, vfx: 'skill_flurry', branch: 0, desc: 'Every 6 GOLD blocks: a flurry of slashes for {v}% ATK damage.' },
    { id: 'st_edge', kind: 'passive', name: 'Gold Rush', icon: '🪙', pkind: 'drop', pcolor: 'gold', perLvStat: 10, branch: 0, req: 'st_flurry', reqLv: 2, desc: 'GOLD blocks drop {v}% more often.' },
    { id: 'st_lucky', kind: 'passive', name: 'Bomb Maker', icon: '💥', pkind: 'bomb', perLvStat: 8, branch: 0, req: 'st_edge', reqLv: 2, desc: '{v}% chance that any 3+ block break leaves a Star Bomb.' },
    { id: 'st_cuts', kind: 'active', name: 'Thousand Cuts', icon: '⚔️', color: 'emerald', need: 8, effect: 'cuts', base: 0.5, perLv: 0.15, vfx: 'skill_flurry', branch: 0, req: 'st_lucky', reqLv: 3, capstone: true, desc: 'Every 8 GREEN blocks: 5 lightning cuts for {v}% ATK each; the last cut hits double.' },
    // Branch B — TAILWIND (speed / defense)
    { id: 'st_adrenaline', kind: 'active', name: 'Adrenaline Rush', icon: '⚡', color: 'crimson', need: 7, effect: 'haste', base: 4, perLv: 1, vfx: 'skill_adrenaline', branch: 1, desc: 'Every 7 RED blocks: HASTE for {v}s (strike charge +35%).' },
    { id: 'st_veil', kind: 'active', name: 'Wind Veil', icon: '🛡️', color: 'frost', need: 8, effect: 'shield', base: 30, perLv: 15, vfx: 'skill_wind', branch: 1, req: 'st_adrenaline', reqLv: 2, desc: 'Every 8 BLUE blocks: gain a {v} point shield.' },
    { id: 'st_hands', kind: 'passive', name: 'Momentum', icon: '⚡', pkind: 'momentum', perLvStat: 0.5, branch: 1, req: 'st_veil', reqLv: 2, desc: 'Each auto skill that fires also adds {v} strike block(s) of charge.' },
    { id: 'st_gale', kind: 'passive', name: 'Tailwind', icon: '🌪️', pkind: 'tailwind', perLvStat: 15, branch: 1, req: 'st_hands', reqLv: 3, capstone: true, desc: 'While HASTE is up, every strike is followed by a wind slash for {v}% of its damage.' }
  ],
  vanguard: [
    // Branch A — HAMMER (break the board, break the enemy's rhythm)
    { id: 'va_slam', kind: 'active', name: 'Shield Slam', icon: '🛡️', color: 'crimson', need: 7, effect: 'heavy', base: 2.0, perLv: 0.6, vfx: 'skill_shieldslam', branch: 0, desc: 'Every 7 RED blocks: ram the enemy behind a shield of ore for {v}% ATK damage.' },
    { id: 'va_heavy', kind: 'passive', name: 'Red Fury', icon: '🔥', pkind: 'drop', pcolor: 'crimson', perLvStat: 10, branch: 0, req: 'va_slam', reqLv: 2, desc: 'RED blocks drop {v}% more often.' },
    { id: 'va_vital', kind: 'passive', name: 'Orb Smith', icon: '💥', pkind: 'orb', perLvStat: 4, branch: 0, req: 'va_heavy', reqLv: 2, desc: 'Crash Orbs arrive {v}% more often.' },
    { id: 'va_quake', kind: 'active', name: 'Earthsplitter', icon: '💢', color: 'gold', need: 9, effect: 'quake', base: 1.6, perLv: 0.45, vfx: 'skill_earthsplit', branch: 0, req: 'va_vital', reqLv: 3, capstone: true, desc: 'Every 9 GOLD blocks: split the ground for {v}% ATK damage and STAGGER the enemy (its attack gauge drops by half).' },
    // Branch B — FORTRESS (shield, hit back, outlast)
    { id: 'va_bulwark', kind: 'active', name: 'Bulwark', icon: '🛡️', color: 'frost', need: 6, effect: 'shield', base: 45, perLv: 22, vfx: 'skill_bulwark', branch: 1, desc: 'Every 6 BLUE blocks: gain a {v} point shield.' },
    { id: 'va_hide', kind: 'passive', name: 'Thorns', icon: '🛡️', pkind: 'reflect', perLvStat: 8, branch: 1, req: 'va_bulwark', reqLv: 2, desc: 'Reflect {v}% of (incoming damage + DEF), even when shielded.' },
    { id: 'va_rest', kind: 'active', name: 'Battle Rest', icon: '❤️', color: 'emerald', need: 8, effect: 'heal', base: 5, perLv: 2, vfx: 'skill_battlerest', branch: 1, req: 'va_hide', reqLv: 2, desc: 'Every 8 GREEN blocks: restore {v}% max HP.' },
    { id: 'va_counter', kind: 'passive', name: 'Iron Counter', icon: '⚔️', pkind: 'counter', perLvStat: 40, branch: 1, req: 'va_rest', reqLv: 3, capstone: true, desc: 'Every enemy hit your shield absorbs is answered with a counter for {v}% of (ATK + 60% DEF + half the blocked hit, capped at DEF for the hit).' }
  ],
  frost: [
    // Branch A — GLACIER (offense / control)
    { id: 'fr_lance', kind: 'active', name: 'Ice Lance', icon: '❄️', color: 'frost', need: 6, effect: 'chill', base: 1.5, perLv: 0.5, vfx: 'skill_icelance', branch: 0, desc: 'Every 6 BLUE blocks: hurl an ice lance through the enemy for {v}% ATK damage that chills the enemy.' },
    { id: 'fr_flow', kind: 'passive', name: 'Cold Snap', icon: '❄️', pkind: 'coldsnap', perLvStat: 12, branch: 0, req: 'fr_lance', reqLv: 2, desc: 'Your strike has a {v}% chance to chill the enemy.' },
    { id: 'fr_freeze', kind: 'active', name: 'Deep Freeze', icon: '❄️', color: 'gold', need: 9, effect: 'freeze', base: 2, perLv: 0.5, vfx: 'skill_freeze', branch: 0, req: 'fr_flow', reqLv: 2, desc: 'Every 9 GOLD blocks: freeze the enemy for {v}s.' },
    { id: 'fr_blizzard', kind: 'active', name: 'Blizzard', icon: '🌨️', color: 'crimson', need: 8, effect: 'blizzard', base: 0.6, perLv: 0.2, vfx: 'skill_blizzard', branch: 0, req: 'fr_freeze', reqLv: 3, capstone: true, desc: 'Every 8 RED blocks: a blizzard strikes 4 times for {v}% ATK each and chills the enemy.' },
    // Branch B — WINTER GUARD (defense)
    { id: 'fr_bite', kind: 'passive', name: 'Frost Bloom', icon: '❄️', pkind: 'drop', pcolor: 'frost', perLvStat: 10, branch: 1, desc: 'BLUE blocks drop {v}% more often.' },
    { id: 'fr_aurora', kind: 'active', name: 'Aurora Ward', icon: '🛡️', color: 'emerald', need: 8, effect: 'shield', base: 35, perLv: 18, vfx: 'skill_ward', branch: 1, req: 'fr_bite', reqLv: 2, desc: 'Every 8 GREEN blocks: gain a {v} point shield.' },
    { id: 'fr_focus', kind: 'passive', name: 'Permafrost', icon: '❄️', pkind: 'longfreeze', perLvStat: 15, branch: 1, req: 'fr_aurora', reqLv: 2, desc: 'Freeze and chill last {v}% longer.' },
    { id: 'fr_armor', kind: 'passive', name: 'Glacier Armor', icon: '🧊', pkind: 'glacierarmor', perLvStat: 6, branch: 1, req: 'fr_focus', reqLv: 3, capstone: true, desc: 'While a shield is up you take {v}% less damage and every attacker gets chilled.' }
  ],
  scythe: [
    // Branch A — REAPER (cold, then the killing blow)
    { id: 'sc_reap', kind: 'active', name: 'Reaping Arc', icon: '❄️', color: 'frost', need: 5, effect: 'heavy', base: 1.7, perLv: 0.55, vfx: 'skill_reap', branch: 0, desc: 'Every 5 BLUE blocks: a crescent of ice for {v}% ATK damage.' },
    { id: 'sc_shatter', kind: 'passive', name: 'Shatter', icon: '💥', pkind: 'shatter', perLvStat: 8, branch: 0, req: 'sc_reap', reqLv: 2, desc: 'Your strikes deal {v}% more damage to chilled or frozen enemies.' },
    { id: 'sc_grave', kind: 'active', name: 'Grave Chill', icon: '❄️', color: 'gold', need: 9, effect: 'freeze', base: 2, perLv: 0.5, vfx: 'skill_freeze', branch: 0, req: 'sc_shatter', reqLv: 2, desc: 'Every 9 GOLD blocks: freeze the enemy for {v}s.' },
    { id: 'sc_execute', kind: 'active', name: 'Execute', icon: '💀', color: 'emerald', need: 8, effect: 'execute', base: 1.8, perLv: 0.5, vfx: 'skill_execute', branch: 0, req: 'sc_grave', reqLv: 3, capstone: true, desc: 'Every 8 GREEN blocks: a death sentence for {v}% ATK damage, DOUBLE when the enemy is below half HP.' },
    // Branch B — WINTER SOUL (drain and frostbite)
    { id: 'sc_rime', kind: 'active', name: 'Rime Chain', icon: '❄️', color: 'crimson', need: 7, effect: 'chill', base: 1.0, perLv: 0.3, vfx: 'skill_chain', branch: 1, desc: 'Every 7 RED blocks: chains of rime for {v}% ATK damage that chill the enemy.' },
    { id: 'sc_garden', kind: 'passive', name: 'Rime Garden', icon: '❄️', pkind: 'drop', pcolor: 'frost', perLvStat: 10, branch: 1, req: 'sc_rime', reqLv: 2, desc: 'BLUE blocks drop {v}% more often.' },
    { id: 'sc_soul', kind: 'passive', name: 'Soul Harvest', icon: '✨', pkind: 'siphon', perLvStat: 2, branch: 1, req: 'sc_garden', reqLv: 2, desc: 'Each strike heals you for {v}% of the damage it deals.' },
    { id: 'sc_bite', kind: 'passive', name: 'Frostbite', icon: '🥶', pkind: 'frostbite', perLvStat: 6, branch: 1, req: 'sc_soul', reqLv: 3, capstone: true, desc: 'While the enemy is chilled or frozen, it takes {v}% of your ATK as frost damage every second.' }
  ],
  archer: [
    // Branch A — MARKSMAN (more arrows, harder)
    { id: 'ar_pierce', kind: 'active', name: 'Piercing Shot', icon: '🏹', color: 'emerald', need: 5, effect: 'heavy', base: 1.6, perLv: 0.55, vfx: 'skill_pierce', branch: 0, desc: 'Every 5 GREEN blocks: an armor-piercing arrow for {v}% ATK damage.' },
    { id: 'ar_forest', kind: 'passive', name: 'Forest Hunter', icon: '🌿', pkind: 'drop', pcolor: 'emerald', perLvStat: 10, branch: 0, req: 'ar_pierce', reqLv: 2, desc: 'GREEN blocks drop {v}% more often.' },
    { id: 'ar_quiver', kind: 'passive', name: 'Quiver Master', icon: '🏹', pkind: 'volley', perLvStat: 10, branch: 0, req: 'ar_forest', reqLv: 2, desc: 'Your strike has a {v}% chance to loose a free second arrow (50% damage).' },
    { id: 'ar_barrage', kind: 'active', name: 'Barrage', icon: '🎯', color: 'crimson', need: 8, effect: 'barrage', base: 0.45, perLv: 0.12, vfx: 'skill_barrage', branch: 0, req: 'ar_quiver', reqLv: 3, capstone: true, desc: 'Every 8 RED blocks: 6 arrows for {v}% ATK each; arrows that hit a chilled or frozen enemy deal double.' },
    // Branch B — TRAPPER (slow it down, make it weak)
    { id: 'ar_snare', kind: 'active', name: 'Snare Trap', icon: '❄️', color: 'frost', need: 8, effect: 'chill', base: 0.9, perLv: 0.3, vfx: 'skill_snare', branch: 1, desc: 'Every 8 BLUE blocks: a snare for {v}% ATK damage that chills the enemy.' },
    { id: 'ar_trapper', kind: 'passive', name: 'Trap Orbs', icon: '💥', pkind: 'orb', perLvStat: 5, branch: 1, req: 'ar_snare', reqLv: 2, desc: 'Crash Orbs arrive {v}% more often.' },
    { id: 'ar_volley', kind: 'active', name: 'Volley', icon: '🏹', color: 'gold', need: 7, effect: 'dmg', base: 1.3, perLv: 0.45, vfx: 'skill_volley', branch: 1, req: 'ar_trapper', reqLv: 2, desc: 'Every 7 GOLD blocks: a volley of arrows for {v}% ATK damage.' },
    { id: 'ar_cripple', kind: 'passive', name: 'Crippling Snare', icon: '🪤', pkind: 'snare', perLvStat: 8, branch: 1, req: 'ar_volley', reqLv: 3, capstone: true, desc: 'While the enemy is chilled or frozen, its attacks deal {v}% less damage.' }
  ],
  cleric: [
    // Branch A — JUDGEMENT (light that hurts)
    { id: 'cl_smite', kind: 'active', name: 'Smite', icon: '⚡', color: 'gold', need: 7, effect: 'dmg', base: 1.4, perLv: 0.5, vfx: 'skill_smite', branch: 0, desc: 'Every 7 GOLD blocks: a pillar of light for {v}% ATK damage.' },
    { id: 'cl_devotion', kind: 'passive', name: 'Verdant Grove', icon: '🌿', pkind: 'drop', pcolor: 'emerald', perLvStat: 10, branch: 0, req: 'cl_smite', reqLv: 2, desc: 'GREEN blocks drop {v}% more often.' },
    { id: 'cl_zeal', kind: 'passive', name: 'Zeal', icon: '🔥', pkind: 'zeal', perLvStat: 20, branch: 0, req: 'cl_devotion', reqLv: 2, desc: 'Every heal also smites the enemy for {v}% of the HP healed.' },
    { id: 'cl_judge', kind: 'active', name: 'Judgement', icon: '⚖️', color: 'crimson', need: 8, effect: 'judgement', base: 0.6, perLv: 0.18, vfx: 'skill_judgement', branch: 0, req: 'cl_zeal', reqLv: 3, capstone: true, desc: 'Every 8 RED blocks: 3 pillars of judgement, {v}% ATK each; every pillar also restores 3% max HP.' },
    // Branch B — SANCTUARY (heal, protect, refuse to fall)
    { id: 'cl_light', kind: 'active', name: 'Holy Light', icon: '✨', color: 'emerald', need: 6, effect: 'heal', base: 6, perLv: 2.5, vfx: 'skill_holylight', branch: 1, desc: 'Every 6 GREEN blocks: restore {v}% max HP.' },
    { id: 'cl_grace', kind: 'passive', name: 'Blessing', icon: '✨', pkind: 'healamp', perLvStat: 8, branch: 1, req: 'cl_light', reqLv: 2, desc: 'All healing is {v}% stronger.' },
    { id: 'cl_radiance', kind: 'passive', name: 'Sanctuary', icon: '🛡️', pkind: 'sanctuary', perLvStat: 10, branch: 1, req: 'cl_grace', reqLv: 2, desc: 'Healing also grants a shield worth {v}% of the heal.' },
    { id: 'cl_miracle', kind: 'passive', name: 'Miracle', icon: '👼', pkind: 'miracle', perLvStat: 10, branch: 1, req: 'cl_radiance', reqLv: 3, capstone: true, desc: 'Once per battle, a hit that would knock you out leaves you at 1 HP and heals {v}% max HP.' }
  ]
};

export function skillLevel(id: string): number {
  return save.skills?.[id] || 0;
}

export function activeValue(def: SkillDef, lv: number): number {
  const v = ((def.base || 0) + (def.perLv || 0) * (lv - 1)) * [1,1.12,1.30][tier(lv)];
  return def.effect === 'dmg' || def.effect === 'heavy' || def.effect === 'chill' || def.effect === 'blizzard' || def.effect === 'cuts' || def.effect === 'quake' || def.effect === 'judgement' || def.effect === 'barrage' || def.effect === 'execute' ? Math.round(v * 100) : Math.round(v * 10) / 10;
}

function passiveStat(d:SkillDef,lv:number){
  return Math.round((d.perLvStat || 0)*passiveRanks(lv)*100)/100;
}

export function mainBranch(defs:SkillDef[]=SKILLS[save.classId], levels=save.skills){
  return defs.find(d=>(levels?.[d.id]||0)>=3)?.branch;
}
export function skillLimit(d:SkillDef){
  const main=mainBranch();
  return main===undefined || d.branch===main ? MAX_SKILL_LV : 2;
}

export function skillValueText(def: SkillDef, lv: number): string {
  const l = Math.max(1, lv);
  const v = def.kind === 'active' ? activeValue(def, l) : passiveStat(def,l);
  return def.desc.replace('{v}', String(v));
}

/** Sum of a behavioural passive's value (all levels) for the current class. */
export function passiveValue(kind: PassiveKind, color?: SkillColor): number {
  let total = 0;
  for (const d of SKILLS[save.classId]) {
    if (d.kind === 'passive' && d.pkind === kind && (!color || d.pcolor === color)) total += passiveStat(d,skillLevel(d.id));
  }
  return total;
}

export function spentSkillPoints(): number {
  return spentPoints(save.skills);
}

/** Points the next level of a skill takes. */
export const skillCost = (lv: number): number => SKILL_COST[lv] ?? 0;

/** CLASS ART (data/classArts.ts): what the next rank asks, or null at the top. */
export function artNext(): { rank: number; cost: number; level: number } | null {
  const rank = artRank(save.skills, save.classId) + 1;
  return rank > ART_MAX ? null : { rank, cost: ART_COST[rank - 2], level: ART_LEVEL[rank - 2] };
}
export const artReady = (): boolean => { const n = artNext(); return !!n && save.level >= n.level && availableSkillPoints() >= n.cost; };
export function upgradeArt(): boolean {
  if (!artReady()) return false;
  if (!save.skills) save.skills = {};
  save.skills[artId(save.classId)] = artRank(save.skills, save.classId);
  return true;
}

/** Skill points available: 1 per hero level (level 1 starts with 1) minus points spent. */
export function availableSkillPoints(): number {
  return Math.max(0, save.level + (save.questSp || 0) - spentSkillPoints());
}

export function upgradeSkill(id: string): boolean {
  const def = SKILLS[save.classId].find(d => d.id === id);
  if (!def) return false;
  const lv = skillLevel(id);
  if (lv >= skillLimit(def) || availableSkillPoints() < skillCost(lv)) return false;
  if (lv === 0 && !skillReqMet(def)) return false;
  if (!save.skills) save.skills = {};
  save.skills[id] = lv + 1;
  return true;
}

export function respecSkills(): void {
  save.skills = {};
}

// ---------------- Skill tree ----------------
export function hasSkillTree(classId: string = save.classId): boolean {
  return (SKILLS as Record<string, SkillDef[]>)[classId]?.some(d => d.branch !== undefined) || false;
}

export function skillReqMet(def: SkillDef): boolean {
  return !def.req || skillLevel(def.req) >= (def.reqLv || 1);
}

/** After the tree was introduced, old saves may hold skills whose prerequisites are missing: refund them all. */
export function fixSkillTreeSave(): boolean {
  const defs = SKILLS[save.classId];
  // Old dual masters keep the more invested path. Ties follow first purchase.
  const totals=[0,1].map(b=>defs.reduce((sum,d)=>sum+(d.branch===b?spentPoints({[d.id]:skillLevel(d.id)}):0),0));
  const first=Object.keys(save.skills||{}).find(id=>skillLevel(id)>=3 && defs.some(d=>d.id===id));
  const keep=totals[0]===totals[1]?defs.find(d=>d.id===first)?.branch:Number(totals[1]>totals[0]);
  let refunded=false;
  if([0,1].every(b=>defs.some(d=>d.branch===b && skillLevel(d.id)>=3))){
    for(const d of defs) if(d.branch!==keep && skillLevel(d.id)>0){
      const limit=d.capstone?0:2;
      if(skillLevel(d.id)>limit){save.skills![d.id]=limit;refunded=true;}
    }
  }
  // also refund points sitting in skills this class no longer has (a tree replaced them)
  const broken = defs.some(d => skillLevel(d.id) > 0 && !skillReqMet(d)) ||
    Object.entries(save.skills || {}).some(([id, lv]) => lv > 0 && id !== artId(save.classId) && !defs.some(d => d.id === id)) ||
    spentSkillPoints() > save.level + (save.questSp || 0); // the last two levels cost double since PATCH 293: choose again
  if (broken) respecSkills();
  return broken || refunded;
}

// ---------------- Ultimate upgrades (Boss Cores) ----------------
export const ULT_MAX_LV = 5;
/** Boss Cores needed to reach level index (2..5). */
export const ULT_COST: Record<number, number> = { 2: 1, 3: 2, 4: 3, 5: 4 };
/** Classes whose ultimate has its level 2-5 perks built. */
export const ULT_UPGRADABLE: Record<string, string[]> = {
  striker: [
    'Base: X-slash breaks every block on the X, HASTE 7s, next strike CRIT +25%.',
    'LV.2: a third, horizontal slash also cuts through the row where the X crosses.',
    'LV.3: HASTE lasts 10s and blocks on the slashes deal +50% damage.',
    'LV.4: ULT restarts at 25%.',
    'LV.5: HASTE 13s and double slash damage.'
  ],
  vanguard: [
    'Base: throws every obstacle at the enemy (+30 damage each), crushes the bottom 2 rows, shield +30. Stone Blocks fly too (+60 each).',
    'LV.2: the golden shield crushes the bottom 3 rows.',
    'LV.3: shield +80 and the enemy is STAGGERED (its attack gauge resets).',
    'LV.4: ULT restarts at 25%.',
    'LV.5: Gain 120 shield plus twice DEF.'
  ],
  archer: [
    'Base: arrow rain +300% ATK, next strike crits, free Star Bomb, arrows break the top 2 blocks of the 2 tallest columns.',
    'LV.2: arrows hit the 3 tallest columns, 3 blocks deep.',
    'LV.3: the rain deals +50% damage and so do the arrows on the board.',
    'LV.4: ULT restarts at 25%.',
    'LV.5: Rain strikes for 600% ATK.'
  ],
  scythe: [
    'Base: reap +damage, freeze 3.5s, heal 10%, a frost crescent breaks the fullest row.',
    'LV.2: the crescent reaps the 2 fullest rows.',
    'LV.3: freeze lasts 5s and the reap heals 20%.',
    'LV.4: ULT restarts at 25%.',
    'LV.5: Freeze for 6s and restore 30% HP.'
  ],
  cleric: [
    'Base: heal 35%, cleanse, light turns the 3 fullest columns one colour, next piece is its Crash Orb.',
    'LV.2: the light hits the 4 fullest columns.',
    'LV.3: heal 50% and gain a shield worth 25% of the heal.',
    'LV.4: ULT restarts at 25%.',
    'LV.5: Heal 65% and shield for half the heal.'
  ],
  frost: [
    'Base: freeze the boss 5.5s, magic burst, falling snow freezes and shatters the top 2 blocks of every column. Every Ice Block shatters too: freeze +0.4s each.',
    'LV.2: 9 ice spikes, freeze lasts 7s, the snow shatters the top 3 blocks per column.',
    'LV.3: a frozen boss takes +25% damage from everything.',
    'LV.4: ULT restarts at 25%.',
    'LV.5: Burst for 550% MAG and shatter 4 per column.'
  ]
};

export function ultLevel(classId: string = save.classId): number {
  return Math.max(1, save.ultLv?.[classId] || 1);
}

export function upgradeUlt(): boolean {
  const c = save.classId;
  if (!ULT_UPGRADABLE[c]) return false;
  const next = ultLevel(c) + 1;
  if (next > ULT_MAX_LV) return false;
  const cost = ULT_COST[next];
  if ((save.bossCores || 0) < cost) return false;
  save.bossCores = (save.bossCores || 0) - cost;
  if (!save.ultLv) save.ultLv = {};
  save.ultLv[c] = next;
  return true;
}
