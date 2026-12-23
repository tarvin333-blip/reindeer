import assert from 'node:assert/strict';
import { besideIce, CLASS_BLOCK, IMBUE, imbueCount, imbueText, rockLandings } from '../src/data/classBlocks';
import { SKILLS } from '../src/data/skills';

// every skill that makes a class block exists, belongs to a class that has one, and never gets weaker
const all = Object.entries(SKILLS).flatMap(([cls, list]) => list.map(s => ({ cls, id: s.id, kind: s.kind })));
for (const [id, n] of Object.entries(IMBUE)) {
  const s = all.find(k => k.id === id);
  assert.ok(s && s.kind === 'active' && s.cls in CLASS_BLOCK, id);
  assert.equal(n.length, 5);
  n.forEach((v, i) => assert.ok(i === 0 || v >= n[i - 1], id));
  assert.ok(imbueText(id, 1).length < 125 && imbueText(id, 5).length < 125);
}
assert.equal(imbueCount('va_slam', 0), 0);
assert.equal(imbueCount('va_slam', 2), 0);
assert.equal(imbueCount('va_slam', 3), 2);
assert.equal(imbueCount('st_flurry', 5), 0);
assert.match(imbueText('fr_lance', 1), /^LV\.3/);
assert.equal(imbueText('va_heavy', 3), '');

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
assert.ok(!besideIce(g, 1, 2));
console.log('class blocks ok');
