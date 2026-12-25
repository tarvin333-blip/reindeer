import { asleep, clearWild, moveDecor, rollSeed, SEASONS, setSeason, WILD_CROPS, wildNow, isFree, baitMax, bedMax, beds, buildAt, buyDecor, DECOR, DECOR_MAX, sellDecor, buildCost, BUILDS, canPlace, careMult, COLS, compost, CROPS, farmHelp, farmWin, fixFarm, FISH, giants, grow, growthOf, guarded, harvest, newFarm, newPull, petBond, plant, raiseBuilding, rollFish, roomFor, ROWS, stepPull, teach, till, unteach, type Plot, type Store } from '../src/data/farm';
import { cookDish, DISHES } from '../src/data/craft';
import { LOOT_BY_ID } from '../src/data/exploreData';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const s: Store = { coins: 200, loot: {}, farm: newFarm() };
const f = s.farm!, A = 5 * COLS + 5, N = COLS * ROWS, at = (i: number) => f.plots[i] as Plot;
ok(f.wild.length > 90 && !isFree(f, f.wild[0]) && till(f, f.wild[0]) === 'no' && f.plots.filter((_, i) => isFree(f, i)).length > 15, 'a new land is a forest with a clearing');
f.wild = [];
ok(N === 182 && beds(f) === 4 && bedMax(f) === 8, 'a new farm: four beds, room for eight');
ok(!plant(s, 2, 'crop_red') && plant(s, A, 'crop_red') && !plant(s, A, 'crop_red') && s.coins === 195, 'only tilled, empty beds');
grow(f, 'frost', 99); ok(at(A).g === 0, 'only its own colour');
grow(f, 'crimson', 10); ok(at(A).g === 10, 'one block, one step');
plant(s, A + 1, 'crop_blue'); plant(s, A + COLS, 'crop_gold'); grow(f, 'crimson', 8); ok(at(A).g === 22, 'two other colours: +50%');
at(A).snow = true; grow(f, 'crimson', 50); ok(at(A).g === 22 && !harvest(s, A), 'snow stops it');
delete at(A).snow; ok(grow(f, 'crimson', 50) === 1 && at(A).g === 24, 'ripe once');
ok(harvest(s, A)!.n === 1 && s.loot!.crop_red === 1 && f.plots[A] === 0, 'one crop, the bed stays');
const four = [A, A + 1, A + COLS, A + COLS + 1];
four.forEach(i => { f.plots[i] = { c: 'crop_green', g: 24 }; });
ok(giants(f).join() === String(A), 'a ripe 2x2 merges'); at(A + COLS + 1).g = 3; ok(!giants(f).length, 'all four must be ripe'); at(A + COLS + 1).g = 24;
ok(harvest(s, A + COLS + 1)!.n === 7 && four.every(i => f.plots[i] === 0) && s.loot!.crop_green === 7, 'the giant leaves four free beds');
// the hoe: anywhere, up to what the farmhouse allows
ok([1, 2, 3, 4].every(k => till(f, N - k) === 'dug') && till(f, N - 5) === 'full' && till(f, N - 1) === 'filled' && f.plots[N - 1] === null, 'eight beds, and they can be filled in again');
ok(till(f, f.build.house!.at) === 'no' && buildAt(f, f.build.house!.at + COLS + 1) === 'house', 'not under a house');
for (const i of [2, 3, 4]) till(f, N - i);
// a giant never wraps round the right edge
{ const g = newFarm(); g.build.house!.lv = 5; for (const i of [COLS * 5 - 1, COLS * 5, COLS * 6 - 1, COLS * 6]) g.plots[i] = { c: 'crop_red', g: 24 }; ok(!giants(g).length, 'edges are edges'); }
// buildings
ok(!canPlace(f, 'barn', COLS - 1) && !canPlace(f, 'barn', A) && !canPlace(f, 'barn', N - 1) && canPlace(f, 'barn', 9 * COLS), 'a building needs free ground');
ok(!raiseBuilding(s, 'scare', A + 2), 'nothing is free'); s.coins = 9999;
for (let l = 1; l <= 5; l++) for (const b of BUILDS) for (const [k, n] of Object.entries(buildCost(b.id, l)!.mats)) { ok(LOOT_BY_ID[k].zone === l, 'level = zone'); s.loot![k] = (s.loot![k] || 0) + n; }
ok(BUILDS.every(b => b.does.length === 5 && [1, 2, 3, 4, 5].every(l => Object.keys(buildCost(b.id, l)!.mats).length === 2)) && !buildCost('mill', 6), 'five levels, two materials each');
const before = s.coins; ok(!raiseBuilding(s, 'scare', A) && s.coins === before, 'a refused place costs nothing');
ok(raiseBuilding(s, 'scare', A + 2) && f.build.scare!.lv === 1 && s.coins === before - 80, 'built');
ok(guarded(f, A + 1) && !guarded(f, A) && growthOf(f, A + 1) === 1, 'level 1 guards its neighbours');
ok(raiseBuilding(s, 'scare') && raiseBuilding(s, 'scare') && guarded(f, A), 'level 3 reaches two beds far');
plant(s, A, 'crop_red'); ok(Math.abs(growthOf(f, A) - 1.1) < 1e-9, '+10% under its eyes');
ok(!compost(s, A), 'no compost, no use'); s.loot!.compost = 1; ok(compost(s, A) && !s.loot!.compost && Math.abs(growthOf(f, A) - 1.6) < 1e-9, 'compost +50%');
s.loot!.compost = 1; ok(!compost(s, A) && !compost(s, A + 1), 'once per crop, never on an empty bed'); delete s.loot!.compost;
at(A).g = 24; ok(harvest(s, A)!.n === 2, 'compost gives one more');
ok(raiseBuilding(s, 'mill', 9 * COLS) && raiseBuilding(s, 'mill') && raiseBuilding(s, 'barn', 9 * COLS + 4), 'a windmill and a stable');
farmWin(s, ['a', 'a', 'b'], () => 0); ok(s.loot!.compost === 1 && f.pet.join() === 'a,b' && f.bait === 4, 'a win feeds the farm');
ok(roomFor(1, f) === 3 && petBond(f) === 4, 'the stable makes room');
{ const h = farmHelp(f); ok(h.hp === 1 && h.shield === 4.5 && h.ult === 2 && h.dmg === 1 && h.heal === 2, 'small help'); const top = newFarm(); for (const b of BUILDS) top.build[b.id] = { lv: 5, at: 0 }; const m = farmHelp(top); ok(m.hp <= 5 && m.shield <= 8 && m.ult <= 10 && m.dmg <= 5 && m.heal <= 5, 'the farm stays a bonus'); ok(Object.values(farmHelp(undefined)).every(v => v === 0), 'no farm, no harm'); }
{ const g = fixFarm(JSON.parse(JSON.stringify(f))); ok(BUILDS.every(b => JSON.stringify(g.build[b.id]) === JSON.stringify(f.build[b.id])) && JSON.stringify(g.plots) === JSON.stringify(f.plots) && g.wins === 1, 'a save comes back as it was'); }
ok(roomFor(1) === 2 && roomFor(5) === 10, 'hearts make room');
s.loot = { crop_red: 15, crop_blue: 15 }; delete f.build.barn;
ok(teach(s, 'u', 'power', 1) && teach(s, 'u', 'power', 1) && !teach(s, 'u', 'power', 1) && s.loot.crop_red === 12, 'two lessons with one heart');
for (let i = 0; i < 20; i++) { teach(s, 'u', 'power', 5); teach(s, 'u', 'spirit', 5); }
ok(careMult(f, 'u', 'power') === 1.15 && careMult(f, 'u', 'talent') === 1 && careMult(undefined, 'u', 'power') === 1, 'at most +15%, nothing in PvP');
ok(unteach(s, 'u') === 30 && s.loot.crop_red === 15 && s.loot.crop_blue === 15, 'every crop comes back');
f.bait = 5; farmWin(s, ['a'], () => 0.99); ok(f.bait === 5 && baitMax(f) === 5, 'bait is capped');
ok(rollFish(() => false, () => 0.9999).id === 'fish_trout' && rollFish(() => true, () => 0.9999).id === 'fish_koi', 'guardians open rarer fish');
ok([...CROPS, ...FISH].every(x => LOOT_BY_ID[x.id]?.price > 0) && DISHES.every(d => Object.keys(d.mats).every(m => LOOT_BY_ID[m])), 'everything is known to the shop');
const purse = { coins: 0, stars: {}, loot: { crop_green: 2, crop_gold: 1 } as Record<string, number>, inventory: [], classId: 'frost', bag: {} as Record<string, number> };
ok(cookDish(purse, 'heal_soup') && purse.bag.heal_soup === 1 && !Object.keys(purse.loot).length && !cookDish(purse, 'heal_soup'), 'soup from the field');
ok(beds(fixFarm(undefined)) === 4 && beds(fixFarm({ size: 99, plots: [{ c: 'x', g: 1 }], bait: 'a' })) === 4 && [2, 3].every(v => beds(fixFarm({ v, plots: Array(300).fill(0), build: { house: { lv: 99, at: -4 } }, lamps: [900, 'x', 3], decor: [['nope', 3], ['lamp', 900], 7] })) <= 24), 'broken saves are mended');
{ const old = fixFarm({ size: 12, plots: Array.from({ length: 12 }, (_, k) => k < 5 ? { c: 'crop_red', g: k + 3 } : null), bait: 4, care: { u: { power: 2 } } }); // a farm of PATCH 280
  ok(beds(old) === 12 && bedMax(old) === 12 && (old.plots[A] as Plot).g === 3 && (old.plots[A + COLS] as Plot).g === 7 && old.bait === 4 && old.care.u.power === 2 && beds(fixFarm(JSON.parse(JSON.stringify(old)))) === 12, 'old farms keep every bed and crop');
  ok(BUILDS.every(b => !old.build[b.id] || canPlace(old, b.id, old.build[b.id]!.at)), 'and nothing overlaps'); }
{ // a farm of PATCH 282 moves to the middle of the bigger land
  const p: unknown[] = Array(72).fill(null); p[3 * 9 + 3] = { c: 'crop_red', g: 9 }; p[71] = 0;
  const g = fixFarm({ v: 2, plots: p, build: { house: { lv: 3, at: 10 }, pond: { lv: 2, at: 34 }, scare: { lv: 1, at: 47 } }, lamps: [0, 8], bait: 2, care: {} });
  ok((g.plots[A] as Plot).g === 9 && beds(g) === 2 && g.build.house!.at === 3 * COLS + 3 && g.build.house!.lv === 3 && g.build.pond!.lv === 2 && !!g.build.scare && g.decor.length === 2 && g.decor[0][1] === 2 * COLS + 2, 'everything moves along');
}
{ // decorations
  const q: Store = { coins: 100, loot: {}, farm: newFarm() }, g = q.farm!; g.wild = [];
  ok(buyDecor(q, 'lamp', 0) && q.coins === 60 && !buyDecor(q, 'lamp', 0) && !buyDecor(q, 'lamp', A) && !buyDecor(q, 'fountain', 1) && till(g, 0) === 'no' && !canPlace(g, 'barn', 0), 'one thing per cell');
  ok(sellDecor(q, 0) === 20 && q.coins === 80 && !g.decor.length && sellDecor(q, 0) === 0, 'half comes back');
  q.coins = 1e6; let n = 0; for (let i = 0; i < N; i++) if (buyDecor(q, 'hedge', i)) n++; ok(n === DECOR_MAX && buyDecor(q, 'path', N - 1) && fixFarm(JSON.parse(JSON.stringify(g))).decor.length === n + 1, 'sixty things, paths on top');
  ok(new Set(DECOR.map(d => d.id)).size === DECOR.length && DECOR.at(-1)!.id === 'path', 'one tile each');
}
// a simple player (hold while the fish is above the net) lands nearly every small fish and a good part of the koi; doing nothing never does
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rate = (speed: number, play: boolean): number => { let won = 0; for (let n = 0; n < 200; n++) { const p = newPull(); let held = false, lag = 0; for (let i = 0; i < 60 * 60 && !p.done; i++) { if ((lag -= 1 / 60) <= 0) { held = play && p.fish > p.hook + p.v * 0.18; lag = 0.26; } stepPull(p, 1 / 60, held, speed, rnd); } if (p.done === 1) won++; } return won / 200; };
const r = FISH.map(x => rate(x.speed, true)); console.log('catch rate', r.join(' '), 'idle', rate(0.7, false));
ok(r[0] > 0.85 && r[3] > 0.25 && r[3] < r[0] - 0.05 && rate(0.7, false) < 0.15, 'fishing is a skill');
console.log('ok farm');

