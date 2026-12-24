import assert from 'node:assert/strict';
import { armAngle, armHits, ARM_RX, beltPush, beltSpeed, beltWarns, STRIKE_EVERY, WARN } from '../src/explore/clockYard';
import { DARK, holds, LIGHTS, setIce, skyAt } from '../src/explore/mirrorIce';
import { ISLE_CHEST, islandWon, makeFloor, resumeFloor, shapeFloor, STAR_CHEST, WAVE_DONE, winWave, type Land } from '../src/explore/realmFloor';

const W = 64, H = 90, at = (x: number, y: number) => y * W + x;
function flood(kind: Uint8Array, start: number): Int16Array {
  const d = new Int16Array(kind.length).fill(-1), q = [start];
  d[start] = 0;
  for (const i of q) for (const o of [1, -1, W, -W]) if (!kind[i + o] && d[i + o] < 0) { d[i + o] = d[i] + 1; q.push(i + o); }
  return d;
}
/** A field with groves, an avenue north, warps, landmarks and chests: like the real maps, without drawing any. */
function land(zone: number, seed: number) {
  let s = seed * 7919 + 17;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const kind = new Uint8Array(W * H), trail = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || y < 26 || x > W - 3 || y > H - 3) kind[at(x, y)] = 1;
  for (let n = 0; n < 70; n++) { const cx = 4 + rnd() * 56, cy = 28 + rnd() * 54, r = 1 + rnd() * 3; for (let y = 27; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if (Math.hypot(x - cx, y - cy) < r) kind[at(x, y)] = 1; }
  for (let y = 26; y < H - 3; y++) for (const x of [32, 33]) { kind[at(x, y)] = 0; trail[at(x, y)] = 1; }
  const start = at(32, H - 5), goals = [at(32, 27)], p = (i: number) => ({ x: i % W * 16 + 8, y: (i / W | 0) * 16 + 8 });
  const plan = shapeFloor(zone, seed, kind, W, trail, start, goals, []);
  const dist = flood(kind, start), free: number[] = [];
  dist.forEach((v, i) => { if (v > 12 && !trail[i]) free.push(i); });
  const pick = () => p(free[Math.floor(rnd() * free.length)]);
  const st: Land = {
    zone, seed, kind, dist, gate: p(start), warps: [pick(), pick()], landmarks: [{ ...pick(), kind: 'hut' }], events: [pick(), pick()],
    chests: Array.from({ length: 14 }, (_, id) => ({ id, ...pick(), opened: false, lid: 0, raised: false })), hx: p(start).x, hy: p(start).y, path: [], walking: false, grace: 0
  };
  st.floor = makeFloor(st, W, trail, plan);
  return { st, start, goals, trail };
}
const tile = (o: { x: number; y: number }) => at(o.x >> 4, o.y >> 4);

