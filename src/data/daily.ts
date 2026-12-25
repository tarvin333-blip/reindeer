/**
 * DAILY TASKS (PATCH 267): three small things a day, one on the board, one out in the Wilds, one in the village. They count by
 * themselves, need no accepting, and a missed day costs nothing (no streaks: the game never punishes staying away).
 */
import type { SaveState } from '../state/saveStore';
import type { QKey } from './quests';

export interface DailyTask { key: QKey; n: number; icon: string; text: string; need?: 'shop' | 'tavern' }
export const DAILY_POOL: DailyTask[][] = [
  [
    { key: 'power', n: 3, icon: '🧩', text: 'Fuse 3 Power Blocks (2x2 of one colour)' },
    { key: 'chain', n: 3, icon: '🧩', text: 'Make 3 CHAINs in your fights' },
    { key: 'pure', n: 3, icon: '🧩', text: 'Blast 3 PURE groups (3+ of the same unit)' },
    { key: 'ult', n: 3, icon: '⚡', text: 'Use your ULT 3 times' },
    { key: 'junk', n: 10, icon: '🧩', text: 'Clear 10 enemy blocks off your board' }
  ],
  [
    { key: 'win', n: 5, icon: '⚔️', text: 'Win 5 fights' },
    { key: 'wild_attack', n: 4, icon: '⚔️', text: 'Strike 4 monsters first with ATTACK' },
    { key: 'chest', n: 2, icon: '🎁', text: 'Open 2 chests in the Wilds' },
    { key: 'elite', n: 1, icon: '👑', text: 'Beat an elite or a guardian' },
    { key: 'wild_event', n: 2, icon: '🌲', text: 'Visit 2 encounters marked ? in the Wilds' }
  ],
  [
    { key: 'sell', n: 5, icon: '💰', need: 'shop', text: 'Sell 5 materials in the Item Shop' },
    { key: 'buy', n: 2, icon: '💰', need: 'shop', text: 'Buy 2 things in the Item Shop' },
    { key: 'bag', n: 1, icon: '🎒', text: 'Use 1 item from your bag' },
    { key: 'gift', n: 1, icon: '❤️', need: 'tavern', text: 'Give a unit a gift in the Tavern (BOND)' },
    { key: 'cook', n: 1, icon: '🍲', need: 'tavern', text: 'Cook a meal in the Tavern (COOK)' }
  ]
];
export const DAILY_LEVEL = 3;
export const DAILY_BONUS = { gems: 2, stones: 3 };
export const dailyCoins = (level: number): number => Math.min(500, 80 + 15 * level);
export const today = (): string => new Date().toISOString().slice(0, 10);

export function tasksOf(day: string): DailyTask[] {
  const n = Math.floor(Date.parse(day) / 864e5);
  return DAILY_POOL.map((g, i) => g[(n * (i + 1) + i) % g.length]);
}
type Dailies = Pick<SaveState, 'facilities' | 'daily' | 'qc' | 'level' | 'coins' | 'gems' | 'loot'>;
/** Today's record; a new day starts from the counters as they stand now. A clock turned back changes nothing. */
export function dailyOf(s: Dailies, day = today()): NonNullable<SaveState['daily']> {
  if (!s.daily || s.daily.d < day) {
    // a task in a building that is still locked gives way to one that can be done; the choice is kept for the whole day
    const t = tasksOf(day).map((x, i) => { const g = DAILY_POOL[i], can = (y: DailyTask): boolean => !y.need || (s.facilities?.[y.need] || 0) > 0; return g.indexOf(can(x) ? x : g.find(can)!); });
    s.daily = { d: day, t, b: t.map((k, i) => s.qc?.[DAILY_POOL[i][k].key] || 0), got: [] };
  }
  return s.daily;
}
export function dailyList(s: Dailies, day = today()): (DailyTask & { have: number; got: boolean })[] {
  const d = dailyOf(s, day);
  return d.t.map((k, i) => DAILY_POOL[i][k]).map((t, i) => ({ ...t, have: Math.max(0, Math.min(t.n, (s.qc?.[t.key] || 0) - d.b[i])), got: d.got.includes(i) }));
}
export const dailyOpen = (s: Dailies): boolean => (s.level || 1) >= DAILY_LEVEL;
export const dailyReady = (s: Dailies, day = today()): number => dailyOpen(s) ? dailyList(s, day).filter(t => !t.got && t.have >= t.n).length : 0;
/** Pays task i. The third one of the day brings the bonus. Null = nothing to claim. */
export function claimDaily(s: Dailies, i: number, day = today()): { coins: number; bonus: boolean } | null {
  const t = dailyList(s, day)[i];
  if (!dailyOpen(s) || !t || t.got || t.have < t.n) return null;
  const d = dailyOf(s, day), coins = dailyCoins(s.level || 1);
  d.got.push(i);
  s.coins += coins;
  const bonus = d.got.length === 3;
  if (bonus) { s.gems += DAILY_BONUS.gems; (s.loot ??= {}).enh_stone = (s.loot.enh_stone || 0) + DAILY_BONUS.stones; }
  return { coins, bonus };
}
