import { wildFoe, wildFoes, wildKinds } from './wildFoes';
import { REALMS } from './realms';
import { realmFoes, realmKinds, realmLoot, realmPair } from './realmFoes';
import { BOOT, CATCHES } from './deepFish';
import { STAGES, type StageDef } from './itemsAndStages';
import type { MinionType } from './itemsAndStages';

export interface LootDef {
  id: string;
  name: string;
  icon: string; // emoji (auto-converted to a pixel icon where available)
  price: number;
  zone: number; // 0 = any zone
  rare?: boolean;
  /** What it is used for besides selling (shown in the shop + bag by `lootUse` in craft.ts, which adds meals and set gear). */
  use?: string;
}

export const LOOT: LootDef[] = [
  { id: 'crumb', name: 'Cookie Crumb', icon: '🍪', price: 6, zone: 1 },
  { id: 'jelly', name: 'Jelly Glob', icon: '🍬', price: 9, zone: 1 },
  { id: 'shard', name: 'Frost Shard', icon: '❄️', price: 13, zone: 2 },
  { id: 'fang', name: 'Wolf Fang', icon: '🦴', price: 16, zone: 2 },
  { id: 'cog', name: 'Brass Cog', icon: '⚙️', price: 20, zone: 3 },
  { id: 'tail', name: 'Squeaky Tail', icon: '🧀', price: 22, zone: 3 },
  { id: 'crystal', name: 'Ice Crystal', icon: '💎', price: 30, zone: 4 },
  { id: 'wisp', name: 'Wisp Essence', icon: '✨', price: 34, zone: 4 },
  { id: 'coal', name: 'Glowing Coal', icon: '🔥', price: 42, zone: 5 },
  { id: 'thread', name: 'Shadow Thread', icon: '🧵', price: 48, zone: 5 },
  { id: 'bauble', name: 'Golden Bauble', icon: '🔔', price: 90, zone: 0, rare: true },
  { id: 'star_frag', name: 'Star Fragment', icon: '⭐', price: 160, zone: 0, rare: true, use: 'Forge ENHANCE +7 and higher' },
  // Forge > ENHANCE material: monster drops, chests and salvaged gear (never in the random pool)
  { id: 'enh_stone', name: 'Enhance Stone', icon: '🪨', price: 25, zone: -1, use: 'Forge ENHANCE: raise gear +1 to +18' },
  // the farm (PATCH 280)
  { id: 'compost', name: 'Compost', icon: '🌿', price: 8, zone: -1, use: 'Farm > FIELD: a crop grows faster and gives more' },
  { id: 'crop_red', name: 'Ruby Radish', icon: '🌿', price: 7, zone: 0, use: 'Farm > UNITS: teaches POWER' },
  { id: 'crop_blue', name: 'Ice Cabbage', icon: '🌿', price: 7, zone: 0, use: 'Farm > UNITS: teaches SPIRIT' },
  { id: 'crop_green', name: 'Candy Mint', icon: '🌿', price: 7, zone: 0, use: 'Farm > UNITS: teaches TALENT' },
  { id: 'crop_gold', name: 'Sun Pumpkin', icon: '🌿', price: 7, zone: 0, use: 'Farm > UNITS: a treat for more bond' },
  // wild seeds and the strange crops of the Season Engine (PATCH 284)
  { id: 'seed_spring', name: 'Biting Seed', icon: '🌿', price: 15, zone: -1, use: 'Farm: strange crops in SPRING' },
  { id: 'seed_autumn', name: 'Burning Seed', icon: '🌿', price: 18, zone: -1, use: 'Farm: strange crops in AUTUMN' },
  { id: 'seed_winter', name: 'Starry Seed', icon: '🌿', price: 22, zone: -1, use: 'Farm: strange crops in WINTER' },
  { id: 'seed_summer', name: 'Sunny Seed', icon: '🌿', price: 22, zone: -1, use: 'Farm: strange crops in SUMMER' },
  { id: 'dream_egg', name: 'Dream Egg', icon: '🌿', price: 150, zone: -1, use: 'Farm > UNITS: lets a unit EVOLVE' },
  { id: 'crop_bell', name: 'Golden Bell Fruit', icon: '🌿', price: 70, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_snap', name: 'Snapjaw', icon: '🌿', price: 70, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_chili', name: 'Dragon Chili', icon: '🌿', price: 85, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_ghost', name: 'Ghost Cap', icon: '🌿', price: 85, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_carrot', name: 'Crystal Carrot', icon: '🌿', price: 105, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_star', name: 'Star Fruit', icon: '🌿', price: 105, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_corn', name: 'Rainbow Corn', icon: '🌿', price: 105, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'crop_pop', name: 'Popsicle Flower', icon: '🌿', price: 105, zone: -1, use: 'Sells well. Farm > UNITS: a feast for bond' },
  { id: 'fish_minnow', name: 'Silver Minnow', icon: '🌿', price: 10, zone: 0, use: 'Farm > UNITS: a treat for bond' },
  { id: 'fish_trout', name: 'Ice Trout', icon: '🌿', price: 24, zone: 0, use: 'Farm > UNITS: a treat for bond' },
  { id: 'fish_carp', name: 'Candy Carp', icon: '🌿', price: 48, zone: 0, use: 'Farm > UNITS: a treat for lots of bond' },
  { id: 'fish_koi', name: 'Star Koi', icon: '🌿', price: 110, zone: 0, use: 'Farm > UNITS: the best treat for bond' }
];

