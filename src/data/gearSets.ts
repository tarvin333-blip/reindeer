/**
 * Gear sets + block-colour bonuses (PATCH 109, user design).
 *
 * - Every piece of gear has a block colour (explicit for set pieces, derived from its stats otherwise).
 * - Rare+ pieces add a small behavioural COLOUR BONUS when blocks of that colour break.
 * - A set = head + outfit + weapon. 2 pieces = set passive, 3 pieces = set SKILL that fires when
 *   6+ blocks of the set colour break in ONE clear (15 s cooldown).
 * - Set weapons come in one variant per class and can only be equipped by that class; drops
 *   lean towards the hero's own class (gear.ts), the others are for selling / the future market.
 *
 * Pure data: no runtime imports, so itemsAndStages.ts can build the items from it.
 */
import type { EquipSlot, ItemDef, Rarity } from './itemsAndStages';

export type GearColor = 'crimson' | 'frost' | 'emerald' | 'gold';
export type SetClass = 'striker' | 'vanguard' | 'frost' | 'cleric' | 'archer' | 'scythe';

export const GEAR_COLOR_HEX: Record<GearColor, string> = { crimson: '#d0473f', frost: '#3f8fd0', emerald: '#3fa860', gold: '#d8a630' };
export const GEAR_COLOR_NAME: Record<GearColor, string> = { crimson: 'RED', frost: 'BLUE', emerald: 'GREEN', gold: 'GOLD' };

/** Colour bonus per rare+ piece (scaled by rarity: rare 1, epic 1.5, legendary 2). */
export const COLOR_BONUS_TEXT: Record<GearColor, string> = {
  crimson: 'Red blocks charge your STRIKE {v}% faster',
  frost: 'Blue clears of 3+: {v}% chance to CHILL the enemy 2s',
  emerald: 'Each green block heals {v}% max HP',
  gold: 'Each gold block gives a shield of {v}% max HP'
};
/** base value per piece at rarity factor 1 */
export const COLOR_BONUS_BASE: Record<GearColor, number> = { crimson: 8, frost: 10, emerald: 0.25, gold: 0.35 };
export const RARITY_FACTOR: Record<Rarity, number> = { common: 0, rare: 1, epic: 1.5, legendary: 2 };

export interface GearSetDef {
  id: string;
  name: string;
  color: GearColor;
  rarity: Rarity;
  zone: number; // first Wilds zone where it drops
  cursed?: boolean;
  /** Stats of the deeper sets, on top of the rarity (Zones 6-10). Not for CRIT, which has a ceiling. */
  power?: number;
  head: string; // piece names
  outfit: string;
  weapon: string; // weapon name prefix ("Gingerbread" → "Gingerbread Blade")
  looks: { head: string; outfit: string };
  /** 2-piece passive (behavioural) */
  p2: { kind: SetP2; text: string };
  /** 3-piece skill */
  p3: { name: string; text: string; kind: SetP3 };
}

export type SetP2 = 'startShield' | 'chillLonger' | 'redCrit' | 'greenRegen' | 'orbLuck' | 'frozenVuln' | 'bloodPact'
  | 'embers' | 'sugarRush' | 'fallingStar' | 'rewind' | 'veil';
export type SetP3 = 'cookieWall' | 'hollyBloom' | 'avalanche' | 'cannonVolley' | 'wishingStar' | 'queensPrison' | 'bloodFeast'
  | 'eruption' | 'sugarStorm' | 'starfall' | 'lastBell' | 'spiritClaws';

export function countGearSets(items: ItemDef[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const it of items) if (it.set) counts[it.set] = (counts[it.set] || 0) + 1;
  return counts;
}

export const SET_MIN_CLEAR = 6;
export const SET_COOLDOWN = 15; // s

/** Numbers of the Zone 6-10 passives, shared with combat.ts. */
export const EMBER_PCT = 12, EMBER_S = 4, REWIND_PCT = 12, VEIL_S = 15;

