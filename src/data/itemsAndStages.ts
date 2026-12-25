import { REALMS } from './realms';
import { realmFoes, realmPair, realmPower } from './realmFoes';
import { buildSetItems, type GearColor } from './gearSets';
export type EquipSlot = 'head' | 'outfit' | 'weapon';

export interface ItemDef {
  id: string;
  slot: EquipSlot;
  name: string;
  hp: number;
  atk: number;
  def: number;
  mag: number;
  crit: number;
  spd?: number;
  cost?: { coins: number; gems: number };
  rarity?: Rarity; // default 'common'
  look?: string; // drop-only gear reuses an existing item's pixel art
  summit?: boolean; // Tower summit blueprints, crafted at Forge 10 only
  hellOnly?: boolean; // exclusive to Hell elite and boss drops
  dropZone?: number; // first Wilds zone where it can drop (drop-only gear)
  color?: GearColor; // block colour (set pieces); others derive it from their stats (colorOfItem)
  set?: string; // GEAR_SETS id
  classes?: string[]; // only these classes can equip it; weapons without it (axes, hammer, greatsword, lantern, Solstice Staff) fit everyone
  quest?: boolean; // quest reward only: never dropped, crafted or sold (PATCH 122)
}

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const RARITY_COLOR: Record<Rarity, string> = { common: '#8f8a80', rare: '#3f8fd0', epic: '#9a5cc8', legendary: '#e0962a' };
export const RARITY_ORDER: Record<Rarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
export const BASE_PLUS = 10;
export const MAX_PLUS = 18;
export const itemRarity = (id: string): Rarity => ITEMS[id]?.rarity || 'common';
/** Pixel art id used to draw an item (drop gear borrows an existing look). */
export const lookOf = (id: string): string => ITEMS[id]?.look || id;
/** Stat multiplier of a +N item: +8% per level, +7 and up give an extra +6% each (+10 = x2.04). Each advanced rank adds 18% of base stats. */
export function plusMult(plus: number): number {
  const p = Math.max(0, Math.min(MAX_PLUS, plus | 0));
  return 1 + p * 0.08 + Math.max(0, p - 6) * 0.06 + Math.max(0, p - BASE_PLUS) * 0.04;
}

export type BossIntentType = 'attack' | 'heavy' | 'heal' | 'hazard' | 'shield';

export interface BossIntent {
  type: BossIntentType;
  label: string;
  value: number;
}

export type BossType = `realm${number}` | 'ginger' | 'snowman' | 'nutcracker' | 'icequeen' | 'krampus';
export type MinionType =
  | import('./wildFoes').WildKind
  | import('./realmFoes').RealmKind
  | 'cookie' | 'candyslime'
  | 'snowimp' | 'frostwolf'
  | 'toysoldier' | 'ratknight'
  | 'icewisp' | 'crystalgolem'
  | 'coalimp' | 'shadowelf';
export type EnemyType = BossType | MinionType;

export interface StageDef {
  trial?: {seed:number; site:number; color:string; hazards:import('./monsterHazards').MonsterHazard; tell:string};
  /** PATCH 254: a clock runs in this fight; missing it costs nothing in battle, whoever started the fight reads `left` */
  hurry?: { left: number; total: number; label: string; out: string };
  captain?: boolean; // drawn like a guardian, but counts as an ordinary elite
  hazards?: import('./monsterHazards').MonsterHazard; // board moves of this one enemy
  siteScene?: number; // Ambush location, retained by difficulty scaling
  towerFloor?: number;
  opening?: boolean; // PATCH 275: the very first fight of a new player, before the village
  id: number;
  zone: number; // region (drives hazard tier, music & story)
  isBoss: boolean;
  artId?: number; // Boss Full-Art index (assets/bosses/boss_N.png) — bosses only
  boss: string; // Enemy display name
  type: EnemyType;
  hp: number;
  atk: number;
  atbSpeed: number; // % of Boss ATB filled per second (gentle early, faster late!)
  iceDrops: number;
  coins: number;
  gems: number;
  xp: number;
  lines: string[];
  intents: BossIntent[];
}

export interface BattlePerkContext {
  playerAtk: number;
  playerCrit: number;
  playerShield: number;
  playerSpd: number;
}

export interface PerkDef {
  id: string;
  label: string;
  apply: (b: BattlePerkContext) => void;
}

