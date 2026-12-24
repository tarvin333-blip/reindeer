import type { MonsterHazard } from './monsterHazards';

/**
 * Monsters of the five zones beyond the story (PATCH 252). Until then Zones 6-10 borrowed the pairs of Zones 1-5.
 * Each has its own art (minions-64.png, rows 15-24), moves, board trick, way of walking and material.
 * The words of a move's name choose its drawn hit (KINDS in graphics/bossFx.ts).
 */
export type Gait = 'hop' | 'dash' | 'float' | 'tick' | 'burrow';
export interface RealmFoe {
  zone: number;
  name: string;
  lines: [string, string, string];
  strike: string;
  heavy: string;
  cast: string;
  /** Third move: a shield or a heal worth this share of its own HP. */
  guard: { type: 'shield' | 'heal'; label: string; share: number };
  reach: number;
  pace: number;
  gait: Gait;
  hazard: MonsterHazard;
  loot: { name: string; icon: string; price: number };
}

export const realmFoes = {
  // ───── 6 Magma Hollow ─────
  magmacrab: {
    zone: 6, name: 'Magma Crab', lines: ['Snip, snap, sizzle!', 'My shell is splitting!', 'Too hot... to handle...'],
    strike: 'Flame Claw Snap', heavy: 'Flame Claw Crush!', cast: 'Molten Spill',
    guard: { type: 'shield', label: 'Obsidian Shell', share: 0.14 },
    reach: 58, pace: 32, gait: 'hop',
    hazard: { regular: 'bomb', moves: [{ op: 'drop', kind: 'ingot', n: 2, aim: 'center' }, { op: 'squeeze', where: 'edge', turns: 2 }] },
    loot: { name: 'Magma Shell', icon: '🪨', price: 56 }
  },
  forgemole: {
    zone: 6, name: 'Forge Mole', lines: ['This tunnel is mine!', 'You dented my helmet!', 'Back underground...'],
    strike: 'Rock Pick Swing', heavy: 'Stone Breaker!', cast: 'Tunnel Upheaval',
    guard: { type: 'heal', label: 'Miner\'s Lunch', share: 0.1 },
    reach: 48, pace: 46, gait: 'burrow',
    hazard: { regular: 'armor', moves: [{ op: 'rowBottom', kind: 'armor' }, { op: 'drop', kind: 'ingot', n: 1, aim: 'tall' }] },
    loot: { name: 'Fire Opal', icon: '💎', price: 62 }
  },
  // ───── 7 Candy Cottage ─────
  cupcake: {
    zone: 7, name: 'Crumb Cupcake', lines: ['I bite back!', 'My frosting!', 'Crumbs... only crumbs...'],
    strike: 'Sugar Bite', heavy: 'Sugar Crunch Bite!', cast: 'Frosting Splash',
    guard: { type: 'heal', label: 'Second Helping', share: 0.12 },
    reach: 70, pace: 38, gait: 'hop',
    hazard: { regular: 'ice', moves: [{ op: 'drop', kind: 'mould', n: 3, aim: 'random' }, { op: 'curse', n: 2 }] },
    loot: { name: 'Gummy Cube', icon: '🍬', price: 64 }
  },
  gummybear: {
    zone: 7, name: 'Gummy Bear', lines: ['Bear hug? Bear SLAM!', 'I am all wobbly!', 'I melt...'],
    strike: 'Lollipop Candy Mace', heavy: 'Candy Hammer Drop!', cast: 'Sticky Ceiling',
    guard: { type: 'shield', label: 'Gelatin Bounce', share: 0.16 },
    reach: 64, pace: 34, gait: 'hop',
    hazard: { regular: 'ice', moves: [{ op: 'rowTop', kind: 'ice', gaps: 3 }, { op: 'drop', kind: 'mould', n: 2, aim: 'tall' }] },
    loot: { name: 'Frosted Cherry', icon: '🍒', price: 70 }
  },
  // ───── 8 Starless Deep ─────
  starjelly: {
    zone: 8, name: 'Star Jelly', lines: ['Blub... blink...', 'My light is fading!', 'Back to the dark...'],
    strike: 'Astral Sting', heavy: 'Nova Pulse!', cast: 'Falling Sky',
    guard: { type: 'heal', label: 'Drink Starlight', share: 0.12 },
    reach: 84, pace: 29, gait: 'float',
    hazard: { regular: 'bomb', moves: [{ op: 'curse', n: 3 }, { op: 'drop', kind: 'meteor', n: 1, aim: 'tall' }] },
    loot: { name: 'Jar of Starlight', icon: '✨', price: 74 }
  },
  eclipsecat: {
    zone: 8, name: 'Eclipse Cat', lines: ['Mrrow... you blinked.', 'My whiskers!', 'Eight lives left...'],
    strike: 'Moon Scratch', heavy: 'Shadow Pounce!', cast: 'Lights Out',
    guard: { type: 'shield', label: 'Fade to Black', share: 0.13 },
    reach: 90, pace: 44, gait: 'dash',
    hazard: { regular: 'bomb', moves: [{ op: 'squeeze', where: 'random', turns: 2 }, { op: 'drop', kind: 'meteor', n: 1, aim: 'center' }] },
    loot: { name: 'Eclipse Pendant', icon: '🌙', price: 82 }
  },
  // ───── 9 Clockwork Yard ─────
  cuckooclock: {
    zone: 9, name: 'Cuckoo Clock', lines: ['You are LATE!', 'My springs are loose!', 'Time... is up...'],
    strike: 'Cuckoo Feather Shot', heavy: 'Midnight Cannon!', cast: 'Gear Delivery',
    guard: { type: 'heal', label: 'Turn Back Time', share: 0.13 },
    reach: 74, pace: 46, gait: 'tick',
    hazard: { regular: 'armor', moves: [{ op: 'drop', kind: 'gear', n: 2, aim: 'center' }, { op: 'drop', kind: 'bomb', n: 3, aim: 'random' }] },
    loot: { name: 'Cuckoo Spring', icon: '⚙️', price: 84 }
  },
  brassbeetle: {
    zone: 9, name: 'Brass Beetle', lines: ['Bzzt. Target found.', 'Bzzt! Hull breach!', 'Bzz... wind me up...'],
    strike: 'Horn Thrust', heavy: 'Brass Horn Charge!', cast: 'Plate Lift',
    guard: { type: 'shield', label: 'Wing Case Lock', share: 0.17 },
    reach: 80, pace: 42, gait: 'dash',
    hazard: { regular: 'armor', moves: [{ op: 'rowBottom', kind: 'armor' }, { op: 'drop', kind: 'gear', n: 2, aim: 'tall' }] },
    loot: { name: 'Wind-up Key', icon: '🔑', price: 94 }
  },
  // ───── 10 Aurora Shrine ─────
  shrinefox: {
    zone: 10, name: 'Shrine Fox', lines: ['The shrine is closed.', 'My tails are burning!', 'You may pass... for now.'],
    strike: 'Aurora Fang', heavy: 'Aurora Beam!', cast: 'Fox Lights',
    guard: { type: 'heal', label: 'Shrine Blessing', share: 0.13 },
    reach: 94, pace: 46, gait: 'dash',
    hazard: { regular: 'ice', moves: [{ op: 'drop', kind: 'lantern', n: 1, aim: 'short' }, { op: 'curse', n: 3 }] },
    loot: { name: 'Aurora Orb', icon: '🔮', price: 96 }
  },
  lanternghost: {
    zone: 10, name: 'Lantern Ghost', lines: ['Boo! Did I light up?', 'Who blew on me?!', 'Lights... out...'],
    strike: 'Lantern Flame', heavy: 'Burning Paper Seal!', cast: 'Haunted Festival',
    guard: { type: 'shield', label: 'Paper Charm', share: 0.15 },
    reach: 98, pace: 33, gait: 'float',
    hazard: { regular: 'ice', moves: [{ op: 'drop', kind: 'lantern', n: 2, aim: 'random' }, { op: 'drop', kind: 'vineroot', n: 1, aim: 'center' }] },
    loot: { name: 'Shrine Charm', icon: '📜', price: 106 }
  }
} satisfies Record<string, RealmFoe>;

