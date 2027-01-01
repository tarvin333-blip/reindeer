/**
 * The small skill trees of the Ice Mage's two high classes (PATCH 345, plan approved by the owner).
 * Their points are their own pile (not SP), each path spends its own, nodes open from top to bottom,
 * three levels each. Pure numbers and texts; battle/highClass.ts and combat.ts play them.
 */
import type { HighClass } from './highClass';

export const NODE_MAX = 3;
export interface HighNode {
  id: string; name: string; icon: string;
  /** colour and number of blocks that fire it; none = always on */
  color?: 'crimson' | 'frost' | 'emerald' | 'gold'; need?: number;
  /** one line per level */
  levels: [string, string, string];
}
export const HIGH_TREE: Record<HighClass, HighNode[]> = {
  witch: [
    { id: 'hw_breath', name: "Witch's Breath", icon: '❄️', color: 'crimson', need: 8, levels: ['Freeze for 2s.', 'Freeze for 2.5s.', 'Freeze for 3s.'] },
    { id: 'hw_brittle', name: 'Brittle Ice', icon: '🧊', levels: ['Every clear on frozen ice: +1 crack.', '...and each crack hits 15% harder.', '...and the ice holds 12 cracks.'] },
    { id: 'hw_nail', name: 'Ice Nail', icon: '❄️', color: 'frost', need: 7, levels: ['+2 cracks at once. Not frozen: hit and chill.', '+3 cracks at once. Not frozen: hit and chill.', '+4 cracks at once. Not frozen: hit and chill.'] },
    { id: 'hw_black', name: 'Black Winter', icon: '🌨️', levels: ['After a shatter, 20% of the cracks stay.', 'After a shatter, 30% of the cracks stay.', 'After a shatter, 40% of the cracks stay.'] }
  ],
  sage: [
    { id: 'hs_sky', name: 'Wide Sky', icon: '✨', levels: ['The light stays 20s before it moves.', '...and it picks your fullest row.', '...and TWO rows are lit.'] },
    { id: 'hs_star', name: 'Starfall', icon: '⭐', color: 'gold', need: 8, levels: ['Hit for 50% MAG per block in the light.', 'Hit for 70% MAG per block in the light.', 'Hit for 90% MAG per block in the light.'] },
    { id: 'hs_veil', name: 'Aurora Veil', icon: '🛡️', color: 'emerald', need: 8, levels: ['Shield: 2% max HP per block in the light.', 'Shield: 2.5% max HP per block in the light.', 'Shield: 3% max HP per block in the light.'] },
    { id: 'hs_orb', name: 'Starlit Orb', icon: '🔮', levels: ['16 lit blocks broken: a Crash Orb comes next.', '13 lit blocks broken: a Crash Orb comes next.', '10 lit blocks broken: a Crash Orb comes next.'] }
  ]
};
export type NodeLevels = Record<string, number>;
const at = (a: readonly number[], lv: number): number => (lv > 0 ? a[Math.min(NODE_MAX, lv) - 1] : 0);

/** 2 points at LV.20, then one every two levels; a full path (12) is reached at LV.40. */
export const formPoints = (level: number): number => (level < 20 ? 0 : 2 + Math.floor((level - 20) / 2));
export const spentOn = (path: HighClass, s: NodeLevels | undefined): number => HIGH_TREE[path].reduce((sum, n) => sum + Math.min(NODE_MAX, s?.[n.id] || 0), 0);
export const freePoints = (path: HighClass, level: number, s: NodeLevels | undefined): number => Math.max(0, formPoints(level) - spentOn(path, s));
/** Why the next level cannot be learned, or '' when it can. */
export function nodeLock(path: HighClass, id: string, level: number, s: NodeLevels | undefined): string {
  const list = HIGH_TREE[path], i = list.findIndex(n => n.id === id);
  if (i < 0) return 'Unknown skill.';
  if ((s?.[id] || 0) >= NODE_MAX) return 'Mastered.';
  if (i > 0 && !(s?.[list[i - 1].id] || 0)) return `Learn ${list[i - 1].name} first.`;
  if (freePoints(path, level, s) < 1) return `No points. Next one at LV.${level < 20 ? 20 : level + 2 - (level % 2)}.`;
  return '';
}
/** Drops what a save should not hold: unknown nodes, odd numbers, a node without the one above it. */
export function fixNodes(raw: unknown, level: number): NodeLevels {
  const src = (raw && typeof raw === 'object' ? raw : {}) as NodeLevels, out: NodeLevels = {};
  for (const path of ['witch', 'sage'] as const) {
    let left = formPoints(level), open = true;
    for (const n of HIGH_TREE[path]) {
      const lv: number = open ? Math.max(0, Math.min(NODE_MAX, left, Math.floor(Number(src[n.id]) || 0))) : 0;
      if (lv) out[n.id] = lv;
      left -= lv; open = lv > 0;
    }
  }
  return out;
}

// ── what the levels are worth ──
export const breathSecs = (lv: number): number => at([2, 2.5, 3], lv);
export const nailCracks = (lv: number): number => at([2, 3, 4], lv);
/** power of a nail that finds nothing frozen, as a share of MAG */
export const NAIL_POWER = 1.2;
export const brittleBonus = (lv: number): number => (lv > 0 ? 1 : 0);
export const brittleMult = (lv: number): number => (lv >= 2 ? 1.15 : 1);
export const crackCap = (brittle: number): number => (brittle >= 3 ? 12 : 10);
export const keptCracks = (n: number, black: number): number => Math.floor(n * at([0.2, 0.3, 0.4], black));
/** after a shatter the witch's enemy cannot be frozen again for this long (s) */
export const THAW_LOCK = 4;
export const skySecs = (lv: number): number => (lv >= 1 ? 20 : 16);
export const starPower = (lv: number): number => at([0.5, 0.7, 0.9], lv);
export const veilShare = (lv: number): number => at([0.02, 0.025, 0.03], lv);
export const orbNeed = (lv: number): number => at([16, 13, 10], lv);