export const ITEMS: Record<string, ItemDef> = {
  // Head
  head_beanie: { id: 'head_beanie', slot: 'head', name: 'Santa Knit Beanie', hp: 16, atk: 5, def: 2, mag: 0, crit: 4, spd: 1 },
  head_helm:   { id: 'head_helm',   slot: 'head', name: 'Pastel Helm',  hp: 32, atk: 2, def: 9, mag: 0, crit: 2, spd: 0 },
  head_wizard: { id: 'head_wizard', slot: 'head', name: 'Snow Wizard Hat',   hp: 14, atk: 2, def: 2, mag: 10, crit: 5, spd: 1 },
  head_hood:   { id: 'head_hood',   slot: 'head', name: 'Elf Barista Hood', hp: 24, atk: 1, def: 4, mag: 7, crit: 3, spd: 2 },
  head_elfcap: { id: 'head_elfcap', slot: 'head', name: 'Antlered Elf Cap', hp: 14, atk: 4, def: 2, mag: 0, crit: 6, spd: 2 },
  head_frostantler: { id: 'head_frostantler', slot: 'head', name: 'Frostbitten Antlers', hp: 12, atk: 3, def: 2, mag: 6, crit: 5, spd: 1 },
  head_crown:  { id: 'head_crown',  slot: 'head', name: 'Golden Reindeer Crown',    hp: 55, atk: 12, def: 8, mag: 10, crit: 10, spd: 3, cost: { coins: 180, gems: 3 }, rarity: 'rare' },
  head_antler: { id: 'head_antler', slot: 'head', name: 'Berry Antler Crown', hp: 42, atk: 14, def: 5, mag: 6, crit: 12, spd: 4, cost: { coins: 230, gems: 4 }, rarity: 'rare' },

  // Outfits
  outfit_striker:  { id: 'outfit_striker',  slot: 'outfit', name: 'Berry Coat',    hp: 26, atk: 7, def: 3, mag: 0, crit: 4, spd: 2 },
  outfit_vanguard: { id: 'outfit_vanguard', slot: 'outfit', name: 'Lavender Knight Armor', hp: 52, atk: 3, def: 11, mag: 0, crit: 1, spd: 0 },
  outfit_frost:    { id: 'outfit_frost',    slot: 'outfit', name: 'Sky Mage Robe',    hp: 24, atk: 2, def: 3, mag: 11, crit: 4, spd: 1 },
  outfit_cleric:   { id: 'outfit_cleric',   slot: 'outfit', name: 'Sage Barista Outfit',      hp: 40, atk: 1, def: 6, mag: 9, crit: 3, spd: 1 },
  outfit_archer:   { id: 'outfit_archer',   slot: 'outfit', name: 'Furred Archer Vest', hp: 24, atk: 6, def: 3, mag: 0, crit: 5, spd: 3 },
  outfit_reaper:   { id: 'outfit_reaper',   slot: 'outfit', name: 'Reaper Winter Coat', hp: 22, atk: 4, def: 3, mag: 7, crit: 4, spd: 2 },
  outfit_apron:    { id: 'outfit_apron',    slot: 'outfit', name: 'Chef Apron Outfit',   hp: 68, atk: 14, def: 8, mag: 8, crit: 8, spd: 3, cost: { coins: 220, gems: 4 }, rarity: 'rare' },
  outfit_yukata:   { id: 'outfit_yukata',   slot: 'outfit', name: 'New Year Yukata',   hp: 84, atk: 18, def: 10, mag: 12, crit: 11, spd: 4, cost: { coins: 310, gems: 5 }, rarity: 'rare' },

  // Weapons: a class's own kind is locked to it, the odd ones are open to every hero (PATCH 262)
  wpn_sword:     { id: 'wpn_sword',     slot: 'weapon', name: 'Gilded Silver Sword',    hp: 4,  atk: 12, def: 1, mag: 1, crit: 8, spd: 2, classes: ['striker'] },
  wpn_hammer:    { id: 'wpn_hammer',    slot: 'weapon', name: 'Pastel War Hammer',      hp: 18, atk: 10, def: 5, mag: 0, crit: 5, spd: 0, cost: { coins: 120, gems: 0 } },
  wpn_shield:    { id: 'wpn_shield',    slot: 'weapon', name: 'Snowflake Shield',       hp: 18, atk: 10, def: 5, mag: 0, crit: 5, spd: 0, look: 'wpn_hammer', classes: ['vanguard'] },
  wpn_icestaff:  { id: 'wpn_icestaff',  slot: 'weapon', name: 'Ice Crystal Staff',     hp: 4,  atk: 6,  def: 1, mag: 14, crit: 8, spd: 1, classes: ['frost'] },
  wpn_bellwand:  { id: 'wpn_bellwand',  slot: 'weapon', name: 'Golden Star Bell Wand',   hp: 14, atk: 5,  def: 2, mag: 12, crit: 5, spd: 2, classes: ['cleric'] },
  wpn_bow:       { id: 'wpn_bow',       slot: 'weapon', name: 'Holly Longbow',          hp: 4,  atk: 11, def: 1, mag: 0, crit: 10, spd: 3, classes: ['archer'] },
  wpn_scythe:    { id: 'wpn_scythe',    slot: 'weapon', name: 'Rime Reaper Scythe',     hp: 4,  atk: 12, def: 1, mag: 8, crit: 9, spd: 2, classes: ['scythe'] },
  wpn_candygs:   { id: 'wpn_candygs',   slot: 'weapon', name: 'Candy Greatsword',     hp: 18, atk: 20, def: 3, mag: 6, crit: 14, spd: 2, cost: { coins: 240, gems: 4 }, rarity: 'rare' },
  wpn_krampaxe:  { id: 'wpn_krampaxe',  slot: 'weapon', name: 'Pastel Krampus Axe',  hp: 26, atk: 28, def: 5, mag: 8, crit: 18, spd: 3, cost: { coins: 340, gems: 6 }, rarity: 'epic' },

  // Summit equipment trades all-round stats for a specific role. Existing art until delivery.
  head_summit: { id: 'head_summit', slot: 'head', name: 'Windrunner Hood', hp: 42, atk: 16, def: 6, mag: 9, crit: 16, spd: 6, color: 'gold', look: 'head_hood', rarity: 'epic', summit: true, cost: { coins: 4200, gems: 8 } },
  outfit_summit: { id: 'outfit_summit', slot: 'outfit', name: 'Glacier Plate', hp: 122, atk: 8, def: 24, mag: 5, crit: 4, spd: 0, color: 'crimson', look: 'outfit_vanguard', rarity: 'epic', summit: true, cost: { coins: 5400, gems: 10 } },
  wpn_summit: { id: 'wpn_summit', slot: 'weapon', name: 'Solstice Staff', hp: 18, atk: 8, def: 3, mag: 43, crit: 10, spd: 2, color: 'frost', look: 'wpn_icestaff', rarity: 'epic', summit: true, cost: { coins: 6000, gems: 12 } },

  // ── Drop-only gear (monsters in the Wilds; rarer = harder to find) ──
  wpn_frostfang:    { id: 'wpn_frostfang',    slot: 'weapon', name: 'Frostfang Blade',      hp: 6,  atk: 18, def: 2,  mag: 4,  crit: 10, spd: 2, rarity: 'rare', look: 'wpn_sword', dropZone: 1, classes: ['striker'] },
  wpn_aurorastaff:  { id: 'wpn_aurorastaff',  slot: 'weapon', name: 'Aurora Staff',         hp: 8,  atk: 8,  def: 2,  mag: 20, crit: 9,  spd: 2, rarity: 'rare', look: 'wpn_icestaff', dropZone: 1, classes: ['frost'] },
  head_wolfhood:    { id: 'head_wolfhood',    slot: 'head',   name: 'Wolfpelt Hood',        hp: 30, atk: 6,  def: 6,  mag: 4,  crit: 6,  spd: 2, rarity: 'rare', look: 'head_hood', dropZone: 2 },
  outfit_snowmail:  { id: 'outfit_snowmail',  slot: 'outfit', name: 'Snowdrift Mail',       hp: 64, atk: 6,  def: 14, mag: 2,  crit: 3,  spd: 1, rarity: 'rare', look: 'outfit_vanguard', dropZone: 2 },
  wpn_nutblade:     { id: 'wpn_nutblade',     slot: 'weapon', name: 'Nutcracker Blade',     hp: 20, atk: 30, def: 4,  mag: 8,  crit: 16, spd: 3, rarity: 'epic', look: 'wpn_candygs', dropZone: 2, classes: ['striker'] },
  wpn_starscepter:  { id: 'wpn_starscepter',  slot: 'weapon', name: 'Starfall Scepter',     hp: 20, atk: 10, def: 4,  mag: 30, crit: 12, spd: 3, rarity: 'epic', look: 'wpn_bellwand', dropZone: 3, classes: ['cleric'] },
  head_toycrown:    { id: 'head_toycrown',    slot: 'head',   name: 'Toy King Crown',       hp: 60, atk: 14, def: 9,  mag: 12, crit: 12, spd: 3, rarity: 'epic', look: 'head_crown', dropZone: 3 },
  outfit_queenrobe: { id: 'outfit_queenrobe', slot: 'outfit', name: 'Ice Queen Robe',       hp: 70, atk: 8,  def: 10, mag: 22, crit: 8,  spd: 3, rarity: 'epic', look: 'outfit_frost', dropZone: 3 },
  wpn_krampusmaw:   { id: 'wpn_krampusmaw',   slot: 'weapon', name: 'Krampus Maw',          hp: 36, atk: 42, def: 8,  mag: 12, crit: 24, spd: 4, rarity: 'legendary', look: 'wpn_krampaxe', dropZone: 3 },
  wpn_eternalfrost: { id: 'wpn_eternalfrost', slot: 'weapon', name: 'Eternal Frost Reaper', hp: 30, atk: 26, def: 6,  mag: 36, crit: 22, spd: 4, rarity: 'legendary', look: 'wpn_scythe', dropZone: 4, classes: ['scythe'] },
  head_northstar:   { id: 'head_northstar',   slot: 'head',   name: 'North Star Antlers',   hp: 80, atk: 20, def: 12, mag: 18, crit: 18, spd: 5, rarity: 'legendary', look: 'head_antler', dropZone: 4 },
  outfit_aurora:    { id: 'outfit_aurora',    slot: 'outfit', name: 'Aurora Festival Robe', hp: 110, atk: 24, def: 16, mag: 20, crit: 16, spd: 5, rarity: 'legendary', look: 'outfit_yukata', dropZone: 4 },
  head_hellcrown: { id: 'head_hellcrown', slot: 'head', name: 'Nightfire Crown', hp: 96, atk: 24, def: 15, mag: 22, crit: 20, spd: 5, rarity: 'legendary', look: 'head_antler', dropZone: 1, hellOnly: true },
  outfit_hellmantle: { id: 'outfit_hellmantle', slot: 'outfit', name: 'Abyssal Mantle', hp: 136, atk: 28, def: 22, mag: 25, crit: 18, spd: 5, rarity: 'legendary', look: 'outfit_yukata', dropZone: 2, hellOnly: true },
  // made from the catches of the deep pools (PATCH 285), never dropped
  wpn_narwhal: { id: 'wpn_narwhal', slot: 'weapon', name: 'Moonhorn Lance', hp: 20, atk: 24, def: 6, mag: 24, crit: 14, spd: 4, rarity: 'epic', color: 'frost', look: 'wpn_icestaff', quest: true },
  outfit_scales: { id: 'outfit_scales', slot: 'outfit', name: 'Oracle Scale Coat', hp: 104, atk: 10, def: 18, mag: 12, crit: 8, spd: 4, rarity: 'epic', color: 'frost', look: 'outfit_vanguard', quest: true },
  wpn_galaxy: { id: 'wpn_galaxy', slot: 'weapon', name: 'Galaxy Trident', hp: 36, atk: 38, def: 8, mag: 38, crit: 20, spd: 5, rarity: 'legendary', color: 'gold', look: 'wpn_krampaxe', quest: true },
  outfit_serpent: { id: 'outfit_serpent', slot: 'outfit', name: 'Aurora Serpent Robe', hp: 128, atk: 20, def: 18, mag: 28, crit: 14, spd: 8, rarity: 'legendary', color: 'emerald', look: 'outfit_yukata', quest: true },
  wpn_hellbrand: { id: 'wpn_hellbrand', slot: 'weapon', name: "Winter’s End", hp: 45, atk: 50, def: 10, mag: 40, crit: 24, spd: 4, rarity: 'legendary', look: 'wpn_krampaxe', dropZone: 3, hellOnly: true },
  // ── Quest rewards only (PATCH 122): never drop, never in the shop/forge ──
  head_elderwreath: { id: 'head_elderwreath', slot: 'head',   name: "Elder's Holly Wreath",  hp: 42, atk: 8,  def: 7,  mag: 10, crit: 8,  spd: 3, rarity: 'rare', look: 'head_hood', color: 'emerald', quest: true },
  outfit_smithapron:{ id: 'outfit_smithapron',slot: 'outfit', name: "Smith's Ember Apron",   hp: 80, atk: 14, def: 14, mag: 6,  crit: 8,  spd: 2, rarity: 'epic', look: 'outfit_vanguard', color: 'crimson', quest: true },
  wpn_elderlantern: { id: 'wpn_elderlantern', slot: 'weapon', name: "Elder's Star Lantern",  hp: 24, atk: 22, def: 4,  mag: 22, crit: 14, spd: 3, rarity: 'epic', look: 'wpn_bellwand', color: 'gold', quest: true },
  head_hunterhorns: { id: 'head_hunterhorns', slot: 'head',   name: "Hunter's Silver Antlers",hp: 70, atk: 18, def: 10, mag: 14, crit: 16, spd: 4, rarity: 'epic', look: 'head_antler', color: 'frost', quest: true },
  // ── Gear sets (PATCH 109): head + outfit + one weapon per class, built from GEAR_SETS ──
  ...buildSetItems()
};

