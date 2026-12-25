import assert from 'node:assert/strict';
import { DUO, helpAmount, isHelpColor, LOCK, lockNeed, raidOpen, raidPay, raidStage, raidZone, sharedHp, wakeNeed } from '../src/data/raid';

assert.equal(sharedHp(1000, 100, 57), 843);
assert.equal(sharedHp(1000, 700, 700), 0);
assert.equal(sharedHp(1000, -50, 0), 1000); // a healing boss never passes its maximum
assert.deepEqual([1, 2, 3, 4, 9].map(wakeNeed), [12, 18, 24, 30, 30]);
assert.ok(helpAmount('emerald', 12) > helpAmount('emerald', 6));
assert.equal(helpAmount('gold', 999), helpAmount('gold', 18));
assert.ok(isHelpColor('frost') && !isHelpColor('toString') && !isHelpColor(3));
assert.deepEqual([raidZone('x'), raidZone(-4), raidZone(99)], [1, 1, 10]);
for (let z = 1; z <= 10; z++) {
  const n = raidStage(z, 'normal'), h = raidStage(z, 'hard'), x = raidStage(z, 'hell');
  assert.ok(n.isBoss && n.hp > 0 && h.hp > n.hp && x.hp > h.hp, `zone ${z}`);
}
const fresh = { stars: {} }, mid = { stars: { 3: 3, 6: 1 } }, hard = { stars: { 3: 3 }, hardUnlocked: true, hardCleared: { 1: true } };
assert.ok(raidOpen(fresh, 1, 'normal') && !raidOpen(fresh, 2, 'normal') && !raidOpen(fresh, 1, 'hard'));
assert.ok(raidOpen(mid, 3, 'normal') && !raidOpen(mid, 4, 'normal'));
assert.ok(raidOpen(hard, 2, 'hard') && raidOpen(hard, 1, 'hell') && !raidOpen(hard, 2, 'hell'));
assert.deepEqual(raidPay(fresh, 8, 'hell'), { zone: 1, diff: 'normal' });
assert.deepEqual(raidPay(mid, 5, 'normal'), { zone: 3, diff: 'normal' });
assert.deepEqual(raidPay(hard, 2, 'hard'), { zone: 2, diff: 'hard' });
console.log('raid ok');
// PATCH 273: a team lock always asks for something that can be done
assert.deepEqual([0, 2, 4, 9, NaN].map(lockNeed), [3, 3, 4, 6, 3]);
assert.ok(LOCK.every > LOCK.time + 6 && LOCK.smash < 0.3 && DUO.window >= 6);