let isles = 0, lakes = 0;
for (let seed = 1; seed <= 25; seed++) {
  // the same seed always gives the same floor; the way to the guardian stays open in every zone
  for (const z of [8, 9, 10]) {
    const a = land(z, seed), b = land(z, seed), d = flood(a.st.kind, a.start);
    assert.deepEqual(a.st.kind, b.st.kind);
    for (const g of a.goals) assert.ok(d[g] >= 0, `zone ${z} seed ${seed}: guardian cut off`);
    a.trail.forEach((v, i) => { if (v) assert.equal(a.st.kind[i], 0); });
  }
  // ── zone 8
  {
    const { st, start } = land(8, seed), { gates, arena } = st.floor!.stars!;
    for (const g of gates) { assert.equal(gates[gates[g.to].to], g, 'rings lead back'); assert.equal(gates[g.to].pair, g.pair); }
    if (arena) {
      isles++;
      const d = flood(st.kind, start), gold = gates.filter(g => g.pair === 2);
      assert.equal(gold.filter(g => d[g.tile] >= 0).length, 1, 'the island is only reached through its ring');
      for (let k = 0; k < 3; k++) assert.ok(d[tile(st.chests.find(c => c.id === STAR_CHEST + k)!)] < 0, 'no star chest without a fight');
      const inside = gold.find(g => d[g.tile] < 0)!;
      for (let n = 0; n <= 3; n++) {
        const e = flood(st.kind, inside.tile);
        for (let k = 0; k < 3; k++) assert.equal(e[tile(st.chests.find(c => c.id === STAR_CHEST + k)!)] >= 0, k < n, `after ${n} waves, chest ${k}`);
        assert.ok(e[tile(arena.spot)] >= 0);
        assert.equal(islandWon(st), n);
        if (n < 3) winWave(st);
      }
      const again = land(8, seed).st; // a resumed trip keeps its bridges
      resumeFloor(again, [WAVE_DONE, WAVE_DONE + 1]);
      assert.equal(islandWon(again), 2);
      const e = flood(again.kind, inside.tile);
      assert.deepEqual([0, 1, 2].map(k => e[tile(again.chests.find(c => c.id === STAR_CHEST + k)!)] >= 0), [true, true, false]);
    }
  }
  // ── zone 9
  {
    const { st, trail } = land(9, seed), y = st.floor!.yard!;
    y.on.forEach((v, i) => { if (v) { assert.equal(st.kind[i], 0); assert.equal(trail[i], 0); } });
    for (const w of [...st.warps, ...st.events]) assert.equal(y.on[tile(w)], 0, 'no belt under a warp or an event');
    const sunk = [...y.arms];
    for (const a of sunk) assert.equal(tile(a), tile(st.chests.find(c => c.id === a.chest)!));
  }
  // ── zone 10
  {
    const { st, start } = land(10, seed), m = st.floor!.mirror!;
    const reach = () => { const d = flood(st.kind, start); return m.islands.map((_, i) => d[tile(st.chests.find(c => c.id === ISLE_CHEST + i)!)] >= 0); };
    if (m.islands.length) lakes++;
    assert.ok(reach().every(v => !v), 'open water');
    setIce(st.kind, m, true);
    assert.ok(reach().every(v => v), 'frozen');
    setIce(st.kind, m, false);
    assert.ok(reach().every(v => !v));
  }
}
assert.ok(isles >= 12 && lakes >= 12, `star islands on ${isles}, lakes on ${lakes} of 25 maps`);

// ── belts: warn, brake, turn round, and a full cycle brings nobody anywhere
assert.ok(beltSpeed(5) > 0 && beltSpeed(5 + STRIKE_EVERY) < 0);
assert.ok(Math.abs(beltSpeed(STRIKE_EVERY)) < 1);
assert.ok(!beltWarns(STRIKE_EVERY - WARN - 0.1) && beltWarns(STRIKE_EVERY - WARN + 0.1));
let sum = 0;
for (let t = 0; t < STRIKE_EVERY * 2; t += 0.01) sum += beltSpeed(t) * 0.01;
assert.ok(Math.abs(sum) < 2);
assert.equal(beltPush(land(9, 3).st.floor!.yard!, W, 8, 8), null);
// ── arms: there is always time to step in behind one (both halves sweep, so half a turn is the period)
const arm = { x: 0, y: 0, chest: 1, turn: 1 as const, phase: 0 };
let safe = 0, run = 0, hub = 0;
for (let t = 0; t < 8; t += 0.02) {
  if (armHits(arm, t, 24, 0)) run = 0; else safe = Math.max(safe, run += 0.02);
  if (armHits(arm, t, 0, 6)) hub++;
}
assert.ok(safe > 1.2, 'gap ' + safe.toFixed(2));
assert.equal(hub, 0, 'the chest itself is safe');
assert.equal(armHits(arm, 0, ARM_RX + 6, 0), false);
assert.ok(armAngle(arm, 1) > armAngle(arm, 0));
// ── lights: long enough to cross, a clear warning before the ice goes
const cycle = LIGHTS + DARK;
for (const t of [0, cycle, cycle * 7]) { assert.equal(holds(t + 2), true); assert.equal(holds(t + LIGHTS + 1), false); assert.equal(skyAt(t + 2).lit, true); assert.equal(skyAt(t + LIGHTS + 1).lit, false); }
assert.ok(Math.abs(skyAt(10).left - (LIGHTS - 10)) < 0.01);
console.log('floors ok, star islands', isles, 'lakes', lakes);