/** PATCH 275: a new player fights first and reads later. One weak cookie; its XP is the first level and a bit. */
export const OPENING_ID = 9999;
export const OPENING_STAGE: StageDef = {
  id: OPENING_ID, zone: 1, isBoss: false, opening: true,
  boss: 'Lost Cookie Soldier', type: 'cookie',
  hp: 420, atk: 14, atbSpeed: 8, iceDrops: 0,
  coins: 60, gems: 1, xp: 95,
  lines: ['Crunch! Halt!', 'My buttons!', 'I want to go home!'],
  intents: [{ type: 'attack', label: 'Candy Cane Swipe', value: 14 }, { type: 'attack', label: 'Crunchy Charge', value: 18 }]
};

export const STAGES: StageDef[] = [
  // ───────── ZONE 1: Gingerbread Village (×2.0 ATK/Skill, ×1.5 SPD) ─────────
  {
    id: 1, zone: 1, isBoss: false,
    boss: 'Cookie Soldier', type: 'cookie',
    hp: 780, atk: 30, atbSpeed: 11.2, iceDrops: 1,
    coins: 55, gems: 0, xp: 38,
    lines: ['Crunch! Crunch!', 'My candy buttons popped off!', 'My leg is chipped!'],
    intents: [
      { type: 'attack', label: 'Candy Cane Swipe', value: 30 },
      { type: 'hazard', label: 'Cookie Crumb Toss', value: 1 },
      { type: 'attack', label: 'Crunchy Charge', value: 36 }
    ]
  },
  {
    id: 2, zone: 1, isBoss: false,
    boss: 'Candy Jelly Slime', type: 'candyslime',
    hp: 1320, atk: 42, atbSpeed: 12.0, iceDrops: 1,
    coins: 65, gems: 1, xp: 44,
    lines: ['Boing~ Boing~', 'My jelly burst!', 'I can still bounce!'],
    intents: [
      { type: 'attack', label: 'Sticky Belly Flop', value: 42 },
      { type: 'heal', label: 'Sugar Slurp Heal', value: 140 },
      { type: 'hazard', label: 'Sticky Jelly Spray', value: 1 },
      { type: 'heavy', label: 'Giant Jelly Crush!', value: 60 }
    ]
  },
  {
    id: 3, zone: 1, isBoss: true, artId: 1,
    boss: 'Gingerbread General', type: 'ginger',
    hp: 2200, atk: 52, atbSpeed: 13.2, iceDrops: 1,
    coins: 110, gems: 2, xp: 75,
    lines: ['Don\'t eat my arm!', 'My icing cracked!', 'Too crunchy now!'],
    intents: [
      { type: 'attack', label: 'Gingerbread Axe', value: 52 },
      { type: 'hazard', label: 'Throw Obstacles', value: 2 },
      { type: 'heavy', label: 'Heavy Icing Smash!', value: 80 },
      { type: 'heal', label: 'Icing Snack Heal', value: 240 }
    ]
  },

  // ───────── ZONE 2: Frozen Snowfield (×2.25 ATK/Skill, ×1.55 SPD) ─────────
  {
    id: 4, zone: 2, isBoss: false,
    boss: 'Mischief Snow Imp', type: 'snowimp',
    hp: 1860, atk: 65, atbSpeed: 14.0, iceDrops: 1,
    coins: 78, gems: 1, xp: 52,
    lines: ['Hehe, cold yet?!', 'My knit hat!', 'No fun anymore!'],
    intents: [
      { type: 'attack', label: 'Snowball Throw', value: 65 },
      { type: 'hazard', label: 'Chill Wind + Slow', value: 1 },
      { type: 'attack', label: 'Ice Claw Scratch', value: 72 },
      { type: 'shield', label: 'Snow Wrap', value: 205 }
    ]
  },
  {
    id: 5, zone: 2, isBoss: false,
    boss: 'Frost Wolf', type: 'frostwolf',
    hp: 2320, atk: 74, atbSpeed: 15.0, iceDrops: 1,
    coins: 88, gems: 1, xp: 58,
    lines: ['Awooooo!', 'My ice fur is falling!', 'My pack will avenge me!'],
    intents: [
      { type: 'attack', label: 'Ice Fang Bite', value: 74 },
      { type: 'attack', label: 'Double Swipe', value: 82 },
      { type: 'hazard', label: 'Storm Howl', value: 2 },
      { type: 'heavy', label: 'Pouncing Maul!', value: 110 }
    ]
  },
  {
    id: 6, zone: 2, isBoss: true, artId: 2,
    boss: 'Snowman King', type: 'snowman',
    hp: 4060, atk: 82, atbSpeed: 16.2, iceDrops: 1,
    coins: 160, gems: 2, xp: 110,
    lines: ['This snow is mighty!', 'My scarf came off!', 'My hat blew away!'],
    intents: [
      { type: 'attack', label: 'Ice Club Smash', value: 82 },
      { type: 'shield', label: 'Thick Snow Armor', value: 430 },
      { type: 'hazard', label: 'Ice Storm + Slow', value: 2 },
      { type: 'heavy', label: 'Avalanche!', value: 125 }
    ]
  },

  // ───────── ZONE 3: Nutcracker Tower (×2.5 ATK/Skill, ×1.6 SPD) ─────────
  {
    id: 7, zone: 3, isBoss: false,
    boss: 'Wind-Up Toy Soldier', type: 'toysoldier',
    hp: 3040, atk: 105, atbSpeed: 17.2, iceDrops: 2,
    coins: 102, gems: 1, xp: 68,
    lines: ['Fall in line! March!', 'My spring is loose!', 'Click... click...'],
    intents: [
      { type: 'attack', label: 'Bayonet Thrust', value: 105 },
      { type: 'shield', label: 'Defensive Formation', value: 400 },
      { type: 'hazard', label: 'Wind-Up Curse Shot', value: 2 },
      { type: 'heavy', label: 'Toy Cannon Blast!', value: 145 }
    ]
  },
  {
    id: 8, zone: 3, isBoss: false,
    boss: 'Mouse King Knight', type: 'ratknight',
    hp: 3700, atk: 112, atbSpeed: 18.2, iceDrops: 2,
    coins: 115, gems: 1, xp: 76,
    lines: ['This cheese is mine!', 'You stepped on my tail!', 'The King never yields!'],
    intents: [
      { type: 'attack', label: 'Quick Rapier Slash', value: 112 },
      { type: 'heal', label: 'Cheese Nibble Heal', value: 500 },
      { type: 'hazard', label: 'Mouse Minions', value: 2 },
      { type: 'heavy', label: 'Royal Piercing Thrust!', value: 160 }
    ]
  },
  {
    id: 9, zone: 3, isBoss: true, artId: 3,
    boss: 'Marshal Nutcracker', type: 'nutcracker',
    hp: 6300, atk: 120, atbSpeed: 19.2, iceDrops: 2,
    coins: 220, gems: 3, xp: 150,
    lines: ['Feel my golden saber!', 'My army never retreats!', 'My coat is in tatters!'],
    intents: [
      { type: 'heavy', label: 'Golden Saber Slayer!', value: 168 },
      { type: 'hazard', label: 'Curse + Armor Slime', value: 2 },
      { type: 'shield', label: 'Shield of Honor', value: 700 },
      { type: 'heal', label: 'Rally the Army', value: 650 },
      { type: 'attack', label: 'Rapid Saber Thrust', value: 120 }
    ]
  },

  // ───────── ZONE 4: Snow Princess Castle (×2.75 ATK/Skill, ×1.62 SPD) ─────────
  {
    id: 10, zone: 4, isBoss: false,
    boss: 'Ice Light Wisp', type: 'icewisp',
    hp: 4240, atk: 138, atbSpeed: 19.8, iceDrops: 2,
    coins: 130, gems: 1, xp: 86,
    lines: ['Fwooosh...', 'My light is fading...', 'The Queen will punish you!'],
    intents: [
      { type: 'attack', label: 'Freezing Beam', value: 138 },
      { type: 'hazard', label: 'Mist Veil + Curse', value: 2 },
      { type: 'heal', label: 'Moonlight Absorb', value: 685 },
      { type: 'heavy', label: 'Crystal Light Burst!', value: 192 }
    ]
  },
  {
    id: 11, zone: 4, isBoss: false,
    boss: 'Crystal Guardian Golem', type: 'crystalgolem',
    hp: 5220, atk: 148, atbSpeed: 20.4, iceDrops: 2,
    coins: 145, gems: 2, xp: 96,
    lines: ['...Intruder...', 'Crystal cracking...', '...Protect... the Queen...'],
    intents: [
      { type: 'shield', label: 'Thick Crystal Armor', value: 880 },
      { type: 'attack', label: 'Crystal Fist', value: 148 },
      { type: 'hazard', label: 'Earthshaking Stomp', value: 3 },
      { type: 'heavy', label: 'Giant Crystal Smash!', value: 220 }
    ]
  },
  {
    id: 12, zone: 4, isBoss: true, artId: 4,
    boss: 'Frozen Snow Queen', type: 'icequeen',
    hp: 8480, atk: 162, atbSpeed: 21.8, iceDrops: 2,
    coins: 290, gems: 3, xp: 200,
    lines: ['Bow before the cold!', 'My ice crown is cracking!', 'How dare you!'],
    intents: [
      { type: 'hazard', label: 'Cursed Spear Rain', value: 3 },
      { type: 'heavy', label: 'Deadly Crystal Spear!', value: 228 },
      { type: 'shield', label: 'Snow Glass Veil', value: 1040 },
      { type: 'heal', label: 'Frost Drain', value: 960 }
    ]
  },

  // ───────── ZONE 5: Krampus Peak (×3.0 ATK/Skill, ×1.65 SPD) ─────────
  {
    id: 13, zone: 5, isBoss: false,
    boss: 'Blazing Coal Imp', type: 'coalimp',
    hp: 5880, atk: 183, atbSpeed: 22.4, iceDrops: 3,
    coins: 165, gems: 2, xp: 108,
    lines: ['Coal for naughty children!', 'My fire is dying!', 'My master will burn you!'],
    intents: [
      { type: 'attack', label: 'Flaming Coal Throw', value: 183 },
      { type: 'hazard', label: 'Ash Rain + Slow', value: 3 },
      { type: 'heavy', label: 'Furnace Blast!', value: 258 },
      { type: 'attack', label: 'Flame Claw Scratch', value: 192 }
    ]
  },
  {
    id: 14, zone: 5, isBoss: false,
    boss: 'Traitor Shadow Elf', type: 'shadowelf',
    hp: 6960, atk: 198, atbSpeed: 23.2, iceDrops: 3,
    coins: 180, gems: 2, xp: 118,
    lines: ['Santa abandoned us!', 'My shadow cloak is torn!', 'You... are truly strong...'],
    intents: [
      { type: 'attack', label: 'Shadow Twin Daggers', value: 198 },
      { type: 'shield', label: 'Hide in Shadows', value: 1140 },
      { type: 'hazard', label: 'Shadow Curse Chains', value: 3 },
      { type: 'heal', label: 'Shadow Drain', value: 960 },
      { type: 'heavy', label: 'Assassinate!', value: 279 }
    ]
  },
  {
    id: 15, zone: 5, isBoss: true, artId: 5,
    boss: 'Demon Lord Krampus', type: 'krampus',
    hp: 12180, atk: 216, atbSpeed: 24.4, iceDrops: 3,
    coins: 450, gems: 6, xp: 300,
    lines: ['Receive the gift of winter!', 'My ice armor cracked!', 'You are stronger than expected!'],
    intents: [
      { type: 'attack', label: 'Krampus Chain Lash', value: 216 },
      { type: 'hazard', label: 'Freezing Curse Rain', value: 3 },
      { type: 'shield', label: 'Demon Lord Armor', value: 1470 },
      { type: 'heavy', label: 'Winterflame Hammer!', value: 306 },
      { type: 'heal', label: 'Blizzard Drain', value: 1380 }
    ]
  }
];

