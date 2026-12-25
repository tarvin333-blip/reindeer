/** Two-player boss raid rules (PATCH 231). Pure data and maths, so they can be tested without a browser. */
import { stageForDifficulty, type Difficulty } from './difficulty';
import { getStage, type StageDef } from './itemsAndStages';
import { ZONE_COUNT } from './realms';

/** Two heroes hit the same boss, so it has more than twice the HP of the solo fight. */
export const RAID_HP = 2.4;
/** One clear of this many blocks of a colour sends help to the partner. */
export const HELP_MIN = 6;
/** Paid wins per day; later wins pay a quarter and no items. */
export const RAID_DAILY = 3;
export const RALLY_MULT = 1.3;
/** HP share a fallen hero wakes up with. */
export const WAKE_HP = 0.4;

export type HelpColor = 'crimson' | 'frost' | 'emerald' | 'gold';
export const HELP: Record<HelpColor, { icon: string; color: string; name: string; what: string }> = {
  crimson: { icon: '⚔️', color: 'RED', name: 'RALLY', what: 'partner hits 30% harder' },
  frost: { icon: '❄️', color: 'BLUE', name: 'SLOW', what: 'the boss slows for both' },
  emerald: { icon: '❤️', color: 'GREEN', name: 'HEAL', what: 'partner heals' },
  gold: { icon: '🛡️', color: 'GOLD', name: 'GUARD', what: 'partner gets a shield' }
};
export const isHelpColor = (g: unknown): g is HelpColor => typeof g === 'string' && Object.prototype.hasOwnProperty.call(HELP, g);

/** Seconds (red, blue) or a share of the partner's max HP (green, gold). Bigger clears help more. */
export function helpAmount(g: HelpColor, count: number): number {
  const extra = Math.max(0, Math.min(12, Math.floor(count) - HELP_MIN));
  return g === 'crimson' ? 8 + extra : g === 'frost' ? 5 + extra * 0.5 : 0.08 + extra * 0.01;
}

/** TEAM LOCK (PATCH 273): the boss braces for a crushing blow. Both heroes break their own colour in time, or both are hit. */
export const LOCK = { first: 24, every: 38, time: 16, blow: 4, smash: 0.22, stun: 3 };
/** How many blocks of my colour: what lies on my board already counts as a promise, a Crash Orb comes for free. */
export const lockNeed = (onBoard: number): number => Math.max(3, Math.min(6, Math.floor(onBoard) || 0));
/** Both ULTs inside this many seconds = DUO FINISH, an extra blow from each hero. */
export const DUO = { window: 12, blow: 6, gift: 15 };

/** Blocks the partner has to break to wake me: every fall costs more. */
export const wakeNeed = (falls: number): number => Math.min(30, 12 + 6 * Math.max(0, falls - 1));

/** Both sides count their own damage; the boss both see is the sum. No referee is needed. */
export const sharedHp = (max: number, mine: number, theirs: number): number => Math.max(0, Math.min(max, Math.round(max - mine - theirs)));

export const raidZone = (z: unknown): number => Math.max(1, Math.min(ZONE_COUNT, Math.floor(Number(z)) || 1));

export function raidStage(zone: number, diff: Difficulty): StageDef {
  const s = stageForDifficulty(getStage(raidZone(zone) * 3), diff);
  return { ...s, hp: Math.round(s.hp * RAID_HP) };
}

interface Progress {
  stars: Record<number, number>;
  hardUnlocked?: boolean;
  hardCleared?: Record<number, boolean>;
  hellCleared?: Record<number, boolean>;
}
const cleared = (s: Progress, z: number, d: Difficulty): boolean =>
  d === 'hell' ? !!s.hellCleared?.[z] : d === 'hard' ? !!s.hardCleared?.[z] : (s.stars[z * 3] || 0) > 0;
/** The same gate rules as the World Map. */
export function raidOpen(s: Progress, z: number, d: Difficulty): boolean {
  if (z < 1 || z > ZONE_COUNT || (d !== 'normal' && !s.hardUnlocked)) return false;
  if (d === 'hell' && !s.hardCleared?.[z]) return false;
  return z === 1 || cleared(s, z - 1, d);
}
/** Anyone may help a friend with any boss, but nobody is paid for a boss they could not reach alone. */
export function raidPay(s: Progress, zone: number, diff: Difficulty): { zone: number; diff: Difficulty } {
  if (raidOpen(s, zone, diff)) return { zone, diff };
  let z = 1;
  while (z < zone && raidOpen(s, z + 1, 'normal')) z++;
  return { zone: z, diff: 'normal' };
}