export const GEAR_SETS: Record<string, GearSetDef> = {
  ginger: {
    id: 'ginger', name: 'Gingerbread Guard', color: 'gold', rarity: 'rare', zone: 1,
    head: 'Gingerbread Helm', outfit: 'Gingerbread Plate', weapon: 'Gingerbread',
    looks: { head: 'head_helm', outfit: 'outfit_vanguard' },
    p2: { kind: 'startShield', text: 'Start every battle with a shield of 10% max HP' },
    p3: { kind: 'cookieWall', name: 'Cookie Fortress', text: 'Shield 20% max HP' }
  },
  holly: {
    id: 'holly', name: 'Holly Warden', color: 'emerald', rarity: 'rare', zone: 1,
    head: 'Holly Wreath Hood', outfit: 'Holly Warden Cloak', weapon: 'Holly',
    looks: { head: 'head_elfcap', outfit: 'outfit_archer' },
    p2: { kind: 'greenRegen', text: 'Heal 1% max HP every 3 s' },
    p3: { kind: 'hollyBloom', name: 'Holly Bloom', text: 'Heal 15% max HP and remove junk effects' }
  },
  snowking: {
    id: 'snowking', name: "Snow King's Regalia", color: 'frost', rarity: 'epic', zone: 2,
    head: 'Snow King Crown', outfit: 'Snow King Mantle', weapon: 'Snow King',
    looks: { head: 'head_crown', outfit: 'outfit_frost' },
    p2: { kind: 'chillLonger', text: 'Your CHILL lasts 50% longer' },
    p3: { kind: 'avalanche', name: 'Avalanche', text: 'Hit for 150% ATK and FREEZE the enemy 2.5 s' }
  },
  nutcracker: {
    id: 'nutcracker', name: 'Marshal Nutcracker', color: 'crimson', rarity: 'epic', zone: 3,
    head: 'Marshal Shako', outfit: 'Marshal Uniform', weapon: 'Marshal',
    looks: { head: 'head_beanie', outfit: 'outfit_striker' },
    p2: { kind: 'redCrit', text: 'Red clears of 4+ make your next strike a sure CRIT' },
    p3: { kind: 'cannonVolley', name: 'Cannon Volley', text: '3 cannon shots of 70% ATK' }
  },
  star: {
    id: 'star', name: 'Star Festival', color: 'gold', rarity: 'legendary', zone: 4,
    head: 'North Star Circlet', outfit: 'Star Festival Robe', weapon: 'Starlit',
    looks: { head: 'head_antler', outfit: 'outfit_yukata' },
    p2: { kind: 'orbLuck', text: 'Crash Orbs come 25% more often' },
    p3: { kind: 'wishingStar', name: 'Wishing Star', text: 'Heal 10% max HP and fill the ULT gauge +20%' }
  },
  queen: {
    id: 'queen', name: 'Frozen Queen', color: 'frost', rarity: 'legendary', zone: 4,
    head: 'Frozen Queen Tiara', outfit: 'Frozen Queen Gown', weapon: 'Frozen Queen',
    looks: { head: 'head_wizard', outfit: 'outfit_cleric' },
    p2: { kind: 'frozenVuln', text: 'Chilled / frozen enemies take 20% more damage' },
    p3: { kind: 'queensPrison', name: "Queen's Prison", text: 'Hit for 200% MAG and FREEZE the enemy 4 s' }
  },
  krampus: {
    id: 'krampus', name: "Krampus' Pact", color: 'crimson', rarity: 'legendary', zone: 5, cursed: true,
    head: 'Krampus Horns', outfit: 'Krampus Hide', weapon: 'Krampus',
    looks: { head: 'head_frostantler', outfit: 'outfit_reaper' },
    p2: { kind: 'bloodPact', text: 'CURSED: max HP -25%, but ATK and MAG +30%' },
    p3: { kind: 'bloodFeast', name: 'Blood Feast', text: 'Pay 8% of your HP: hit for 300% ATK' }
  },
  // PATCH 252: one set per zone beyond the story
  caldera: {
    id: 'caldera', name: 'Caldera Smith', color: 'crimson', rarity: 'legendary', zone: 6, power: 1.12,
    head: 'Caldera Helm', outfit: 'Caldera Plate', weapon: 'Caldera',
    looks: { head: 'head_helm', outfit: 'outfit_vanguard' },
    p2: { kind: 'embers', text: `Your strikes set the enemy on fire: ${EMBER_PCT}% ATK every second for ${EMBER_S} s` },
    p3: { kind: 'eruption', name: 'Eruption', text: 'Hit for 260% ATK and burn the enemy for 8 s' }
  },
  sugar: {
    id: 'sugar', name: 'Sugar Rush', color: 'emerald', rarity: 'legendary', zone: 7, power: 1.2,
    head: 'Peppermint Bonnet', outfit: 'Confectioner Coat', weapon: 'Peppermint',
    looks: { head: 'head_elfcap', outfit: 'outfit_cleric' },
    p2: { kind: 'sugarRush', text: 'Green clears of 4+ give HASTE for 5 s' },
    p3: { kind: 'sugarStorm', name: 'Sugar Storm', text: 'Heal 15% max HP, HASTE 8 s, ULT gauge +15%' }
  },
  astral: {
    id: 'astral', name: 'Starless Deep', color: 'frost', rarity: 'legendary', zone: 8, power: 1.28,
    head: 'Nebula Hood', outfit: 'Nebula Cloak', weapon: 'Nebula',
    looks: { head: 'head_wizard', outfit: 'outfit_reaper' },
    p2: { kind: 'fallingStar', text: 'Every CHAIN step drops a star on the enemy: 60% MAG' },
    p3: { kind: 'starfall', name: 'Starfall', text: '5 falling stars of 55% MAG' }
  },
  clockwork: {
    id: 'clockwork', name: 'Clockwork Hour', color: 'gold', rarity: 'legendary', zone: 9, power: 1.36,
    head: 'Clockmaker Hat', outfit: 'Clockmaker Coat', weapon: 'Clockwork',
    looks: { head: 'head_crown', outfit: 'outfit_apron' },
    p2: { kind: 'rewind', text: `Each strike turns the enemy's clock back ${REWIND_PCT}%` },
    p3: { kind: 'lastBell', name: 'Last Bell', text: "Shield 20% max HP and the enemy's turn starts over" }
  },
  aurora: {
    id: 'aurora', name: 'Aurora Shrine', color: 'emerald', rarity: 'legendary', zone: 10, power: 1.45,
    head: 'Spirit Fox Tiara', outfit: 'Shrine Robe', weapon: 'Aurora',
    looks: { head: 'head_frostantler', outfit: 'outfit_yukata' },
    p2: { kind: 'veil', text: `A veil of light halves one hit every ${VEIL_S} s` },
    p3: { kind: 'spiritClaws', name: 'Spirit Claws', text: '3 claws of 85% ATK or MAG (the higher one), heal 10% max HP' }
  }
};

