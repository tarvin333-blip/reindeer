import assert from 'node:assert/strict';
import { pairs, pickCuts, pickLight, type PickCell } from '../src/data/boardPicks';

// letters = colours, # = junk a blade gets through, X = something it does not (orb, gear)
const board = (rows: string[]): (PickCell | null)[][] => rows.map(l => [...l].map(ch => ch === '.' ? null : ch === '#' ? { color: '', junk: true } : ch === 'X' ? { color: '' } : { color: ch, slot: ch.charCodeAt(0) - 65 }));
const none = new Set<string>();

assert.equal(pairs(board(['AA', 'AB']), none), 2);
assert.equal(pairs(board(['A.', 'B.', 'A.']), new Set(['1,0'])), 1);

// the lone block between two of one colour goes first, junk before a useless block, never an orb
assert.deepEqual(pickCuts(board(['A..', 'B..', 'A.C']), 1), [[1, 0]]);
assert.deepEqual(pickCuts(board(['...', '#..', 'A.C']), 1), [[1, 0]]);
assert.deepEqual(pickCuts(board(['X..']), 3), []);
assert.deepEqual(pickCuts(board(['AA.', 'AA.']), 4), []);
// a cut that would slide a group apart is refused: C under A, whose A neighbour would lose it
assert.deepEqual(pickCuts(board(['...', 'AAA', 'CDC']), 1), []);
assert.equal(pickCuts(board(['BCD', 'CDB', 'DBC']), 4).length, 4);

// on many random boards no cut ever costs the player a pair, unless it takes junk away
let seed = 5;
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let t = 0; t < 300; t++) {
  const h = Array.from({ length: 6 }, () => Math.floor(rnd() * 9));
  const g = board(Array.from({ length: 10 }, (_, r) => h.map(n => (r < 10 - n ? '.' : 'ABCD#X'[Math.floor(rnd() * 5.4)])).join('')));
  const cut = pickCuts(g, 4), gone = new Set(cut.map(p => p.join())), junk = cut.filter(([r, c]) => g[r][c]!.junk).length;
  assert.equal(gone.size, cut.length);
  assert.ok(pairs(g, gone) >= pairs(g, none) - junk);
  for (const [r, c] of cut) assert.ok(g[r][c]!.junk || g[r][c]!.color);
  // light: always more pairs than before, only blocks that stood alone, each once
  const lit = pickLight(g, 4), after = g.map(row => [...row]);
  assert.equal(new Set(lit.map(l => `${l.r},${l.c}`)).size, lit.length);
  for (const l of lit) after[l.r][l.c] = { color: 'ABCD'[l.slot], slot: l.slot };
  if (lit.length) assert.ok(pairs(after, none) > pairs(g, none));
}
// the block joins the bigger of its two neighbours, and two groups become one
assert.deepEqual(pickLight(board(['.B.', 'ACB', 'A.B']), 1), [{ r: 1, c: 1, slot: 1, size: 3 }]);
assert.deepEqual(pickLight(board(['AA', 'AA']), 2), []);
console.log('board picks ok');
