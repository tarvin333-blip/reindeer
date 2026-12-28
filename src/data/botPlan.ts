/**
 * How the DEV bot decides what is worth its points and coins (owner: it upgraded things it never used). Pure.
 * One path per hero, only colours its own deck can break, only the gear it wears, only the units it fields.
 */
export interface PlanSkill { id: string; branch: number; color?: string; lv: number; limit: number; cost: number; open: boolean }

/** The path it walks: the one already chosen, else the one whose moves its deck can actually charge. */
export function planBranch(list: PlanSkill[], main: number | undefined, deck: Record<string, number>): number {
  if (main !== undefined) return main;
  const spent = (b: number): number => list.reduce((a, s) => a + (s.branch === b ? s.lv : 0), 0);
  if (spent(0) !== spent(1)) return spent(1) > spent(0) ? 1 : 0;
  const fed = (b: number): number => list.reduce((a, s) => a + (s.branch === b && s.color ? deck[s.color] || 0 : 0), 0);
  return fed(1) > fed(0) ? 1 : 0;
}

/**
 * The next tree skill: climb its own path first (LV.3 opens the next step), then raise what is there, moves the deck can
 * charge before the rest. 'save' = the path is not finished and nothing on it is affordable, so it keeps the points.
 */
export function planSkill(list: PlanSkill[], points: number, branch: number, deck: Record<string, number>): PlanSkill | 'save' | undefined {
  const path = list.filter(s => s.branch === branch && s.lv < s.limit);
  const fed = (s: PlanSkill): number => (s.color ? (deck[s.color] ? 2 : 0) : 1);
  const order = [...path.filter(s => s.open && s.lv < 3), ...path.filter(s => s.open && s.lv >= 3).sort((a, b) => fed(b) - fed(a))];
  const pick = order.find(s => s.cost <= points);
  if (pick) return pick;
  if (path.length) return 'save';
  // its own path is full: the other one, only moves its deck can charge
  return list.find(s => s.branch !== branch && s.open && s.lv < s.limit && s.cost <= points && fed(s) > 0);
}

/** How much a piece of gear is worth to this kind of hero. */
export function gearWorth(i: { hp: number; atk: number; def: number; mag: number; crit: number; spd?: number }, style: string, plus: number): number {
  const magic = /MAG/i.test(style), wall = /TANK/i.test(style);
  return (i.hp / 5 + i.atk * (magic ? 0.5 : 2.5) + i.mag * (magic ? 2.5 : 0.3) + i.def * (wall ? 3 : 1.5) + i.crit + (i.spd || 0)) * (1 + plus * 0.08);
}
