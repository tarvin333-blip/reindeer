export type UnitRarity = 'common' | 'rare' | 'epic';
export type UnitEffectType = 'gold' | 'heal' | 'crit' | 'freeze' | 'shield' | 'skill' | 'burst';
export type UnitColorGroup = 'crimson' | 'frost' | 'emerald' | 'gold';

export const COLOR_GROUP_STYLE: Record<
  UnitColorGroup,
  { nameTh: string; bg: string; rim: string; accent: string; sparkle: string }
> = {
  crimson: { nameTh: 'Flame Red', bg: '#ebb3b8', rim: '#b54c58', accent: '#f5d29c', sparkle: '#e07b67' },
  frost:   { nameTh: 'Snow Blue',  bg: '#a8d0eb', rim: '#47789e', accent: '#f0e2b6', sparkle: '#7eb2d4' },
  emerald: { nameTh: 'Mint Green', bg: '#a9d9bc', rim: '#467d5e', accent: '#f2da9b', sparkle: '#76b08c' },
  gold:    { nameTh: 'Sun Gold', bg: '#f0d899', rim: '#b38432', accent: '#e07b67', sparkle: '#e6be6a' }
};

export function getUnitColorGroup(u: UnitDef): UnitColorGroup {
  if (u.effectType === 'crit' || u.effectType === 'burst') return 'crimson';
  if (u.effectType === 'freeze' || u.effectType === 'shield') return 'frost';
  if (u.effectType === 'heal') return 'emerald';
  return 'gold';
}

export interface TierSpec {
  tier: number;
  r: number;
  dmgMult: number;
}

export interface UnitDef {
  id: string;
  name: string;
  gender: 'Male' | 'Female' | 'Mascot';
  rarity: UnitRarity;
  baseDmg: number;
  dmgPerLv: number;
  effectType: UnitEffectType;
  effectValue: number;
  trait: string;
  unlockCost: number;
  bg: string;
  rim: string;
  accent: string;
}

// 5 Active Deck Slots map to Tiers 1..5; merging two Tier 5s creates Tier 6 Super Crown Burst!
export const TIER_SPECS: TierSpec[] = [
  { tier: 1, r: 17, dmgMult: 1.0 },
  { tier: 2, r: 22, dmgMult: 1.35 },
  { tier: 3, r: 27, dmgMult: 1.75 },
  { tier: 4, r: 32, dmgMult: 2.2 },
  { tier: 5, r: 38, dmgMult: 2.8 },
  { tier: 6, r: 44, dmgMult: 3.6 }
];

export const DEFAULT_DECK_IDS: string[] = [
  'ginger_scout',
  'elf_barista',
  'stag_knight',
  'snow_princess',
  'polar_guardian'
];

