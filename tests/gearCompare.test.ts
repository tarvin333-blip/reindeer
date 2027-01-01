import assert from 'node:assert/strict';
import { delta, gearScore, isUpgrade, setChanges } from '../src/data/gearCompare';
const a = { maxHp: 100, atk: 10, def: 5, mag: 5, crit: 5, spd: 10 };
assert.equal(delta(a, { ...a, spd: 10.3 }, 'spd'), 0.3);
assert.ok(isUpgrade(a, { ...a, atk: 12 }, []));
assert.ok(!isUpgrade(a, { ...a, atk: 12, def: 4 }, []), 'a falling number is no plain upgrade');
assert.ok(!isUpgrade(a, a, []));
assert.ok(!isUpgrade(a, { ...a, atk: 99 }, setChanges({ x: 2 }, { x: 1 })), 'losing a set step');
assert.deepEqual(setChanges({ x: 1 }, { x: 1, y: 1 }), []);
assert.deepEqual(setChanges({ x: 2 }, { x: 3 }), [{ id: 'x', from: 2, to: 3 }]);
assert.ok(gearScore({ ...a, atk: 20 }) > gearScore(a));
console.log('gearCompare ok');

// BEST follows the class: the same two items rank the other way round for a fighter and a mage
const blade = { ...a, atk: a.atk + 10 }, wand = { ...a, mag: a.mag + 10 };
assert.ok(gearScore(blade, { hp: 5, atk: 8, def: 4, mag: 4 }) > gearScore(wand, { hp: 5, atk: 8, def: 4, mag: 4 }));
assert.ok(gearScore(wand, { hp: 4, atk: 5, def: 4, mag: 8 }) > gearScore(blade, { hp: 4, atk: 5, def: 4, mag: 8 }));
