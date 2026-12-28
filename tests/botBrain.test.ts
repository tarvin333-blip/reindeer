import assert from 'node:assert';
import { allowed, choose, errandPick, errands, pickSpot, weigh, type BotMemory, type BotSpot } from '../src/data/botBrain';

const m: BotMemory = { tries: {}, recent: [], stay: 0 };
for (const label of ['🗑 DELETE', 'SIGN IN', 'BOSS RAID', 'CHALLENGE', 'RANDOM MATCH', 'SETTINGS openSettings()', 'UPLOAD'])
  assert.equal(allowed({ key: label, label }), false, label);
for (const label of ['CLAIM', 'BACK TO CAMP', 'ENHANCE', 'FIGHT THE BOSS', 'ATTACK'])
  assert.equal(allowed({ key: label, label }), true, label);
const back = { key: 'closeFacilityDrawer()', label: 'BACK TO CAMP' };
assert(weigh(back, { ...m, stay: 20 }) > weigh(back, m));
assert(weigh({ key: 'a', label: 'UNITS' }, { ...m, tries: { a: 5 } }) < weigh({ key: 'b', label: 'UNITS' }, m));
assert.equal(choose([{ key: 'x', label: 'DELETE' }], m), undefined);
const spots: BotSpot[] = [{ key: 'g', kind: 'gate', x: 0, y: 0, d: 0 }, { key: 'm', kind: 'monster', x: 0, y: 0, d: 0 }];
assert.equal(pickSpot(spots, 0.1, false, () => 0.3)!.kind, 'gate');
assert.equal(pickSpot(spots, 1, false, () => 0.9)!.kind, 'monster');
const gate = { key: "walkToFacility('gate', true)", label: 'MAP' };
assert(weigh(gate, { ...m, idle: 30, tries: { [gate.key]: 20 } }) > 10, 'the way out never gets boring');
assert(weigh({ key: 'openQuestLog()', label: 'Suit Up DONE! tap to claim' }, { ...m, tries: { 'openQuestLog()': 9 } }) > 10);
const quiet = { claim: 0, gear: '', hp: 1, fights: 0, loot: 0, build: '', cook: '', visit: '', farm: false };
assert.deepEqual(errands(quiet).map(e => e.id), ['out']);
const skills = errands({ ...quiet, skill: { say: 'learn A', sign: 'a0', btn: "upgradeSkillClick\\('a'", sel: "selectGridItem\\('skill','a'" } })[0];
const inCabin = [{ key: "setCabinSubTab('skills')", label: 'SKILLS' }, { key: "upgradeSkillClick('a')", label: 'UNLOCK' }, { key: "upgradeSkillClick('b')", label: 'UNLOCK' }];
assert.equal(errandPick(inCabin, skills, {})!.button.key, "upgradeSkillClick('a')", 'the skill it decided on, not any');
assert.equal(errandPick([inCabin[2]], skills, {}), undefined, 'nothing else gets pressed');
assert.equal(choose([inCabin[1], { key: 'openFarm()', label: 'FARM' }], { tries: {}, recent: [], stay: 0 }), undefined, 'never spends by chance');
console.log('ok botBrain');
