/**
 * What the DEV bot is out for (PATCH 326, owner: it wandered the map for ever). One aim per trip into the Wilds:
 * where to walk, when the trip has paid, and `undefined` = the map holds nothing more for this aim, so it goes home.
 */
import { pickSpot, type BotSpot } from './botBrain';

export const AIMS = ['boss', 'coins', 'items', 'lv1', 'lv3'] as const;
export type Aim = typeof AIMS[number];
export const AIM_NAME: Record<Aim, string> = { boss: 'BEAT THE BOSS', coins: 'COLLECT COINS', items: 'COLLECT ITEMS', lv1: 'GAIN 1 LEVEL', lv3: 'GAIN 3 LEVELS' };
/** seconds in the Wilds with nothing new (no coins, XP, loot or ground uncovered) before it gives the trip up */
export const STALL_SECS = 90;
export const ITEM_HAUL = 8;
/** it takes the guardian on only above this share of HP (it eats, or goes home to rest, at or below it) */
export const BOSS_HP = 0.6;
/** seconds out before it walks home whatever it was doing */
export const TRIP_SECS = 900;
/** What is keeping it from the guardian, in words for the thought bubble; '' = nothing. */
export function bossWait(level: number, bossLevel: number, beaten: number, hp: number): string {
  if (beaten > level) return `training to LV.${beaten}: the guardian won last time`;
  if (bossLevel < 99 && level < bossLevel - 2) return `training to LV.${bossLevel - 2} for the guardian`;
  return bossLevel < 99 && hp <= BOSS_HP ? 'too hurt for the guardian' : '';
}
export const coinHaul = (zone: number): number => 100 + 100 * zone;

export interface Haul { coins: number; items: number; level: number }
/** Why the trip can end, or '' to stay out. The boss aim ends by winning, not by counting. */
export function aimMet(aim: Aim, from: Haul, now: Haul, zone: number): string {
  if (aim === 'coins' && now.coins - from.coins >= coinHaul(zone)) return `${now.coins - from.coins} G collected`;
  if (aim === 'items' && now.items - from.items >= ITEM_HAUL) return `${now.items - from.items} items collected`;
  const up = aim === 'lv1' ? 1 : aim === 'lv3' ? 3 : 0;
  return up && now.level - from.level >= up ? `${up} level${up > 1 ? 's' : ''} gained` : '';
}

/** `canBoss` = it may take the guardian on; `door` = the next step at a locked gate. */
export interface Ground { hp: number; canBoss: boolean; door?: BotSpot; /** the gate is known and shut: its parts are all south of it, so it searches round itself */ hunt?: boolean }
const GOAL_KINDS: Record<Exclude<Aim, 'boss'>, BotSpot['kind'][]> = {
  coins: ['chest', 'monster', 'event', 'landmark'], items: ['chest', 'event', 'landmark', 'pool'], lv1: ['monster'], lv3: ['monster']
};
export function aimSpot(aim: Aim, spots: BotSpot[], g: Ground, rnd: () => number = Math.random): BotSpot | undefined {
  const pick = (list: BotSpot[]): BotSpot | undefined => list.length ? pickSpot(list, g.hp, g.canBoss, rnd) : undefined;
  const explore = spots.filter(s => s.kind === 'explore'), close = (kinds: BotSpot['kind'][], d: number): BotSpot[] => spots.filter(s => kinds.includes(s.kind) && s.d < d);
  if (aim !== 'boss') {
    const wanted = GOAL_KINDS[aim];
    // what lies right in its way is taken too
    return pick([...spots.filter(s => wanted.includes(s.kind)), ...close(['monster', 'chest'], 60).filter(s => !wanted.includes(s.kind))]) || pick(explore);
  }
  if (g.door) return g.door;
  const boss = spots.find(s => s.kind === 'boss');
  if (boss && g.canBoss && g.hp > BOSS_HP) return boss;
  // not strong enough yet: it trains on what it can find
  if (!g.canBoss) return pick(spots.filter(s => s.kind === 'monster' || s.kind === 'chest' || s.kind === 'event')) || pick(explore);
  const near = [...close(['chest', 'event', 'landmark'], 100), ...close(['monster'], 50)];
  // otherwise north, where the guardian waits
  return pick(near) || [...explore].sort((a, b) => g.hunt ? a.d - b.d : a.y - b.y)[0] || pick(spots.filter(s => s.kind === 'monster'));
}
