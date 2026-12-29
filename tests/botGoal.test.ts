import assert from 'node:assert/strict';
import { aimMet, aimSpot, BOSS_HP, bossWait, coinHaul, ITEM_HAUL } from '../src/data/botGoal';
import type { BotSpot } from '../src/data/botBrain';

const at = (kind: BotSpot['kind'], d: number, y = 500): BotSpot => ({ key: `${kind}${d}${y}`, kind, x: 0, y, d });
const from = { coins: 100, items: 2, level: 5 };
assert.equal(aimMet('coins', from, { ...from, coins: 100 + coinHaul(2) - 1 }, 2), '');
assert.ok(aimMet('coins', from, { ...from, coins: 100 + coinHaul(2) }, 2));
assert.ok(aimMet('items', from, { ...from, items: 2 + ITEM_HAUL }, 1));
assert.ok(aimMet('lv1', from, { ...from, level: 6 }, 1));
assert.equal(aimMet('lv3', from, { ...from, level: 7 }, 1), '');
assert.equal(aimMet('boss', from, { coins: 9999, items: 99, level: 20 }, 1), '');

const strong = { hp: 1, canBoss: true };
assert.equal(aimSpot('boss', [at('monster', 10), at('boss', 900)], strong)!.kind, 'boss');
assert.equal(aimSpot('boss', [at('boss', 900), at('monster', 10)], { ...strong, door: at('part', 300) })!.kind, 'part');
assert.equal(aimSpot('boss', [at('explore', 20, 900), at('explore', 400, 40)], strong)!.y, 40); // heads north
assert.equal(aimSpot('boss', [at('boss', 30), at('monster', 90)], { hp: 1, canBoss: false })!.kind, 'monster'); // trains first
assert.equal(aimSpot('items', [at('monster', 200), at('chest', 500)], strong)!.kind, 'chest');
assert.equal(aimSpot('lv1', [at('chest', 200), at('monster', 500)], strong)!.kind, 'monster');
// nothing left on the map: it says so, and does not circle
for (const aim of ['boss', 'coins', 'items', 'lv1'] as const) assert.equal(aimSpot(aim, [at('gate', 20), at('warp', 40)], strong), undefined);
// a shut gate: search round itself, not north
assert.equal(aimSpot('boss', [at('explore', 20, 900), at('explore', 400, 40)], { ...strong, hunt: true })!.y, 900);
// it says why the guardian waits
assert.equal(bossWait(9, 10, 0, 1), '');
assert.match(bossWait(7, 10, 0, 1), /LV\.8/);
assert.match(bossWait(9, 10, 11, 1), /won last time/);
assert.match(bossWait(9, 10, 0, BOSS_HP), /hurt/);
assert.equal(bossWait(9, 99, 0, 0.1), ''); // not seen yet
console.log('botGoal ok');
