/** Gear comparison (PATCH 336): what a swap does to the hero's numbers, the way RPGs show it. Pure. */
export interface Stats6 { maxHp: number; atk: number; def: number; mag: number; crit: number; spd: number }
export const STAT_ROWS: readonly [keyof Stats6, string][] = [['maxHp', 'HP'], ['atk', 'ATK'], ['def', 'DEF'], ['mag', 'MAG'], ['crit', 'CRIT'], ['spd', 'SPD']];
export const delta = (now: Stats6, next: Stats6, k: keyof Stats6): number => Math.round((next[k] - now[k]) * 10) / 10;
/** A rough score for BEST sorting. `bars` = the class's strong stats (ClassDef.bars, PATCH 344). It knows nothing of sets or colour bonuses. */
export function gearScore(s: Stats6, bars?: { hp: number; atk: number; def: number; mag: number }): number {
  const w = (k: 'hp' | 'atk' | 'def' | 'mag'): number => (bars ? bars[k] / 5 : 1);
  return s.maxHp / 8 * w('hp') + s.atk * w('atk') + s.def * w('def') + s.mag * w('mag') + s.crit + s.spd * 2;
}
/** 3, 2 or 0: the set step this many pieces reaches. */
export const setStep = (n: number): number => (n >= 3 ? 3 : n >= 2 ? 2 : 0);
/** Sets whose step changes between two counts. */
export function setChanges(now: Record<string, number>, next: Record<string, number>): { id: string; from: number; to: number }[] {
  return [...new Set([...Object.keys(now), ...Object.keys(next)])]
    .map(id => ({ id, from: setStep(now[id] || 0), to: setStep(next[id] || 0) })).filter(c => c.from !== c.to);
}
/** A plain upgrade, safe to mark with an arrow: no number falls, one rises and no set step is lost. */
export function isUpgrade(now: Stats6, next: Stats6, sets: { from: number; to: number }[]): boolean {
  return STAT_ROWS.every(([k]) => delta(now, next, k) >= 0) && STAT_ROWS.some(([k]) => delta(now, next, k) > 0) && sets.every(s => s.to > s.from);
}
