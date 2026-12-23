import assert from 'node:assert/strict';
import { besideIce, boardMove, CLASS_BLOCK, IMBUE, imbueCount, imbueText, rockLandings, TOUCHES_BOARD } from '../src/data/classBlocks';
import { SKILLS } from '../src/data/skills';

// every skill that touches the board exists, belongs to a class that may, and never gets weaker
const all = Object.entries(SKILLS).flatMap(([cls, list]) => list.map(s => ({ cls, id: s.id, kind: s.kind })));
for (const [id, n] of Object.entries(IMBUE)) {
  const s = all.find(k => k.id === id);
  assert.ok(s && s.kind === 'active' && TOUCHES_BOARD.includes(s.cls as 'frost'), id);
  const move = boardMove(id);
  assert.ok(move && (CLASS_BLOCK[s.cls as 'frost'] ?? (s.cls === 'striker' ? 'cut' : 'light')) === move, id);
  assert.equal(n.length, 5);
  n.forEach((v, i) => assert.ok(i === 0 || v >= n[i - 1], id));
  assert.ok([1, 3, 4, 5].every(lv => imbueText(id, lv).length < 135));
}
assert.equal(imbueCount('va_slam', 0), 0);
assert.equal(imbueCount('va_slam', 2), 0);
assert.equal(imbueCount('va_slam', 3), 2);
assert.equal(imbueCount('st_flurry', 5), 4);
assert.equal(imbueCount('ar_pierce', 5), 0);
assert.match(imbueText('fr_lance', 1), /^LV\.3/);
assert.equal(imbueText('va_heavy', 3), '');
assert.match(imbueText('st_flurry', 3), /cuts 2 .*Next level: 3\.$/);
assert.ok(!imbueText('va_slam', 3).includes('Next level'));

// a rock falls through holes to the first block; two rocks of one column take two cells; an empty column = the floor
const grid = ['......', '#.....', '......', '#..#..', '#..#..', '#..#..'];
const filled = (r: number, c: number): boolean => grid[r][c] === '#';
assert.deepEqual(rockLandings([{ r: 1, c: 0 }], 6, filled), [{ r: 1, c: 0, to: 3 }]);
assert.deepEqual(rockLandings([{ r: 1, c: 3 }, { r: 2, c: 3 }], 6, filled), [{ r: 2, c: 3, to: 3 }, { r: 1, c: 3, to: 4 }]);
assert.deepEqual(rockLandings([{ r: 0, c: 5 }], 6, filled), [{ r: 0, c: 5, to: 6 }]);

// only the four sides count, and only ice
const g = [[null, { rim: 'ice' as const }, null], [{ rim: 'stone' as const }, {}, null], [null, null, null]];
assert.ok(besideIce(g, 1, 1));
assert.ok(!besideIce(g, 2, 0));
assert.ok(besideIce([[{ shell: 'ice' as const }, null]], 0, 1)); // ice round a merged block counts on every side of it
assert.ok(!besideIce(g, 1, 2));
console.log('class blocks ok');
