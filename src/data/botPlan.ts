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

/** A piece of gear it could make at the Forge. `syn` = how well it suits the path (colour, set). */
export interface GearCand { id: string; worth: number; now: number; syn: number; coins: number; gems: number; mats: Record<string, number> }
export interface Purse { coins: number; gems: number; loot: Record<string, number> }
/** how far away it is: 0 = it can be made now */
export function shortfall(c: Pick<GearCand, 'coins' | 'gems' | 'mats'>, p: Purse): number {
  return Math.max(0, c.coins - p.coins) / 400 + Math.max(0, c.gems - p.gems) / 2
    + Object.entries(c.mats).reduce((a, [id, n]) => a + Math.max(0, n - (p.loot[id] || 0)), 0) / 8;
}
/** The piece it sets its eye on: clearly better than what it wears, weighed against how far away it is. */
export function pickTarget(list: GearCand[], p: Purse): GearCand | undefined {
  const score = (c: GearCand): number => (c.worth * c.syn - c.now) / (1 + shortfall(c, p));
  return list.filter(c => c.worth * c.syn > c.now * 1.15 && c.worth > c.now).sort((a, b) => score(b) - score(a))[0];
}
/** Coins it will not touch for anything else: only once the piece is within reach. */
export const reserveFor = (t: GearCand | undefined, p: Purse): number => t && p.coins >= t.coins * 0.5 && shortfall(t, p) < 2 ? t.coins : 0;

const BUFFS: [string, number, number][] = [ // id, shop level, price
  ['buff_elixir', 7, 260], ['buff_starfury', 5, 185], ['buff_aegis', 4, 145], ['buff_royal', 3, 120], ['buff_crit', 2, 75], ['buff_haste', 1, 55], ['buff_cocoa', 1, 40]];
/** What to stock up on before going out: food first, a gem it is short of, then a buff after a defeat. */
export function supplyWanted(s: { shopLv: number; coins: number; bag: Record<string, number>; armed: number; died: boolean; gemsShort: number; reserve: number }): string | undefined {
  if (!s.shopLv) return undefined;
  if ((s.bag.heal_soup || 0) + (s.bag.heal_stew || 0) < 3) {
    if (s.shopLv >= 3 && s.coins - s.reserve >= 250) return 'heal_stew';
    if (s.coins >= 30) return 'heal_soup'; // food comes before saving
  }
  const free = s.coins - s.reserve;
  if (s.gemsShort > 0 && s.shopLv >= 2 && s.coins >= 95) return 'buy_gem';
  if (s.died && !s.armed && !BUFFS.some(b => (s.bag[b[0]] || 0) > 0)) return BUFFS.find(b => s.shopLv >= b[1] && free >= b[2] * 1.3)?.[0];
  return undefined;
}

/** The pile worth selling, leaving what its eye is set on and a few for cooking. */
export function sellWanted(loot: Record<string, number>, price: (id: string) => number, keep: (id: string) => boolean, needed: Record<string, number>, saving: boolean): string | undefined {
  const spare = Object.entries(loot).filter(([id, n]) => n > (saving ? 0 : 3) && !keep(id) && !needed[id] && price(id) > 0);
  if (!saving && spare.reduce((a, [, n]) => a + n, 0) < 10) return undefined;
  return spare.sort((a, b) => b[1] * price(b[0]) - a[1] * price(a[0]))[0]?.[0];
}
