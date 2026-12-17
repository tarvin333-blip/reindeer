import { STAGES, type StageDef } from './itemsAndStages';
import type { MinionType } from './itemsAndStages';

export interface LootDef {
  id: string;
  name: string;
  icon: string; // emoji (auto-converted to a pixel icon where available)
  price: number;
  zone: number; // 0 = any zone
  rare?: boolean;
  /** What it is used for besides selling (shown in the shop + bag). None = sell-only for now. */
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
  { id: 'enh_stone', name: 'Enhance Stone', icon: '🪨', price: 25, zone: -1, use: 'Forge ENHANCE: raise gear +1 to +10' }
];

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
  2: { name: 'FROST FIELD', ground: ['#c9dcec', '#bcd2e6'], speck: '#eaf4fc', treeDark: '#2f6a7a', treeLight: '#4f93a4', snow: '#eaf4fc', pond: '#7fb0e0', pondHi: '#b0d8f8', bg: '#33405a', style: 'frost', weather: 'blizzard' },
  3: { name: 'TOY WORKSHOP WOODS', ground: ['#d6d0c8', '#c8c0b6'], speck: '#ece6dc', treeDark: '#6a5a46', treeLight: '#8c7a5e', snow: '#ece6dc', pond: '#9aa8b8', pondHi: '#c4d0dc', bg: '#3f3a40', style: 'toy', weather: 'confetti' },
  4: { name: 'CRYSTAL HOLLOW', ground: ['#d4cce8', '#c6bce0'], speck: '#f0eaff', treeDark: '#6a58a0', treeLight: '#8f7cc8', snow: '#f0eaff', pond: '#a0b4f0', pondHi: '#ccd8ff', bg: '#352f54', style: 'crystal', weather: 'sparkle' },
  5: { name: 'ASHEN PEAK', ground: ['#b8aab0', '#a89aa2'], speck: '#d8ccd0', treeDark: '#4a3a46', treeLight: '#6e5668', snow: '#d8ccd0', pond: '#c0505a', pondHi: '#e88a8a', bg: '#2a2030', style: 'ash', weather: 'embers' }
};

let encounterSeq = 0;

/** Build a random-encounter StageDef for a zone, scaled down from the campaign stage with that monster. */
export function makeEncounterStage(zone: number, elite = false): StageDef {
  const types = ZONE_MONSTERS[zone] || ZONE_MONSTERS[1];
  const type = types[Math.floor(Math.random() * types.length)];
  const base = STAGES.find(s => s.type === type && !s.isBoss) || STAGES.find(s => s.zone === zone && !s.isBoss) || STAGES[0];
  const hpMul = elite ? 1.55 : 0.72;
  const atkMul = elite ? 1.15 : 0.88;
  return {
    ...base,
    id: 100 + zone * 10 + (encounterSeq++ % 9),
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
