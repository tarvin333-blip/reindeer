/**
 * DEEP FISHING (PATCH 285): magic pools in the Wilds. Pure rules, no DOM.
 * A duel, not a net: hold to reel (the line gets tighter, the fish gets tired), let go to give line. The creature answers with
 * powers that are announced first: RUSH (let go!), DIVE (hold!) and RUNES (tap them before they burn out).
 */
import { ITEMS } from './itemsAndStages';
import type { SetP2 } from './gearSets';

export type Power = 'rush' | 'dive' | 'rune';
export interface CatchDef { id: string; name: string; zone: number; lv: number; price: number; kind: 'fish' | 'rare' | 'relic'; powers: Power[] }
const NAMES: [string, string, string][] = [
  ['Crumb Piranha', 'Candy Eel', 'Drowned Music Box'], ['Blizzard Pike', 'Moonhorn Narwhal', 'Storm in a Bottle'],
  ['Lantern Angler', 'Crystal Axolotl', 'Frozen Clockheart'], ['Void Ray', 'Third-Eye Oracle', 'Cracked Mirror'],
  ['Knightfish', 'Crown Koi', 'Sunken Crown'], ['Ember Salamander', 'Magma Dragonfish', 'Molten Heart'],
  ['Jelly Ghost', 'Unicorn Seahorse', 'Endless Lollipop'], ['Comet Eel', 'Galaxy Whale', 'Star in a Jar'],
  ['Clockwork Shark', 'Gear Turtle', 'Backwards Watch'], ['Aurora Serpent', 'Phoenix Fish', 'Angel Feather']
];
const TEMPER: [Power[], Power[]][] = [
  [['rush'], ['rush', 'dive']], [['rush', 'dive'], ['dive', 'rune']], [['dive'], ['rune']], [['rush', 'dive'], ['rune', 'dive']], [['rush'], ['rush', 'rune']],
  [['rush', 'dive'], ['rush', 'rune']], [['rune'], ['rush', 'rune']], [['rush', 'rune'], ['dive', 'rune']], [['rush', 'dive', 'rune'], ['dive', 'rune']], [['rush', 'dive', 'rune'], ['rush', 'dive', 'rune']]
];
export const CATCHES: CatchDef[] = NAMES.flatMap((n, k): CatchDef[] => {
  const zone = k + 1, lv = k * 3 + 1, id = 'deep_' + zone;
  return [
    { id: id + 'a', name: n[0], zone, lv, price: 24 + k * 9, kind: 'fish', powers: TEMPER[k][0] },
    { id: id + 'b', name: n[1], zone, lv: lv + 2, price: 48 + k * 16, kind: 'rare', powers: TEMPER[k][1] },
    { id: id + 'r', name: n[2], zone, lv: lv + 1, price: 80 + k * 24, kind: 'relic', powers: k > 2 ? ['dive', 'rush'] : ['dive'] } // heavy, and the current tears at it
  ];
});
export const BOOT: CatchDef = { id: 'deep_boot', name: 'Mushroom Boot', zone: 0, lv: 1, price: 5, kind: 'relic', powers: [] };
export const catchOf = (id: string): CatchDef | undefined => id === BOOT.id ? BOOT : CATCHES.find(c => c.id === id);