const SET_CLASSES: SetClass[] = ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'];
const WEAPON_KIND: Record<SetClass, { noun: string; look: string; base: Partial<ItemDef> }> = {
  striker: { noun: 'Blade', look: 'wpn_sword', base: { hp: 4, atk: 12, def: 1, mag: 1, crit: 8, spd: 2 } },
  vanguard: { noun: 'Shield', look: 'wpn_hammer', base: { hp: 18, atk: 10, def: 5, mag: 0, crit: 5, spd: 0 } },
  frost: { noun: 'Staff', look: 'wpn_icestaff', base: { hp: 4, atk: 6, def: 1, mag: 14, crit: 8, spd: 1 } },
  cleric: { noun: 'Bell', look: 'wpn_bellwand', base: { hp: 14, atk: 5, def: 2, mag: 12, crit: 5, spd: 2 } },
  archer: { noun: 'Bow', look: 'wpn_bow', base: { hp: 4, atk: 11, def: 1, mag: 0, crit: 10, spd: 3 } },
  scythe: { noun: 'Scythe', look: 'wpn_scythe', base: { hp: 4, atk: 12, def: 1, mag: 8, crit: 9, spd: 2 } }
};
const ARMOR_BASE: Record<'head' | 'outfit', Partial<ItemDef>> = {
  head: { hp: 22, atk: 4, def: 4, mag: 4, crit: 5, spd: 1 },
  outfit: { hp: 38, atk: 5, def: 6, mag: 5, crit: 4, spd: 1 }
};
const COLOR_BIAS: Record<GearColor, Partial<Record<'hp' | 'atk' | 'def' | 'mag' | 'crit', number>>> = {
  crimson: { atk: 1.4, crit: 1.3 },
  frost: { mag: 1.5 },
  emerald: { hp: 1.4 },
  gold: { def: 1.5, hp: 1.15 }
};
const TIER_MULT: Record<Rarity, number> = { common: 1, rare: 1.5, epic: 2.3, legendary: 3.3 };

