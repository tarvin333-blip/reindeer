import assert from 'node:assert/strict';
import { addLight, ironWeight, lightCap } from '../src/data/classPower';
import { typicalHero } from '../src/data/typicalHero';
import { getPlayerStats, save } from '../src/state/saveStore';

assert.equal(ironWeight(100, 0), 100);
assert.equal(ironWeight(100, 80), 140);
assert.equal(ironWeight(100, 99999), 250, 'the shield part is capped');
assert.equal(ironWeight(100, -5), 100);
assert.equal(addLight(90, 50, 100), 100);
assert.equal(addLight(10, -5, 100), 10);
assert.ok(lightCap(200, true) < lightCap(200, false));
// it lifts a strike, it never replaces it: at most about two ATK (a cleared group alone is worth more than one)
for (let z = 1; z <= 10; z++) {
  Object.assign(save, typicalHero(z, 'vanguard'), { classId: 'vanguard' });
  const v = getPlayerStats();
  assert.ok(ironWeight(v.def, 0) < v.atk && ironWeight(v.def, 1e6) < v.atk * 2.2, 'vanguard zone ' + z);
  Object.assign(save, typicalHero(z, 'cleric'), { classId: 'cleric' });
  const c = getPlayerStats();
  assert.ok(lightCap(c.mag, false) < c.atk * 3.6, 'cleric zone ' + z);
}
console.log('class power ok');
