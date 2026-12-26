export type RaceId = 'reindeer_m' | 'reindeer_f';
export type ClassId = 'striker' | 'vanguard' | 'frost' | 'cleric' | 'archer' | 'scythe';

export interface HairStyleOption {
  id: string;
  name: string;
}

export interface RaceDef {
  id: RaceId;
  en: string;
  th: string;
  skin: string;
  female: boolean;
  antlers: boolean;
  desc: string;
  lines: string[];
}

export interface ClassDef {
  id: ClassId;
  raceId: RaceId;
  genderLabel: string;
  en: string;
  th: string;
  tag: string;
  bars: { hp: number; atk: number; def: number; mag: number };
  baseCrit: number;
  critMult: number;
  baseSpd: number;
  activeName: string;
  activeDesc: string;
  /** The same in one line that fits under the ULT gauge. */
  activeShort: string;
  passiveDesc: string;
  starter: { head: string; outfit: string; weapon: string };
  comboBonus: number;
  dmgReduce: number;
  chargeMult: number;
  /** Normal attack: break `atkNeed` blocks of `atkColor` to strike (other colors count 1/3) */
  atkColor: 'crimson' | 'frost' | 'emerald' | 'gold';
  atkNeed: number;
  atkStyle: string;
}

export const HAIR_STYLES: Record<RaceId, HairStyleOption[]> = {
  reindeer_m: [
    { id: 'tuft',   name: 'Forelock Tuft' },
    { id: 'swept',  name: 'Cool Side Sweep' },
    { id: 'shaggy', name: 'Shaggy Antler Mane' },
    { id: 'crest',  name: 'Standing Crest' }
  ],
  reindeer_f: [
    { id: 'wavy',   name: 'Flowing Waves' },
    { id: 'buns',   name: 'Double Buns' },
    { id: 'hime',   name: 'Hime Bangs' },
    { id: 'braid',  name: 'Cute Side Braid' }
  ]
};

export const RACES: RaceDef[] = [
  {
    id: 'reindeer_m',
    en: 'REINDEER M',
    th: 'Reindeer (Male)',
    skin: '#d9b18f',
    female: false,
    antlers: true,
    desc: 'A broad-shouldered young stag of the tribe, lean and agile, crowned with proud antlers',
    lines: ['Antlers ready to charge!', 'Ouch, my cloak came off!', 'Reindeer power awakened!']
  },
  {
    id: 'reindeer_f',
    en: 'REINDEER F',
    th: 'Reindeer (Female)',
    skin: '#e3bfa0',
    female: true,
    antlers: true,
    desc: 'A slender young doe of the tribe with graceful ears and long elegant antlers',
    lines: ['Let\'s go!', 'Eek, my outfit is tearing!', 'I\'ll fight with all my strength!']
  }
];