// the forest, moving things, the Season Engine
{
  const q: Store = { coins: 9999, loot: {}, farm: newFarm() }, g = q.farm!, w = g.wild[0];
  ok(clearWild(q, w, () => 0.9)!.coins === 3 && !clearWild(q, w) && isFree(g, w), 'cleared once, then free ground');
  ok(clearWild(q, g.wild[0], () => 0.05)!.id === 'compost' && q.loot!.compost === 1, 'the forest gives something back');
  const old = fixFarm({ ...JSON.parse(JSON.stringify(g)), v: 3, wild: undefined }); ok(old.wild.length > 90 && old.build.house!.at === g.build.house!.at, 'older farms get a forest round their own things');
  const again = fixFarm(JSON.parse(JSON.stringify(g))); ok(again.wild.join() === g.wild.join(), 'cleared land stays cleared');
  g.wild = [];
  ok(buyDecor(q, DECOR[0].id, 0) && moveDecor(g, 0, 1) && !moveDecor(g, 1, g.build.house!.at) && g.decor[0][1] === 1, 'moving is free, never into a house');
  ok(!setSeason(g, 'spring') && !wildNow(g).length && !WILD_CROPS.some(c => plant(q, A, c.id)), 'nothing without the engine');
  g.build.season = { lv: 1, at: 0 }; q.loot!.seed_spring = 1;
  ok(setSeason(g, 'spring') && !setSeason(g, 'autumn') && wildNow(g).length === 2, 'level 1 = spring');
  ok(plant(q, A, 'crop_bell') && !q.loot!.seed_spring && !plant(q, A + 1, 'crop_bell'), 'one seed, one plant');
  grow(g, 'gold', 8); const p = g.plots[A] as Plot; ok(p.g === 10, 'spring helps gold');
  setSeason(g, 'winter'); grow(g, 'gold', 8); ok(asleep(g, p) && p.g === 10, 'it sleeps, it never dies');
  setSeason(g, 'spring'); grow(g, 'gold', 99); ok(harvest(q, A)!.id === 'crop_bell' && q.loot!.crop_bell === 1, 'and grows again');
  { const h = JSON.parse(JSON.stringify(g)); h.build.season.lv = 2; ok(!setSeason(h, 'summer'), 'summer waits for level 3'); h.build.season.lv = 3; ok(setSeason(h, 'summer') && wildNow(h).map(c => c.id).join() === 'crop_corn,crop_pop', 'level 3 = summer'); }
  ok(SEASONS.every(x => LOOT_BY_ID[x.seed]) && WILD_CROPS.every(c => LOOT_BY_ID[c.id].price > 40), 'all can be sold');
  ok(!rollSeed(undefined, false, true, () => 0) && rollSeed(g, false, false, () => 0) === 'seed_spring' && !rollSeed(g, false, false, () => 0.5), 'seeds need a farm');
  ok(fixFarm(JSON.parse(JSON.stringify({ ...g, season: 'autumn' }))).season === undefined, 'no season the engine cannot make');
}
