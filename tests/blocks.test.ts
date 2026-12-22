import assert from 'node:assert/strict';
import { SNOWBALL_MAX, age, cleansable, obstacleStats, remainingHp, type Obstacle } from '../src/battle/obstacleRules';
import { MONSTER_HAZARDS, hazOpText } from '../src/data/monsterHazards';

const make = (enemyType: Obstacle) => ({ enemyType, ...obstacleStats(enemyType) }) as { enemyType: Obstacle; hp: number; timer?: number };

// snowball: rests the turn it lands, then grows to its cap
const ball = make('snowball');
age(ball); assert.equal(ball.hp, 1);
for (let i = 0; i < 5; i++) age(ball);
assert.equal(ball.hp, SNOWBALL_MAX);
assert.equal(remainingHp('snowball', 3, false), 2);
assert.equal(remainingHp('snowball', 2, true), 0);

// gear: a blast of any size only loosens it, the next enemy turn tightens it
const gear = make('gear');
gear.hp = remainingHp('gear', gear.hp, true); assert.equal(gear.hp, 1);
assert.equal(remainingHp('gear', 1, true), 1);
age(gear); assert.equal(gear.hp, 2);

// ingot: soft for two player turns, then two hits
const ingot = make('ingot');
age(ingot); assert.equal(ingot.timer, 2);
assert.equal(remainingHp('ingot', ingot.hp, false), 0);
age(ingot); age(ingot);
assert.deepEqual([ingot.timer, ingot.hp], [0, 2]);
age(ingot); assert.equal(ingot.hp, 2);

assert.equal(cleansable('lantern'), true);
assert.equal(cleansable('gear'), false);
assert.equal(cleansable(undefined), false);

// every guardian of the ten playable zones carries a block of its own
const special = ['mould', 'snowball', 'gear', 'lantern', 'ingot', 'meteor', 'vineroot'];
for (const boss of ['ginger', 'snowman', 'nutcracker', 'icequeen', 'krampus', 'realm6', 'realm7', 'realm8', 'realm9', 'realm10']) {
  const own = MONSTER_HAZARDS[boss].moves.filter(m => 'kind' in m && special.includes(m.kind));
  assert.ok(own.length, boss);
  for (const m of MONSTER_HAZARDS[boss].moves) assert.ok(hazOpText(m).length < 17, hazOpText(m));
}
console.log('trick blocks ok');