// catches of the deep pools (PATCH 285); lootUse() writes what each is good for
LOOT.push(...[...CATCHES, BOOT].map((c): LootDef => ({ id: c.id, name: c.name, icon: '🌿', price: c.price, zone: 0 })));

// Zones 6-10: one material per monster (PATCH 252; the first keeps the id of the shard it replaces)
for (const k of realmKinds) LOOT.push({ id: realmLoot(k), zone: realmFoes[k].zone, ...realmFoes[k].loot });
for (const r of REALMS) if (!realmPair(r.zone).length) LOOT.push({id:"realm_"+r.zone, zone:r.zone, name:r.name+" Shard", icon:"⭐", price:50+Math.floor(r.zone/3)});
export const LOOT_BY_ID: Record<string, LootDef> = Object.fromEntries(LOOT.map(l => [l.id, l]));

export function lootForZone(zone: number): LootDef[] {
  return LOOT.filter(l => l.zone === zone);
}

/** Roll one common drop for a zone; small chance of a rare one. */
export function rollLoot(zone: number, rareChance = 0.05): LootDef {
  if (Math.random() < rareChance) {
    const rares = LOOT.filter(l => l.rare);
    return rares[Math.floor(Math.random() * rares.length)];
  }
  const pool = lootForZone(zone);
  return pool[Math.floor(Math.random() * pool.length)];
}

export const ZONE_MONSTERS: Record<number, MinionType[]> = {
  1: ['cookie', 'candyslime'],
  2: ['snowimp', 'frostwolf'],
  3: ['toysoldier', 'ratknight'],
  4: ['icewisp', 'crystalgolem'],
  5: ['coalimp', 'shadowelf']
};

export interface Biome {
  name: string;
  ground: [string, string];
  speck: string;
  treeDark: string;
  treeLight: string;
  snow: string;
  pond: string;
  pondHi: string;
  bg: string;
  /** Obstacle / ground-decor art set used by `biomeArt.ts`. */
  style: BiomeStyle;
  /** Screen-space weather particles. */
  weather: BiomeWeather;
}
export type BiomeStyle = 'meadow' | 'frost' | 'toy' | 'crystal' | 'ash';
export type BiomeWeather = 'snow' | 'blizzard' | 'confetti' | 'sparkle' | 'embers';

export const BIOMES: Record<number, Biome> = {
  1: { name: 'COOKIE MEADOW', ground: ['#dfe9f0', '#d3e0ea'], speck: '#f4f9fc', treeDark: '#3f7a5a', treeLight: '#5fa07a', snow: '#f4f9fc', pond: '#8fc0e0', pondHi: '#bfe0f4', bg: '#43394f', style: 'meadow', weather: 'snow' },
  2: { name: 'WHITEOUT PASS', ground: ['#94abc7', '#bcd2e6'], speck: '#eaf4fc', treeDark: '#2f6a7a', treeLight: '#4f93a4', snow: '#eaf4fc', pond: '#7fb0e0', pondHi: '#b0d8f8', bg: '#33405a', style: 'frost', weather: 'blizzard' },
  3: { name: 'GLACIER CAVERN', ground: ['#6599b9', '#c8c0b6'], speck: '#ece6dc', treeDark: '#183760', treeLight: '#8c7a5e', snow: '#ece6dc', pond: '#16488a', pondHi: '#c4d0dc', bg: '#3f3a40', style: 'toy', weather: 'sparkle' },
  4: { name: 'FROST RIFT', ground: ['#796ca3', '#c6bce0'], speck: '#f0eaff', treeDark: '#343164', treeLight: '#8f7cc8', snow: '#f0eaff', pond: '#100c29', pondHi: '#ccd8ff', bg: '#352f54', style: 'crystal', weather: 'sparkle' },
  5: { name: 'ICE CITADEL', ground: ['#c5deed', '#a89aa2'], speck: '#d8ccd0', treeDark: '#304879', treeLight: '#6e5668', snow: '#d8ccd0', pond: '#3583b4', pondHi: '#e88a8a', bg: '#2a2030', style: 'ash', weather: 'snow' }
};