function statsOf(base: Partial<ItemDef>, set: GearSetDef): Pick<ItemDef, 'hp' | 'atk' | 'def' | 'mag' | 'crit' | 'spd'> {
  const m = TIER_MULT[set.rarity] * (set.cursed ? 1.1 : 1) * (set.power || 1);
  const b = COLOR_BIAS[set.color];
  const f = (k: 'hp' | 'atk' | 'def' | 'mag' | 'crit') => Math.round((base[k] || 0) * m * (b[k] || 1));
  return { hp: f('hp'), atk: f('atk'), def: f('def'), mag: f('mag'), crit: Math.round(f('crit') / (set.power || 1)), spd: Math.round((base.spd || 0) * Math.min(2, m * 0.8)) };
}

/** Builds every set piece as an ItemDef (head, outfit and one weapon per class). */
export function buildSetItems(): Record<string, ItemDef> {
  const out: Record<string, ItemDef> = {};
  for (const s of Object.values(GEAR_SETS)) {
    for (const slot of ['head', 'outfit'] as const) {
      const id = `set_${s.id}_${slot}`;
      out[id] = {
        id, slot: slot as EquipSlot, name: s[slot], ...statsOf(ARMOR_BASE[slot], s),
        rarity: s.rarity, look: s.looks[slot], dropZone: s.zone, color: s.color, set: s.id
      };
    }
    for (const c of SET_CLASSES) {
      const k = WEAPON_KIND[c];
      const id = `set_${s.id}_wpn_${c}`;
      out[id] = {
        id, slot: 'weapon', name: `${s.weapon} ${k.noun}`, ...statsOf(k.base, s),
        rarity: s.rarity, look: k.look, dropZone: s.zone, color: s.color, set: s.id, classes: [c]
      };
    }
  }
  return out;
}

/** Colour of any item: explicit, else from its strongest stat. */
export function colorOfItem(it: ItemDef | undefined): GearColor {
  if (!it) return 'gold';
  if (it.color) return it.color;
  const score: Record<GearColor, number> = {
    crimson: it.atk + it.crit * 0.8,
    frost: it.mag * 1.1,
    emerald: it.hp * 0.25,
    gold: it.def * 1.4 + it.hp * 0.08
  };
  return (Object.keys(score) as GearColor[]).reduce((a, c) => (score[c] > score[a] ? c : a), 'crimson');
}

export function colorBonusValue(color: GearColor, rarity: Rarity): number {
  return Math.round(COLOR_BONUS_BASE[color] * RARITY_FACTOR[rarity] * 100) / 100;
}

export function colorBonusText(it: ItemDef): string | null {
  const r = it.rarity || 'common';
  if (RARITY_FACTOR[r] <= 0) return null;
  const c = colorOfItem(it);
  return COLOR_BONUS_TEXT[c].replace('{v}', String(colorBonusValue(c, r)));
}
