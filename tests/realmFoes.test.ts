import { readFileSync } from 'node:fs';
import { realmFoes, realmKinds, realmLoot, realmPair, REALM_POWER } from '../src/data/realmFoes';
import { STAGES } from '../src/data/itemsAndStages';
import { ITEMS } from '../src/data/itemsAndStages';
import { MONSTER_HAZARDS } from '../src/data/monsterHazards';
import { LOOT, LOOT_BY_ID, makeEncounterStage, wildEnemyLevel, ZONE_MONSTERS } from '../src/data/exploreData';
import { GEAR_SETS } from '../src/data/gearSets';
import { stageForDifficulty } from '../src/data/difficulty';

const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const read = (f: string) => readFileSync(f, 'utf8');

// every zone beyond the story has two monsters of its own, nobody borrows them, and the later zones still have theirs
ok(realmKinds.length === 10, 'ten monsters');
for (let z = 6; z <= 10; z++) {
  const pair = realmPair(z);
  ok(pair.length === 2 && JSON.stringify(ZONE_MONSTERS[z]) === JSON.stringify(pair), `zone ${z} pair`);
  for (const k of pair) {
    const foe = realmFoes[k], stage = STAGES.find(s => s.zone === z && s.type === k)!;
    ok(stage && stage.boss === foe.name && !stage.isBoss, `${k} has a stage`);
    ok(stage.intents.filter(i => i.type === 'attack').length && stage.intents.some(i => i.type === 'heavy') && stage.intents.some(i => i.type === 'hazard') && stage.intents.some(i => i.type === foe.guard.type), `${k} uses all its moves`);
    ok(MONSTER_HAZARDS[k] === foe.hazard && foe.hazard.moves.length === 2, `${k} board trick`);
    const loot = LOOT_BY_ID[realmLoot(k)];
    ok(loot?.zone === z && loot.name === foe.loot.name, `${k} material`);
    ok(makeEncounterStage(z, false, k).type === k && makeEncounterStage(z, true, k).boss === `Elite ${foe.name}`, `${k} encounter`);
    ok([...foe.name, ...foe.strike, ...foe.heavy, ...foe.cast].every(c => c < '\x7f'), `${k} text is plain English`);
  }
  ok(LOOT.filter(l => l.zone === z).length === 2, `zone ${z} has two materials`);
}
for (const [z, types] of Object.entries(ZONE_MONSTERS)) if (+z > 10) ok(!types.some(t => (realmKinds as string[]).includes(t)), `zone ${z} keeps its old pair`);

// each guardian beats the one before in every number, Krampus included, and nothing falls after Zone 10
const boss = (z: number) => STAGES.find(s => s.id === z * 3)!;
for (let z = 6; z <= 100; z++) {
  const a = boss(z - 1), b = boss(z);
  for (const k of ['hp', 'atk', 'coins', 'xp'] as const) ok(b[k] > a[k] || (z > 11 && b[k] >= a[k]), `zone ${z} ${k} ${a[k]} -> ${b[k]}`);
}
for (let z = 6; z <= 10; z++) {
  const [a, b] = STAGES.filter(s => s.zone === z && !s.isBoss), g = REALM_POWER[z];
  ok(a.hp < b.hp && b.hp < g.hp * 0.6 && b.atk < g.atk, `zone ${z} ordinary monsters stay below their guardian`);
  ok(wildEnemyLevel(z, a.type as never, false, false, false) === 1 + (z - 1) * 4, `zone ${z} level`);
  ok(stageForDifficulty(boss(z), 'hell').hp > boss(z).hp * 2, 'hell scales');
}
// one swing never takes more than the strongest thing the story and Hell already throw
ok(Math.max(...STAGES.filter(s => s.zone === 10).flatMap(s => s.intents.filter(i => i.type === 'heavy').map(i => i.value))) < 460, 'zone 10 heavy hit');

// art: rows, material icons, set columns
const png = readFileSync('public/assets/enemies/minions-64.png');
ok(png.readUInt32BE(16) === 896 && png.readUInt32BE(20) === (15 + realmKinds.length) * 64, 'minion sheet has a row for each');
const art = read('src/graphics/winterArt.ts');
for (const k of realmKinds) ok(art.includes(`'${realmLoot(k)}'`), `${realmLoot(k)} has an icon`);
const cols = art.match(/const sets = \[([^\]]*)\]/)![1].split(',').map(x => x.trim().replace(/'/g, ''));
ok(JSON.stringify(cols) === JSON.stringify(Object.keys(GEAR_SETS)), 'set sheets follow GEAR_SETS');

// one set per zone, stronger each time, with a picture and a sound for its skill
const fx = read('src/graphics/setFx.ts'), cues = read('src/audio/cues.ts');
let last = 0;
for (let z = 6; z <= 10; z++) {
  const set = Object.values(GEAR_SETS).find(s => s.zone === z)!;
  ok(set && set.rarity === 'legendary', `zone ${z} set`);
  const it = ITEMS[`set_${set.id}_outfit`], sum = it.hp / 8 + it.atk + it.def + it.mag + it.crit;
  ok(set.power! > last, `zone ${z} set is stronger`); last = set.power!;
  ok(sum > 0 && it.dropZone === z, 'outfit exists');
}
for (const s of Object.values(GEAR_SETS)) if (!['cookieWall', 'hollyBloom'].includes(s.p3.kind)) {
  ok(fx.includes(`  ${s.p3.kind}: {`), `${s.p3.kind} is drawn`);
  ok(cues.includes(`set_${s.p3.kind}:`), `${s.p3.kind} is heard`);
}
console.log('zones 6-10 ok');