for (const {zone,name,family,palette:p,theme} of REALMS) {
  const own = realmPair(zone);
  ZONE_MONSTERS[zone] = own.length ? own : ZONE_MONSTERS[family];
  BIOMES[zone] = {...BIOMES[family],name:name.toUpperCase(),ground:[p[0],p[1]],speck:p[2],treeDark:p[9],treeLight:p[11],snow:p[12],pond:p[5],pondHi:p[8],bg:p[6],weather:(["embers","confetti","sparkle","sparkle","snow"] as const)[theme]};
}

// Realms above five keep the original pair. Never mutate their shared arrays.
for (const kind of wildKinds) {
  const zone = wildFoes[kind].zone;
  ZONE_MONSTERS[zone] = [...ZONE_MONSTERS[zone], kind];
}

function roamingStage(zone:number, type:MinionType): StageDef | undefined {
  const foe = wildFoe(type);
  if (!foe || zone !== foe.zone) return;
  const [a,b] = STAGES.filter(s => s.zone === zone && !s.isBoss);
  const atk = Math.round((a.atk+b.atk)/2);
  return {
    ...a, type, boss: foe.name, atk,
    hp: Math.round((a.hp+b.hp)/2), atbSpeed: (a.atbSpeed+b.atbSpeed)/2,
    xp: Math.round((a.xp+b.xp)/2), coins: Math.round((a.coins+b.coins)/2),
    lines: ['You found me!', 'Watch the board!', 'One last spark!'],
    intents: [
      {type:'attack',label:foe.strike,value:atk},
      {type:'hazard',label:foe.cast,value:1},
      {type:'attack',label:foe.strike,value:atk}
    ]
  };
}

let encounterSeq = 0;

/** Build a random-encounter StageDef for a zone, scaled down from the campaign stage with that monster. */
export function makeEncounterStage(zone: number, elite = false, visibleType?: MinionType): StageDef {
  const types = ZONE_MONSTERS[zone] || ZONE_MONSTERS[1];
  const type = visibleType && types.includes(visibleType) ? visibleType : types[Math.floor(Math.random() * types.length)];
  const base = roamingStage(zone,type) || STAGES.find(s => s.zone === zone && s.type === type && !s.isBoss) || STAGES.find(s => s.zone === zone && !s.isBoss) || STAGES[0];
  const hpMul = elite ? 1.55 : 0.72;
  const atkMul = elite ? 1.15 : 0.88;
  return {
    ...base,
    id: 10000 + zone * 10 + (encounterSeq++ % 9),
    zone,
    isBoss: false,
    artId: undefined,
    boss: elite ? `Elite ${base.boss}` : base.boss,
    hp: Math.round(base.hp * hpMul),
    atk: Math.round(base.atk * atkMul),
    coins: Math.round(base.coins * (elite ? 1.2 : 0.5)),
    gems: elite ? 1 : 0,
    xp: Math.round(base.xp * (elite ? 1.3 : 0.55))
  };
}

/** Independent encounter levels; never derive them from the hero level. */
export function wildEnemyLevel(zone: number, type: MinionType, elite: boolean, boss: boolean, hard: boolean): number {
  const base = 1 + (Math.min(10, zone) - 1) * 4 + Math.ceil(Math.max(0, zone - 10) / 3);
  const level = base + (boss ? 3 : Math.max(0, (ZONE_MONSTERS[zone] || ZONE_MONSTERS[1]).indexOf(type)) + (elite ? 2 : 0));
  return hard ? Math.max(22, level + 8) : level;
}

export function canQuickKill(heroLevel: number, enemyLevel: number, elite: boolean, boss: boolean, hard: boolean): boolean {
  return !elite && !boss && !hard && heroLevel - enemyLevel >= 3;
}