export const UNITS: UnitDef[] = [
  // === 5 STARTER UNITS (FREE) ===
  {
    id: 'ginger_scout',
    name: 'Gingerbread Cookie',
    gender: 'Male',
    rarity: 'common',
    baseDmg: 14,
    dmgPerLv: 4,
    effectType: 'gold',
    effectValue: 10,
    trait: '+10 gold coins',
    unlockCost: 0,
    bg: '#dfc0a4',
    rim: '#9c6e4b',
    accent: '#cf7278'
  },
  {
    id: 'elf_barista',
    name: 'Barista Elf',
    gender: 'Female',
    rarity: 'common',
    baseDmg: 16,
    dmgPerLv: 4,
    effectType: 'heal',
    effectValue: 7,
    trait: 'Heal HP +7%',
    unlockCost: 0,
    bg: '#b9dbcb',
    rim: '#537a64',
    accent: '#dfb96e'
  },
  {
    id: 'stag_knight',
    name: 'Reindeer',
    gender: 'Male',
    rarity: 'rare',
    baseDmg: 24,
    dmgPerLv: 6,
    effectType: 'crit',
    effectValue: 14,
    trait: 'Hard hit + CRIT +14%',
    unlockCost: 0,
    bg: '#d9b89c',
    rim: '#7d5338',
    accent: '#cf7278'
  },
  {
    id: 'snow_princess',
    name: 'Snow Princess',
    gender: 'Female',
    rarity: 'rare',
    baseDmg: 22,
    dmgPerLv: 6,
    effectType: 'freeze',
    effectValue: 1,
    trait: 'Freeze boss 1 turn',
    unlockCost: 0,
    bg: '#bad6eb',
    rim: '#50799c',
    accent: '#eed59e'
  },
  {
    id: 'polar_guardian',
    name: 'Ice Shield Polar Bear',
    gender: 'Male',
    rarity: 'common',
    baseDmg: 19,
    dmgPerLv: 5,
    effectType: 'shield',
    effectValue: 20,
    trait: 'Create shield +20 DEF',
    unlockCost: 0,
    bg: '#d4dfe8',
    rim: '#627d96',
    accent: '#83a8c2'
  },

  // === 15 UNLOCKABLE UNITS (TOTAL 20 UNIQUE UNITS) ===
  {
    id: 'cocoa_slime',
    name: 'Hot Cocoa Slime',
    gender: 'Mascot',
    rarity: 'common',
    baseDmg: 15,
    dmgPerLv: 4,
    effectType: 'heal',
    effectValue: 8,
    trait: 'Heal HP +8% & +6\u00a0G',
    unlockCost: 80,
    bg: '#cfb39b',
    rim: '#7a5741',
    accent: '#efe6d8'
  },
  {
    id: 'penguin_mage',
    name: 'Wizard Penguin',
    gender: 'Male',
    rarity: 'common',
    baseDmg: 18,
    dmgPerLv: 5,
    effectType: 'skill',
    effectValue: 18,
    trait: 'Skill charge +18%',
    unlockCost: 90,
    bg: '#b5d0e3',
    rim: '#4f7696',
    accent: '#dfb96e'
  },
  {
    id: 'candy_rogue',
    name: 'Candy Thief',
    gender: 'Female',
    rarity: 'rare',
    baseDmg: 26,
    dmgPerLv: 6,
    effectType: 'crit',
    effectValue: 18,
    trait: 'CRIT +18% & damage spike',
    unlockCost: 110,
    bg: '#ebb4ba',
    rim: '#9c4d54',
    accent: '#efe6d8'
  },
  {
    id: 'yeti_cub',
    name: 'Chilly Baby Yeti',
    gender: 'Male',
    rarity: 'common',
    baseDmg: 20,
    dmgPerLv: 5,
    effectType: 'shield',
    effectValue: 24,
    trait: 'Create shield +24 DEF',
    unlockCost: 110,
    bg: '#cde0eb',
    rim: '#5c7c99',
    accent: '#cf7278'
  },
  {
    id: 'bell_fairy',
    name: 'Golden Bell Sprite',
    gender: 'Female',
    rarity: 'rare',
    baseDmg: 17,
    dmgPerLv: 5,
    effectType: 'heal',
    effectValue: 10,
    trait: 'Heal HP +10% & skill +8%',
    unlockCost: 130,
    bg: '#ebd9a9',
    rim: '#a37b36',
    accent: '#7ea890'
  },
  {
    id: 'nutcracker',
    name: 'Captain Nutcracker',
    gender: 'Male',
    rarity: 'rare',
    baseDmg: 28,
    dmgPerLv: 7,
    effectType: 'burst',
    effectValue: 145,
    trait: 'Heavy smash x1.45 DMG',
    unlockCost: 140,
    bg: '#d2c2e3',
    rim: '#6f598a',
    accent: '#dfb96e'
  },
  {
    id: 'winter_owl',
    name: 'Snow Owl',
    gender: 'Mascot',
    rarity: 'rare',
    baseDmg: 21,
    dmgPerLv: 5,
    effectType: 'freeze',
    effectValue: 1,
    trait: 'Freeze boss + CRIT +10%',
    unlockCost: 150,
    bg: '#ddd6cc',
    rim: '#736878',
    accent: '#dfb96e'
  },
  {
    id: 'pine_spirit',
    name: 'Snow Pine Sprite',
    gender: 'Female',
    rarity: 'rare',
    baseDmg: 20,
    dmgPerLv: 5,
    effectType: 'shield',
    effectValue: 22,
    trait: 'Shield +22 DEF & heal +5%',
    unlockCost: 160,
    bg: '#b5d6c3',
    rim: '#4b735c',
    accent: '#dfb96e'
  },
  {
    id: 'ice_fox',
    name: 'Nine-Tailed Snow Fox',
    gender: 'Female',
    rarity: 'epic',
    baseDmg: 27,
    dmgPerLv: 7,
    effectType: 'skill',
    effectValue: 24,
    trait: 'Skill charge +24% (very fast)',
    unlockCost: 190,
    bg: '#c7dce8',
    rim: '#567a94',
    accent: '#e3a2a7'
  },
  {
    id: 'snowman_king',
    name: 'Snowman King',
    gender: 'Male',
    rarity: 'rare',
    baseDmg: 25,
    dmgPerLv: 6,
    effectType: 'freeze',
    effectValue: 1,
    trait: 'Freeze boss + shield +15',
    unlockCost: 200,
    bg: '#d9dfe6',
    rim: '#657587',
    accent: '#cf7278'
  },
  {
    id: 'krampus_imp',
    name: 'Krampus Imp',
    gender: 'Male',
    rarity: 'epic',
    baseDmg: 30,
    dmgPerLv: 8,
    effectType: 'crit',
    effectValue: 22,
    trait: 'CRIT +22% armor pierce',
    unlockCost: 220,
    bg: '#c9b7db',
    rim: '#634d7d',
    accent: '#cf7278'
  },
  {
    id: 'mrs_claus',
    name: 'Mrs. Santa',
    gender: 'Female',
    rarity: 'epic',
    baseDmg: 23,
    dmgPerLv: 6,
    effectType: 'heal',
    effectValue: 13,
    trait: 'Heal HP +13% & +14\u00a0G',
    unlockCost: 240,
    bg: '#ebb0b6',
    rim: '#9c4d54',
    accent: '#dfb96e'
  },
  {
    id: 'crystal_golem',
    name: 'Ice Crystal Golem',
    gender: 'Mascot',
    rarity: 'epic',
    baseDmg: 26,
    dmgPerLv: 7,
    effectType: 'shield',
    effectValue: 34,
    trait: 'Crystal armor +34 DEF',
    unlockCost: 260,
    bg: '#a9cae0',
    rim: '#486e8c',
    accent: '#eed59e'
  },
  {
    id: 'star_angel',
    name: 'North Star Fairy',
    gender: 'Female',
    rarity: 'epic',
    baseDmg: 32,
    dmgPerLv: 8,
    effectType: 'burst',
    effectValue: 155,
    trait: 'Star beam x1.55 + heal',
    unlockCost: 290,
    bg: '#dfd0eb',
    rim: '#7a6394',
    accent: '#eed59e'
  },
  {
    id: 'santa_brawler',
    name: 'Muscle Santa',
    gender: 'Male',
    rarity: 'epic',
    baseDmg: 36,
    dmgPerLv: 9,
    effectType: 'burst',
    effectValue: 175,
    trait: 'Gift fist x1.75 DMG!',
    unlockCost: 320,
    bg: '#e8a9ae',
    rim: '#94434a',
    accent: '#dfb96e'
  }
];

