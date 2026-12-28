import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRIKER_SHEET, STRIDE, pivots, swingPose } from '../src/graphics/strikerRig';

const png = readFileSync('public/' + STRIKER_SHEET);
assert.equal(png.readUInt32BE(16), STRIDE * 96);
assert.equal(png.readUInt32BE(20), 3 * 3 * 96);
assert.equal(pivots.length, 3 * STRIDE);
for (const [x, y, gripX, gripY, angle, back, scale] of pivots) {
  assert.ok(Math.abs(x) < 16 && Math.abs(y) < 8);
  assert.ok(gripX > 0 && gripX < 64 && gripY > 0 && gripY < 64);
  assert.ok(Number.isFinite(angle) && [0, 1].includes(back));
  assert.ok(scale > 0 && scale <= 100);
}
for (const cut of [0, 1, 2]) {
  const indices = Array.from({ length: 500 }, (_, t) => swingPose(cut, t));
  assert.ok(indices.every(i => Math.floor(i / STRIDE) === cut));
  for (let i = 4; i <= 12; i++) assert.ok(indices.includes(cut * STRIDE + i));
  assert.equal(indices[96], cut * STRIDE + 7);
  assert.equal(indices.includes(15), cut === 0);
}
