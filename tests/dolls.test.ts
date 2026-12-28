/** Helper dolls (PATCH 318): price, small help, drops without doubles. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buyDoll, DOLL_WAIT, dollHelp, DOLLS, rollDoll, type DollStore } from '../src/data/dolls';
for (const d of DOLLS) {
  assert.ok(existsSync(`public/assets/dolls/${d.id}.png`), d.id);
  assert.equal(Object.keys(d.help).length, 1); assert.ok(Object.values(d.help)[0]! <= 8, 'help stays small');
  assert.ok(d.about.length <= 62 && d.does.length <= 28, d.id);
}
const s: DollStore = { coins: 5100 };
assert.equal(buyDoll(s, 'vesper'), false); assert.equal(s.coins, 5100);
assert.ok(buyDoll(s, 'pip')); assert.equal(s.coins, 100); assert.equal(dollHelp(s).xp, 5); assert.equal(buyDoll(s, 'pip'), false);
assert.equal(dollHelp({ coins: 0, doll: 'vesper', dolls: [] }).ult, 0, 'only a doll you own helps');
assert.equal(rollDoll(s, false, () => 0), null, 'only guardians');
let wins = 0; const got: string[] = [];
while (got.length < 5) { wins++; const d = rollDoll(s, true, () => 0.99); if (d) got.push(d.id); assert.ok(wins < 200); }
assert.equal(wins, 5 * (DOLL_WAIT + 1)); assert.equal(new Set([...got, 'pip']).size, 6, 'never a double');
assert.equal(rollDoll(s, true, () => 0), null); assert.equal(s.doll, 'pip', 'the chosen doll stays');
console.log('dolls ok');