export type RealmKind = keyof typeof realmFoes;
/** Row order in minions-64.png after the first fifteen. */
export const realmKinds = Object.keys(realmFoes) as RealmKind[];
export function realmFoe(type: string): RealmFoe | undefined {
  return Object.prototype.hasOwnProperty.call(realmFoes, type) ? realmFoes[type as RealmKind] : undefined;
}
export const realmPair = (zone: number): RealmKind[] => realmKinds.filter(k => realmFoes[k].zone === zone);
/** Save id of a monster's material: the first one of a zone keeps the id of the old shard. */
export const realmLoot = (kind: RealmKind): string => {
  const z = realmFoes[kind].zone;
  return realmPair(z)[0] === kind ? `realm_${z}` : `realm_${z}_b`;
};

/** Guardians of Zones 6-10: a real climb after Krampus (12180 HP, 216 ATK). */
export const REALM_POWER: Record<number, { hp: number; atk: number; coins: number; xp: number }> = {
  6: { hp: 14000, atk: 232, coins: 470, xp: 330 },
  7: { hp: 16200, atk: 250, coins: 530, xp: 400 },
  8: { hp: 18900, atk: 270, coins: 600, xp: 480 },
  9: { hp: 22000, atk: 292, coins: 680, xp: 570 },
  10: { hp: 25500, atk: 315, coins: 770, xp: 680 }
};
export function realmPower(zone: number): { hp: number; atk: number; coins: number; xp: number } {
  const p = REALM_POWER[zone];
  if (p) return p;
  const last = REALM_POWER[10], d = zone - 10;
  return { hp: last.hp + 540 * d, atk: last.atk + Math.round(12 * Math.sqrt(d)), coins: last.coins + 14 * d, xp: last.xp + 12 * d };
}