export const ZONE_NAMES: Record<number, string> = {
  1: 'Gingerbread Village',
  2: 'Frozen Snowfield',
  3: 'Nutcracker Tower',
  4: 'Snow Princess Castle',
  5: 'Krampus Peak'
};

export const FINAL_STAGE_ID = 15;

export function getStage(id: number): StageDef {
  return STAGES.find(s => s.id === id) || STAGES[0];
}

export const PERKS: PerkDef[] = [
  { id: 'atk_up',  label: '⚔️ ATK +20% next stage',     apply: b => { b.playerAtk = Math.round(b.playerAtk * 1.2); } },
  { id: 'spd_up',  label: '⚡ Strike charge speed +25% next stage', apply: b => { b.playerSpd = Math.round(b.playerSpd * 1.25); } },
  { id: 'shield',  label: '🛡️ Start the stage with a 45-point shield', apply: b => { b.playerShield += 45; } }
];

// Keep stage 15 as the story ending, independent of the endgame map.
for (const r of REALMS) {
  const {zone, boss, type, artId, material, skill} = r;
  ZONE_NAMES[zone] = r.name;
  const depth = zone - 5;
  const { hp, atk, coins, xp } = realmPower(zone);
  const atbSpeed = 24.4 + Math.min(3, depth / 16);
  const own = realmPair(zone);
  for (const offset of [2, 1]) {
    const attack = Math.round(atk * (offset === 2 ? .82 : .9)), foeHp = Math.round(hp * (offset === 2 ? .48 : .56));
    const common = { zone, id: zone * 3 - offset, hp: foeHp, atk: attack, coins: Math.round(coins * .4), xp: Math.round(xp * .4), atbSpeed: atbSpeed - 2 };
    const foe = own.length ? realmFoes[own[2 - offset]] : null;
    if (foe) {
      const hit: BossIntent = { type: 'attack', label: foe.strike, value: attack }, trick: BossIntent = { type: 'hazard', label: foe.cast, value: 3 };
      const blow: BossIntent = { type: 'heavy', label: foe.heavy, value: Math.round(attack * 1.42) };
      const guard: BossIntent = { type: foe.guard.type, label: foe.guard.label, value: Math.round(foeHp * foe.guard.share) };
      STAGES.push({ ...common, isBoss: false, boss: foe.name, type: own[2 - offset], gems: 2, iceDrops: 3, lines: [...foe.lines],
        intents: offset === 2 ? [hit, trick, blow, guard] : [trick, hit, guard, blow, hit] });
      continue;
    }
    const base = getStage(r.family * 3 - offset);
    STAGES.push({ ...base, ...common,
      intents: base.intents.map(t => ({ ...t, value: t.type === 'attack' || t.type === 'heavy' ? Math.round(attack * t.value / base.atk) : t.value })) });
  }
  const ward: BossIntent = zone%2 ? {type:'shield',label:material+' Ward',value:Math.round(hp*.08)}
    : {type:'heal',label:material+' Renewal',value:Math.round(hp*.05)};
  const strike: BossIntent = {type:'attack',label:material+' Strike',value:atk};
  const trap: BossIntent = {type:'hazard',label:zone===8?'Astral Shift':material+' Seal',value:3};
  const special: BossIntent = {type:'heavy',label:skill+'!',value:Math.round(atk*1.4)};
  STAGES.push({id:zone*3, zone, isBoss:true, boss, type, artId, hp, atk, coins, xp, gems:6, atbSpeed, iceDrops:3,
    lines:['You have gone far enough!', 'My ward is breaking!', 'The path is yours.'],
    intents:r.encore ? [trap,strike,special,ward,strike] : zone%3===0 ? [strike,ward,trap,special] : [strike,trap,ward,special]});
}
