import assert from 'node:assert';
import { pickTarget, reserveFor, sellWanted, supplyWanted } from '../src/data/botPlan';
import { allowed, choose, errandPick, errands, pickSpot, weigh, wildsAnswers, type BotMemory, type BotSpot, botZone } from '../src/data/botBrain';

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
const quiet = { claim: 0, gear: '', hp: 1, fights: 0, build: '', cook: '', visit: '', farm: false };
assert.deepEqual(errands(quiet).map(e => e.id), ['out']);
const skills = errands({ ...quiet, skill: { say: 'learn A', sign: 'a0', btn: "upgradeSkillClick\\('a'", sel: "selectGridItem\\('skill','a'" } })[0];
const inCabin = [{ key: "setCabinSubTab('skills')", label: 'SKILLS' }, { key: "upgradeSkillClick('a')", label: 'UNLOCK' }, { key: "upgradeSkillClick('b')", label: 'UNLOCK' }];
assert.equal(errandPick(inCabin, skills, {})!.button.key, "upgradeSkillClick('a')", 'the skill it decided on, not any');
assert.equal(errandPick([inCabin[2]], skills, {}), undefined, 'nothing else gets pressed');
assert.equal(choose([inCabin[1], { key: 'openFarm()', label: 'FARM' }], { tries: {}, recent: [], stay: 0 }), undefined, 'never spends by chance');
const gearCands = [
  { id: 'near', worth: 30, now: 10, syn: 1, coins: 300, gems: 0, mats: {} },
  { id: 'far', worth: 40, now: 10, syn: 1, coins: 9000, gems: 0, mats: { x: 80 } },
  { id: 'meh', worth: 10.5, now: 10, syn: 1, coins: 1, gems: 0, mats: {} }];
const purse = { coins: 200, gems: 0, loot: {} };
assert.equal(pickTarget(gearCands, purse)!.id, 'near', 'the one within reach, not a tiny step');
assert.equal(reserveFor(gearCands[0], purse), 300, 'saves once it is close');
assert.equal(reserveFor(gearCands[1], purse), 0);
const pantry = { shopLv: 2, coins: 500, bag: {}, armed: 0, died: true, gemsShort: 0, reserve: 0 };
assert.equal(supplyWanted(pantry), 'heal_soup');
assert.equal(supplyWanted({ ...pantry, bag: { heal_soup: 3 } }), 'buff_crit');
assert.equal(supplyWanted({ ...pantry, bag: { heal_soup: 3 }, died: false }), undefined);
assert.equal(sellWanted({ a: 20, b: 9, enh_stone: 9 }, () => 5, id => id === 'enh_stone', { a: 6 }, true), 'b', 'keeps what the target needs');
const busy = errands({ ...quiet, sell: { say: 's', sign: '1', btn: 'x', sel: 'y' }, supply: { say: 'f', sign: '1', btn: 'x', sel: 'y' }, unit: { say: 'u', sign: '1', btn: 'x', sel: 'y' } });
assert.deepEqual(busy.map(e => e.id), ['sell', 'supplies', 'unit', 'out'], 'food before upgrades');
// the village gate asks GO HOME or STAY: only a bot that is going home says GO HOME
const asks = [{ key: 'a', label: 'GO HOME' }, { key: 'b', label: 'STAY' }];
assert.deepEqual(wildsAnswers(asks, false).map(o => o.label), ['STAY']);
assert.deepEqual(wildsAnswers(asks, true).map(o => o.label), ['GO HOME']);
assert.deepEqual(wildsAnswers([{ key: 'c', label: '🏠 RETURN TO VILLAGE (sell loot!)' }, { key: 'd', label: 'KEEP EXPLORING' }], false).map(o => o.label), ['KEEP EXPLORING']);
// the newest guardian still standing, not the trip left behind
assert.equal(botZone(10, z => z <= 4, z => z <= 3), 4);
assert.equal(botZone(10, z => z <= 4, () => true), 4);
assert.equal(botZone(10, z => z === 1, () => false), 1);
console.log('ok botBrain');