export interface RodDef { id: string; name: string; cost: number; zone: number; power: number; line: number; grip: number; what: string }
/** power = fish level it tires well, line = how slowly the tension climbs, grip = width of the golden zone. */
export const RODS: RodDef[] = [
  { id: 'rod_1', name: 'Willow Twig', cost: 0, zone: 0, power: 4, line: 1, grip: 0.2, what: 'Still has leaves on it' },
  { id: 'rod_2', name: 'Candy Cane Caster', cost: 400, zone: 1, power: 9, line: 1.1, grip: 0.24, what: 'Sweet and springy: the widest gold zone of the cheap rods' },
  { id: 'rod_3', name: 'Frostbite Harpoon', cost: 1400, zone: 3, power: 16, line: 1.3, grip: 0.2, what: 'A line of ice that hardly tears' },
  { id: 'rod_4', name: 'Moonlight Weaver', cost: 3200, zone: 5, power: 23, line: 1.2, grip: 0.3, what: 'Spun from moonlight, very calm in the hand' },
  { id: 'rod_5', name: 'Dragonbone Rod', cost: 7000, zone: 7, power: 31, line: 1.5, grip: 0.26, what: 'Pulls whales out of the stars' }
];
export interface HookDef { id: string; name: string; cost: number; zone: number; what: string; rune?: number; relic?: number; rare?: number }
export const HOOKS: HookDef[] = [
  { id: 'hook_1', name: 'Iron Hook', cost: 0, zone: 0, what: 'A plain hook' },
  { id: 'hook_2', name: 'Rune Hook', cost: 500, zone: 1, rune: 1.4, what: 'Runes burn 40% longer' },
  { id: 'hook_3', name: 'Magnet Hook', cost: 900, zone: 2, relic: 2, what: 'Finds sunken relics twice as often' },
  { id: 'hook_4', name: 'Ghost Silk Hook', cost: 1800, zone: 4, rare: 1.7, what: 'Rare fish bite 70% more often' }
];
export interface Tackle { own: string[]; rod: string; hook: string; seen: string[] }
export const newTackle = (): Tackle => ({ own: ['rod_1', 'hook_1'], rod: 'rod_1', hook: 'hook_1', seen: [] });
export function fixTackle(t: Tackle | undefined): Tackle {
  const n = newTackle();
  if (!t || !Array.isArray(t.own)) return n;
  n.own = [...new Set([...n.own, ...t.own.filter(id => RODS.some(r => r.id === id) || HOOKS.some(h => h.id === id))])];
  if (n.own.includes(t.rod) && t.rod.startsWith('rod_')) n.rod = t.rod;
  if (n.own.includes(t.hook) && t.hook.startsWith('hook_')) n.hook = t.hook;
  if (Array.isArray(t.seen)) n.seen = [...new Set(t.seen.filter(id => catchOf(id)))];
  return n;
}
export const rodOf = (t: Tackle): RodDef => RODS.find(r => r.id === t.rod) || RODS[0];
export const hookOf = (t: Tackle): HookDef => HOOKS.find(h => h.id === t.hook) || HOOKS[0];
export const gearOf = (id: string): RodDef | HookDef | undefined => RODS.find(r => r.id === id) || HOOKS.find(h => h.id === id);
/** Buy a rod or hook for good; it goes into the hand at once. `open` = has the hero beaten that zone's guardian? */
export function buyTackle(s: { coins: number; tackle?: Tackle }, id: string, open: (zone: number) => boolean): boolean {
  const g = gearOf(id), t = (s.tackle ||= newTackle());
  if (!g || t.own.includes(id) || s.coins < g.cost || (g.zone && !open(g.zone))) return false;
  s.coins -= g.cost;
  t.own.push(id);
  if (id.startsWith('rod_')) t.rod = id; else t.hook = id;
  return true;
}

export function rollCatch(zone: number, hook: HookDef, rnd: () => number = Math.random): CatchDef {
  const z = Math.min(10, Math.max(1, zone)), of = (k: string): CatchDef => CATCHES.find(c => c.id === `deep_${z}${k}`)!;
  if (rnd() < 0.05) return BOOT;
  const r = rnd(), relic = 0.1 * (hook.relic || 1), rare = 0.26 * (hook.rare || 1);
  return r < relic ? of('r') : r < relic + rare ? of('b') : of('a');
}
// ───────── the duel ─────────
export interface Rune { x: number; y: number; left: number; hit?: boolean }
export interface Duel {
  t: number; stam: number; ten: number; slack: number; tight: number;
  /** a power is announced (`warn` > 0) before it acts (`left` > 0) */
  power?: Power; warn: number; left: number; next: number; runes: Rune[]; n: number;
  need: number; force: number; mid: number; half: number; done: 0 | 1 | -1 | -2; // 1 landed, -1 snapped, -2 got away
}
export const RUNES = 3, WARN = 0.75, RUNE_TIME = 2.1;
export function newDuel(c: CatchDef, rod: RodDef): Duel {
  const gap = c.lv - rod.power; // > 0: the rod is too weak for it
  return { t: 0, stam: 1, ten: 0.35, slack: 0, tight: 0, warn: 0, left: 0, next: 2.4, runes: [], n: 0,
    need: Math.max(6, Math.min(24, 9.5 + gap * 0.75)), force: 1 + Math.max(0, Math.min(1, gap / 12)) * 0.9, mid: 0.62, half: Math.max(0.07, rod.grip / 2 - Math.max(0, gap) * 0.004), done: 0 };
}
export function stepDuel(d: Duel, dt: number, hold: boolean, c: CatchDef, rod: RodDef, hook: HookDef, rnd: () => number = Math.random): void {
  if (d.done) return;
  d.t += dt;
  // its powers, one after another
  if (d.warn > 0) {
    if ((d.warn -= dt) <= 0) {
      d.warn = 0;
      d.left = d.power === 'rune' ? RUNE_TIME * (hook.rune || 1) : 1.25;
      if (d.power === 'rune') d.runes = Array.from({ length: RUNES }, (_, i) => ({ x: 0.16 + i * 0.3 + rnd() * 0.1, y: 0.3 + rnd() * 0.42, left: d.left }));
    }
  } else if (d.left > 0) {
    d.left -= dt;
    if (d.power === 'rune') {
      if (d.runes.every(r => r.hit)) { d.stam -= 0.17; d.ten = d.mid; d.left = 0; }
      else if (d.left <= 0) { const miss = d.runes.filter(r => !r.hit).length; d.stam = Math.min(1, d.stam + 0.05 * miss); d.ten = Math.min(0.94, d.ten + 0.09 * miss); }
    }
    if (d.left <= 0) { d.left = 0; d.runes = []; d.power = undefined; d.next = 1.7 + rnd() * 1.8; }
  } else if (c.powers.length && (d.next -= dt) <= 0) { d.power = c.powers[d.n++ % c.powers.length]; d.warn = WARN; }
  if (d.power === 'rune' && d.left > 0) { if (d.stam <= 0) d.done = 1; return; } // the line rests while the runes burn, one finger is enough
  const rush = d.power === 'rush' && d.left > 0, dive = d.power === 'dive' && d.left > 0;
  let v = hold ? 0.52 / rod.line : -0.6;
  if (rush) v = hold ? (1.15 * d.force) / rod.line : -0.1 + 0.72 * (d.force - 1); // too strong for the rod: even a free line runs hot
  if (dive) v = hold ? 0.12 : -1 * d.force;
  v += Math.sin(d.t * 5.3) * Math.sin(d.t * 2.1 + c.lv) * 0.34 * d.force; // it never swims quietly
  d.ten = Math.max(0, Math.min(1, d.ten + v * dt));
  const gold = Math.abs(d.ten - d.mid) <= d.half;
  d.stam += dt / d.need * (gold ? -1.5 : d.ten > d.mid ? -0.7 : d.ten > 0.25 ? -0.45 : 0.5);
  d.stam = Math.min(1, d.stam);
  d.tight = d.ten >= 1 ? d.tight + dt : 0;
  d.slack = d.ten <= 0.02 ? d.slack + dt : 0;
  if (d.stam <= 0) d.done = 1; else if (d.tight > 0.18) d.done = -1; else if (d.slack > 1.6) d.done = -2;
}
export function tapRune(d: Duel, x: number, y: number, rx: number, ry: number): boolean {
  if (d.power !== 'rune' || d.left <= 0) return false;
  const r = d.runes.find(q => !q.hit && Math.abs(q.x - x) < rx && Math.abs(q.y - y) < ry);
  if (!r) return false;
  r.hit = true;
  return true;
}

