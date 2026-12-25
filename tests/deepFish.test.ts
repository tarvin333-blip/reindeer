import { BOOT, buyTackle, CATCHES, catchOf, FEASTS, FISH_GEAR, fixTackle, HOOKS, newDuel, newTackle, RODS, rollCatch, stepDuel, tapRune, type Duel } from '../src/data/deepFish';
import { weedSeed } from '../src/data/farm';
import { BAG_ITEMS, cook, craftFishGear, lootUse, mealCost, mealOf } from '../src/data/craft';
import { LOOT_BY_ID } from '../src/data/exploreData';
import { ITEMS } from '../src/data/itemsAndStages';
import { equipmentTile, hasGoodsArt } from '../src/graphics/winterArt';
import { keepLoot } from '../src/data/gear';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
ok(CATCHES.length === 30 && new Set(CATCHES.map(c => c.name)).size === 30, 'thirty catches');
for (const c of [...CATCHES, BOOT]) ok(LOOT_BY_ID[c.id] && hasGoodsArt(c.id) && lootUse(c.id) && keepLoot(c.id) && catchOf(c.id) === c, c.id);
for (const g of [...RODS, ...HOOKS]) ok(hasGoodsArt(g.id), g.id);
const s = { coins: 5000, stars: {}, loot: {} as Record<string, number>, bag: {} as Record<string, number>, inventory: [] as string[], classId: 'frost', tackle: undefined as never };
for (const f of FEASTS) { ok(hasGoodsArt(f.id) && BAG_ITEMS.some(b => b.id === f.id) && Object.keys(f.mats).every(catchOf), f.id); ok(!cook(s, f.id), 'not for free'); s.loot = { ...mealCost(mealOf(f.id)!).mats }; ok(cook(s, f.id) && s.bag[f.id] === 1 && !Object.keys(s.loot).length, 'cooked'); }
for (const [id, c] of Object.entries(FISH_GEAR)) { ok(ITEMS[id]?.quest && equipmentTile(id)[2] >= 0 && Object.keys(c.mats).every(catchOf), id); s.coins = c.coins; s.loot = { ...c.mats }; ok(craftFishGear(s, id) && s.coins === 0 && !craftFishGear(s, id), 'made once'); }
const p = { coins: 1000, tackle: newTackle() };
ok(!buyTackle(p, 'rod_2', () => false) && buyTackle(p, 'rod_2', () => true) && p.coins === 600 && p.tackle.rod === 'rod_2' && !buyTackle(p, 'rod_2', () => true) && !buyTackle(p, 'rod_3', () => true), 'bought once, for good');
ok(fixTackle({ own: ['rod_9', 'rod_2'], rod: 'rod_5', hook: 'x', seen: ['deep_1a', 'zz'] }).rod === 'rod_1' && fixTackle(p.tackle).rod === 'rod_2', 'odd saves are mended');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const count = (h: number, k: string): number => { let n = 0; for (let i = 0; i < 4000; i++) if (rollCatch(3, HOOKS[h], rnd).id.endsWith('3' + k)) n++; return n; };
ok(count(2, 'r') > count(0, 'r') * 1.5 && count(3, 'b') > count(0, 'b') * 1.3 && rollCatch(99, HOOKS[0], () => 0.9).zone === 10, 'hooks matter');
ok(!weedSeed(undefined, () => 0), 'no farm, no seeds');
/** A player who reacts after 0.25 s, gets one decision in eight wrong, lets go in a rush, holds in a dive and taps one rune every 0.55 s. */
const play = (c: typeof CATCHES[0], rod: number, skill: boolean): number => {
  let won = 0;
  for (let n = 0; n < 120; n++) {
    const d: Duel = newDuel(c, RODS[rod]); let hold = false, lag = 0, tap = 0;
    for (let i = 0; i < 60 * 90 && !d.done; i++) {
      if ((lag -= 1 / 60) <= 0) { lag = 0.25; hold = skill ? (d.power === 'rush' && d.warn <= 0 ? false : d.power === 'dive' && d.warn <= 0 ? d.ten < 0.9 : d.ten < d.mid + 0.03) : true; if (skill && rnd() < 0.13) hold = !hold; }
      if (skill && d.runes.length && (tap -= 1 / 60) <= 0) { tap = 0.55; const r = d.runes.find(q => !q.hit); if (r) tapRune(d, r.x, r.y, 0.1, 0.1); }
      stepDuel(d, 1 / 60, hold, c, RODS[rod], HOOKS[0], rnd);
    }
    if (d.done === 1) won++;
  }
  return won / 120;
};
const best = (c: typeof CATCHES[0]): number => Math.max(...RODS.map((r, i) => r.zone < c.zone ? i : 0));
const good = CATCHES.map(c => play(c, best(c), true)), weak = CATCHES.map(c => play(c, 0, true)), idle = CATCHES.map(c => play(c, best(c), false));
const row = (a: number[]): string => a.map(x => Math.round(x * 100)).join(' ');
console.log('right rod', row(good)); console.log('twig     ', row(weak)); console.log('just hold', row(idle));
ok(good.every(x => x >= 0.6), 'fair with the right rod'); ok(idle.every(x => x < 0.35), 'holding alone never works');
ok(weak.slice(18).reduce((a, b) => a + b) < good.slice(18).reduce((a, b) => a + b) * 0.8, 'a twig is no match for whales');
console.log('ok deep fish');
