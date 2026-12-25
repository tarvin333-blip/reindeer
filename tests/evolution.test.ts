import { EVOS, evoCrops, evolve, evoMult, evoNeed, fixEvolved, rollEgg, unitName, type EvoStore } from '../src/data/evolution';
import { newFarm } from '../src/data/farm';
import { LOOT_BY_ID } from '../src/data/exploreData';
import { UNITS } from '../src/data/units';
import { fly } from '../src/battle/evoFlight';
let bad = 0; const ok = (v: boolean, m: string): void => { if (!v) { bad++; console.log('FAIL', m); } };
ok(UNITS.every(u => EVOS[u.id] && evoCrops(u.id).length > 0 && evoCrops(u.id).every(c => LOOT_BY_ID[c])), 'every unit has a form and crops of its colour');
ok(new Set(Object.values(EVOS).map(e => e.name)).size === 20, '20 names'); ok(Object.values(EVOS).every(e => e.name.length <= 18), 'names fit');
const crop = evoCrops('krampus_imp')[0], f = newFarm(), s: EvoStore = { farm: f, loot: { dream_egg: 1, [crop]: 3 } };
ok(!evolve(s, 'krampus_imp', 5), 'needs lessons'); f.care.krampus_imp = { power: 5, talent: 3 };
ok(!evolve(s, 'krampus_imp', 4), 'needs the bond'); ok(evoMult(s, 'krampus_imp') === 1, 'no bonus yet');
ok(evolve(s, 'krampus_imp', 5) && !s.loot!.dream_egg && s.loot![crop] === 1, 'pays egg and two crops');
s.loot!.dream_egg = 1; s.loot![crop] = 5; ok(!evolve(s, 'krampus_imp', 5) && !evoNeed(s, 'krampus_imp', 5).ready, 'only once');
ok(evoMult(s, 'krampus_imp') === 1.08 && unitName(s, 'krampus_imp') === 'Demon Lord', 'bonus and name');
ok(fixEvolved(['x', 'krampus_imp', 'krampus_imp', 4, '__proto__']).join() === 'krampus_imp' && !fixEvolved('no').length, 'junk is dropped');
ok(!rollEgg({}, true, true, () => 0), 'no farm, no egg');
{ const g: EvoStore = { farm: f }; const r = [1, 2, 3, 4, 5].map(() => rollEgg(g, false, true, () => 0.9)); ok(r.join() === 'false,false,false,true,false', 'the fourth guardian at the latest'); }
for (const b of new Set(Object.values(EVOS).map(e => e.boom))) for (let i = 0; i < 12; i++) for (const p of [0, 0.3, 0.7, 1]) { const q = fly(b, i, 12, p); if (!q) continue; const [x, y] = q; ok(Math.abs(x) < 4 && Math.abs(y) < 4, `${b} stays near`); }
console.log(bad ? 'evolution FAILED' : 'evolution ok'); if (bad) process.exit(1);