export const UNIT_MAP: Record<string, UnitDef> = Object.fromEntries(UNITS.map(u => [u.id, u]));

export function getUnitById(id: string): UnitDef {
  return UNIT_MAP[id] || UNITS[0];
}

export const MAX_UNIT_LV = 8;

export function getUnitRankInfo(level: number): { badge: string; title: string; powerMult: number; effectBonusPct: number } {
  const lv = Math.max(1, Math.min(MAX_UNIT_LV, level));
  if (lv >= 8) return { badge: '👑 MAX', title: 'Legend', powerMult: 1.55, effectBonusPct: 50 };
  if (lv >= 7) return { badge: '★★★', title: 'Master', powerMult: 1.4, effectBonusPct: 38 };
  if (lv >= 6) return { badge: '★★', title: 'Veteran', powerMult: 1.28, effectBonusPct: 28 };
  if (lv >= 4) return { badge: '★', title: 'Adept', powerMult: 1.15, effectBonusPct: 15 };
  return { badge: '', title: 'Novice', powerMult: 1.0, effectBonusPct: 0 };
}

export function getUnitUpgradeCost(unit: UnitDef, currentLv: number): number {
  const rarityMult = unit.rarity === 'epic' ? 1.45 : unit.rarity === 'rare' ? 1.22 : 1.0;
  return Math.round((45 + currentLv * currentLv * 18 + currentLv * 22) * rarityMult);
}

export function getUnitPower(unit: UnitDef, level: number): number {
  const lv = Math.max(1, Math.min(MAX_UNIT_LV, level));
  const raw = unit.baseDmg + (lv - 1) * unit.dmgPerLv;
  return Math.round(raw * getUnitRankInfo(lv).powerMult);
}
