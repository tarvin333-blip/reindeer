import type { Difficulty } from './difficulty';
import { SUMMIT } from './tower';

export function defeatRate(mode: Difficulty, zone: number, floor = 0, pvp = false, live = false): number {
  if (live) return 2;
  if (pvp) return 5;
  if (floor) return floor > SUMMIT ? 45 : 40;
  if (mode === 'hell') return 35;
  if (mode === 'hard') return 30;
  return zone === 1 ? 12.5 : 25;
}