// ───────── what the catch is good for ─────────
/** Feasts are meals with a stat boost on top (same five fights, never in PvP). */
export const FEASTS: { id: string; name: string; kind: SetP2; what: string; boost: { hp?: number; atk?: number; def?: number }; mats: Record<string, number> }[] = [
  { id: 'feast_1', name: 'Sweet Eel Soup', kind: 'greenRegen', what: 'Max HP +15%, and heal 1% every 3 s', boost: { hp: 15 }, mats: { deep_1b: 1, deep_2a: 1, deep_1a: 2 } },
  { id: 'feast_5', name: 'Royal Koi Pie', kind: 'redCrit', what: 'HP, ATK and MAG +12%, red clears of 4+ bring a CRIT', boost: { hp: 12, atk: 12 }, mats: { deep_5b: 1, deep_5a: 1, deep_3b: 1 } },
  { id: 'feast_2', name: 'Dragonfish Platter', kind: 'embers', what: 'ATK and MAG +22%, and strikes burn', boost: { atk: 22 }, mats: { deep_6b: 1, deep_6a: 2 } },
  { id: 'feast_4', name: 'Ghost Pudding', kind: 'startShield', what: 'Max HP +25%, DEF +25%, and a shield at the start', boost: { hp: 25, def: 25 }, mats: { deep_7b: 1, deep_7a: 2 } },
  { id: 'feast_3', name: 'Star Sushi', kind: 'fallingStar', what: 'ATK and MAG +18%, HP +12%, CHAIN drops stars', boost: { atk: 18, hp: 12 }, mats: { deep_8b: 1, deep_8a: 1, deep_10a: 1 } }
];
export const feastOf = (id?: string) => FEASTS.find(f => f.id === id);
/** Gear made from the deep, at the Forge. */
export const FISH_GEAR: Record<string, { coins: number; mats: Record<string, number> }> = {
  wpn_narwhal: { coins: 900, mats: { deep_2b: 2, deep_3a: 3, deep_2r: 1 } },
  outfit_scales: { coins: 1400, mats: { deep_4b: 2, deep_4a: 3, deep_5a: 2 } },
  wpn_galaxy: { coins: 3200, mats: { deep_8b: 2, deep_9a: 3, deep_8r: 1 } },
  outfit_serpent: { coins: 4000, mats: { deep_10a: 3, deep_10b: 1, deep_9b: 2 } }
};
export const fishGear = Object.keys(FISH_GEAR).map(id => ITEMS[id]);
export function deepUse(id: string): string {
  const feasts = FEASTS.filter(f => f.mats[id]).map(f => f.name), gear = Object.keys(FISH_GEAR).filter(g => FISH_GEAR[g].mats[id]).map(g => ITEMS[g].name), out: string[] = [];
  if (feasts.length) out.push(`Tavern > COOK: ${feasts.join(', ')}`);
  if (gear.length) out.push(`Forge > CRAFT: ${gear.join(', ')}`);
  return out.join('. ') || (id === BOOT.id ? 'Something lives in it' : 'Collectors pay well for it');
}