export const CLASSES: Record<ClassId, ClassDef> = {
  striker: {
    id: 'striker',
    raceId: 'reindeer_m',
    genderLabel: 'Male',
    en: 'STRIKER',
    th: 'Assault Reindeer',
    tag: 'ATK / SPD',
    bars: { hp: 5, atk: 8, def: 4, mag: 4 },
    baseCrit: 18,
    critMult: 1.75,
    baseSpd: 14,
    activeName: 'Dash Rush',
    activeDesc: 'Two sword slashes cut an X across the board: every block on it splits in half + strike charge +35% faster + CRIT +25%',
    activeShort: 'Cuts an X through your blocks',
    passiveDesc: 'Combo multiplier +15% and stronger crits (1.75x) on every chained fusion',
    starter: { head: 'head_beanie', outfit: 'outfit_striker', weapon: 'wpn_sword' },
    comboBonus: 0.15,
    dmgReduce: 0,
    chargeMult: 1.05,
    atkColor: 'gold',
    atkNeed: 4,
    atkStyle: 'SPEED'
  },
  vanguard: {
    id: 'vanguard',
    raceId: 'reindeer_m',
    genderLabel: 'Male',
    en: 'VANGUARD',
    th: 'Santa Knight',
    tag: 'HP / DEF',
    bars: { hp: 8, atk: 6, def: 8, mag: 3 },
    baseCrit: 8,
    critMult: 1.6,
    baseSpd: 10,
    activeName: 'Gift Smash',
    activeDesc: 'A giant golden shield falls: throws every obstacle at the enemy (+30 each), crushes the bottom 2 rows, shield +30',
    activeShort: 'Throws junk, crushes rows',
    passiveDesc: 'IRON WEIGHT: his DEF and half of his shield are added to every strike. Takes 20% less damage',
    starter: { head: 'head_helm', outfit: 'outfit_vanguard', weapon: 'wpn_shield' },
    comboBonus: 0.05,
    dmgReduce: 0.2,
    chargeMult: 1.0,
    atkColor: 'crimson',
    atkNeed: 6,
    atkStyle: 'PHYSICAL'
  },
  frost: {
    id: 'frost',
    raceId: 'reindeer_f',
    genderLabel: 'Female',
    en: 'FROST MAGE',
    th: 'Snow Mage',
    tag: 'MAG / CTRL',
    bars: { hp: 4, atk: 5, def: 4, mag: 8 },
    baseCrit: 14,
    critMult: 1.7,
    baseSpd: 12,
    activeName: 'Frozen Time',
    activeDesc: 'Freezes the boss 5.5s + falling snow freezes the top 2 blocks of every column and shatters them + a powerful ice spell',
    activeShort: 'Stops time, shatters blocks',
    passiveDesc: 'ULT gauge charges 25% faster on every fusion (crit 1.7x)',
    starter: { head: 'head_wizard', outfit: 'outfit_frost', weapon: 'wpn_icestaff' },
    comboBonus: 0.08,
    dmgReduce: 0.05,
    chargeMult: 1.25,
    atkColor: 'frost',
    atkNeed: 5,
    atkStyle: 'MAGIC'
  },
  cleric: {
    id: 'cleric',
    raceId: 'reindeer_f',
    genderLabel: 'Female',
    en: 'CLERIC',
    th: 'Barista Elf',
    tag: 'HEAL / SUP',
    bars: { hp: 7, atk: 4, def: 6, mag: 7 },
    baseCrit: 10,
    critMult: 1.6,
    baseSpd: 11,
    activeName: 'Warm Milk',
    activeDesc: 'Restores 35% HP + repairs armor + light turns the 3 fullest columns into one colour, next piece is its Crash Orb',
    activeShort: 'Heals, lights up columns',
    passiveDesc: 'SAVED LIGHT: every heal, even at full HP, also bursts out with the next strike. CHAIN x3+ heals 8%',
    starter: { head: 'head_hood', outfit: 'outfit_cleric', weapon: 'wpn_bellwand' },
    comboBonus: 0.05,
    dmgReduce: 0.1,
    chargeMult: 1.15,
    atkColor: 'emerald',
    atkNeed: 5,
    atkStyle: 'HOLY MAGIC'
  },
  archer: {
    id: 'archer',
    raceId: 'reindeer_m',
    genderLabel: 'Male',
    en: 'ARCHER',
    th: 'Wandering Archer',
    tag: 'CRIT / SPD',
    bars: { hp: 5, atk: 7, def: 3, mag: 3 },
    baseCrit: 24,
    critMult: 1.85,
    baseSpd: 15,
    activeName: 'Rain of Arrows',
    activeDesc: 'Rains arrows on the boss for 3x ATK + a guaranteed critical on your next strike + a star falls into your hand: a free Star Bomb',
    activeShort: 'Arrow storm + free Star Bomb',
    passiveDesc: 'Highest crit chance of any class (24%) and 1.85x crit damage',
    starter: { head: 'head_elfcap', outfit: 'outfit_archer', weapon: 'wpn_bow' },
    comboBonus: 0.06,
    dmgReduce: 0,
    chargeMult: 1.1,
    atkColor: 'emerald',
    atkNeed: 4,
    atkStyle: 'PRECISION'
  },
  scythe: {
    id: 'scythe',
    raceId: 'reindeer_f',
    genderLabel: 'Female',
    en: 'FROST SCYTHE',
    th: 'Winter Reaper',
    tag: 'ATK / CTRL',
    bars: { hp: 4, atk: 8, def: 3, mag: 6 },
    baseCrit: 18,
    critMult: 1.8,
    baseSpd: 13,
    activeName: 'Winter Harvest',
    activeDesc: 'A giant ice-scythe sweep: 2x ATK + 2x MAG damage, freezes the boss for 3.5s and reaps 10% of your max HP back as healing',
    activeShort: 'Reaps a row, freezes, heals',
    passiveDesc: 'Chilled or frozen enemies are easier to crit (+15% CRIT chance against them)',
    starter: { head: 'head_frostantler', outfit: 'outfit_reaper', weapon: 'wpn_scythe' },
    comboBonus: 0.07,
    dmgReduce: 0.03,
    chargeMult: 1.15,
    atkColor: 'frost',
    atkNeed: 4,
    atkStyle: 'REAPING'
  }
};

export function isFemaleClass(classId?: ClassId | null): boolean {
  return !!classId && CLASSES[classId]?.genderLabel === 'Female';
}

export function politeEnd(classId?: ClassId | null, question = false): string {
  if (isFemaleClass(classId)) return '';
  return '';
}

export const COLOR_GROUP_LABEL: Record<string, string> = {
  crimson: 'RED',
  frost: 'BLUE',
  emerald: 'GREEN',
  gold: 'GOLD'
};

export function describeNormalAttack(classId: ClassId): string {
  const c = CLASSES[classId];
  return `${c.atkStyle} STRIKE: break ${c.atkNeed} ${COLOR_GROUP_LABEL[c.atkColor]} blocks (other colors count 1/3)`;
}
