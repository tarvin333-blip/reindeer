import assert from 'node:assert';
import { autoPick, dumbPick, type AutoCell, type AutoPart } from '../src/data/autoPick';

const board = (): AutoCell[][] => Array.from({ length: 10 }, () => Array<AutoCell>(6).fill(null));
const red = (): AutoCell => ({ kind: 'unit', color: 'red' });

// a crash orb goes to its own colour
let g = board(); g[9][4] = red(); g[9][5] = red();
assert.ok(autoPick(g, [{ kind: 'crash', color: 'red' }], [0, 0, 0, 0, 0, 0])!.col >= 3);
// never onto the losing line while another column is free
g = board(); for (let r = 1; r < 10; r++) g[r][0] = red();
assert.notStrictEqual(autoPick(g, [{ kind: 'unit', color: 'red' }], [0, 0, 0, 0, 0, 0])!.col, 0);
// a sealed column is left alone, and a full board gives no move
assert.notStrictEqual(autoPick(board(), [{ kind: 'unit', color: 'red' }], [2, 0, 0, 0, 0, 0])!.col, 0);
assert.strictEqual(autoPick(board().map(r => r.map(red)), [{ kind: 'unit', color: 'red' }], [0, 0, 0, 0, 0, 0]), null);
console.log('ok autoPick');

// PATCH 320: the player's AUTO is dim but never suicidal
{
  const g = (): AutoCell[][] => Array.from({ length: 10 }, () => Array<AutoCell>(6).fill(null));
  const pair: AutoPart[] = [{ kind: 'unit', color: 'a' }, { kind: 'unit', color: 'b' }];
  const high = g(); for (let r = 2; r < 10; r++) high[r][0] = { kind: 'junk' };
  assert.equal(dumbPick(high, pair, [], () => 0), 'danger');
  const tall = g(); for (let r = 3; r < 10; r++) tall[r][0] = { kind: 'junk' };
  for (let i = 0; i < 20; i++) assert.ok((dumbPick(tall, pair, [], () => (i % 2 ? 0 : 0.2)) as number) >= 1, 'a random throw stays off the high column');
  const b = g(); b[9][1] = { kind: 'unit', color: 'a' };
  assert.equal(typeof dumbPick(b, pair, [], () => 0.9), 'number');
}
