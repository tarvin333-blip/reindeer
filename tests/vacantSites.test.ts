import assert from 'node:assert/strict';
import { siteLots, vacantSiteTiles } from '../src/explore/siteArt';

for (const count of [2, 3, 4]) for (let seed = 0; seed < 4; seed++) {
  const width = 64, kind = new Uint8Array(width * 90);
  const lots = siteLots(kind, new Uint8Array(kind.length), width, seed, [], count);
  assert.equal(lots.length, count);
  assert.deepEqual(vacantSiteTiles(lots, lots.map((_, j) => ({ id: 106 + j })), width), []);
  const active = [seed & 1];
  if (count >= 3) active.push(count === 4 && (seed & 2) ? 3 : 2);
  const vacant = vacantSiteTiles(lots, [{ id: 95 }, ...active.map(j => ({ id: 106 + j }))], width);
  assert.equal(vacant.length, (count - active.length) * 10);
  for (const i of vacant) {
    assert.equal(kind[i], 3);
    kind[i] = 0;
  }
  // Every remaining reservation must belong to a drawn event.
  const expected = new Uint8Array(kind.length);
  for (const j of active) {
    const { tx, ty } = lots[j];
    for (const row of [ty - 3, ty - 2]) expected.fill(3, row * width + tx - 2, row * width + tx + 3);
  }
  assert.deepEqual(kind, expected);
}
