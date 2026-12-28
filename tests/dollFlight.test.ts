/** The helper doll follows late, never sticks to the hero, never gets lost (PATCH 316). */
import assert from 'node:assert/strict';
import { fly, LOST, newFlight } from '../src/data/dollFlight';
let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, dt = 1 / 60;

const d = newFlight(0, 0, 1);
for (let i = 0; i < 60; i++) fly(d, 0, 0, 1, dt, rnd);
const rest = d.x; let hx = 0;
for (let i = 0; i < 12; i++) fly(d, hx += 1, 0, 1, dt, rnd); // 0.2 s at walking speed
assert.ok(Math.abs(d.x - rest) < 5, 'late to leave: ' + (d.x - rest));
let far = 0, most = 0;
for (let i = 0; i < 240; i++) { fly(d, hx += 1, 0, 1, dt, rnd); far = Math.max(far, hx - d.x); most = Math.max(most, d.motes.length); }
assert.ok(far > 35 && far < 90, 'trails behind but keeps up: ' + far);
assert.ok(most > 6 && most <= 45, 'leaves dust: ' + most);
let near = 999, wide = 0;
for (let i = 0; i < 1800; i++) { fly(d, hx, 0, 1, dt, rnd); if (i > 120) { const r = Math.hypot(d.x - hx, d.y); near = Math.min(near, r); wide = Math.max(wide, r); } }
assert.ok(wide < 60 && wide - near > 12, `strolls near a standing hero: ${near}-${wide}`);
fly(d, hx + LOST * 3, 0, 1, dt, rnd);
assert.ok(Math.abs(d.x - hx - LOST * 3) < 40, 'pops up after a warp');
console.log('doll ok');
