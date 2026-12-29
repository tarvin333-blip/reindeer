import assert from 'node:assert/strict';
import { lootKind, lootNeeds, sortLoot, MEALS, mealCost } from '../src/data/craft';

assert.equal(lootKind('bauble'), 'forge');
assert.equal(lootKind('crop_gold'), 'farm');
const [a] = Object.keys(mealCost(MEALS[0]).mats);
assert.equal(lootKind(a), 'monster');
assert.deepEqual(sortLoot([[a, 1], ['bauble', 9]], 'count').map(x => x[0]), ['bauble', a]);
const s = { coins: 0, stars: {}, loot: {}, bag: {}, inventory: [], classId: 'frost' };
assert.ok(lootNeeds(s, a).some(n => n.name === MEALS[0].name && n.need === 3));
assert.ok(!lootNeeds(s, a).some(n => /Set|Hood|Crown/.test(n.name)), 'set gear only after the guardian');
console.log('lootList ok');
