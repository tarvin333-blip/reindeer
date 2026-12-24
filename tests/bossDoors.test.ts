import assert from 'node:assert/strict';
import { BITE, clockTask, clockText, coolTime, DOOR_OPEN, DOOR_PART, DOORS, FACE, jailerStage, REHEAT, riddle, RIDDLES, SIGNS, signsFor, soupTime, toll, tooEarly, torchStage, torchTime } from '../src/data/bossDoors';
import { clearCourt, closeDoor, doorStep, makeDoor, openDoor, resumeDoor, tickDoor, type DoorHands, type DoorLand } from '../src/explore/bossDoor';
import { bank, cutPass } from '../src/explore/bossPass';

const W = 64, H = 90;
function flood(kind: Uint8Array, start: number): Int16Array {
  const d = new Int16Array(kind.length).fill(-1), q = [start];
  d[start] = 0;
  for (const i of q) for (const o of [1, -1, W, -W]) if (!kind[i + o] && d[i + o] < 0) { d[i + o] = d[i] + 1; q.push(i + o); }
  return d;
}
/** Groves, an avenue and the real northern pass; no drawing. */
function land(zone: number, seed: number) {
  let s = seed * 7919 + 17;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const kind = new Uint8Array(W * H), trail = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 2 || x > W - 3 || y > H - 3) kind[y * W + x] = 1;
  for (let n = 0; n < 90; n++) { const cx = 4 + rnd() * 56, cy = 28 + rnd() * 54, r = 1 + rnd() * 3; for (let y = 27; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if (Math.hypot(x - cx, y - cy) < r) kind[y * W + x] = 1; }
  for (let y = 27; y < H - 3; y++) for (const x of [31, 32, 33]) { kind[y * W + x] = 0; if (x === 32) trail[y * W + x] = 1; }
  const pass = cutPass(kind, trail, W, zone, seed), start = (H - 5) * W + 32;
  clearCourt(kind, trail, W, pass.mouth);
  let dist = flood(kind, start);
  for (let i = 0; i < kind.length; i++) if (!kind[i] && dist[i] < 0) kind[i] = 1;
  const free: number[] = [];
  dist.forEach((v, i) => { if (v > 12 && !trail[i] && i > (bank + 6) * W) free.push(i); });
  const pick = () => { const i = free[Math.floor(rnd() * free.length)]; return { x: i % W * 16 + 8, y: Math.floor(i / W) * 16 + 8 }; };
  const st: DoorLand = {
    zone, seed, kind, dist, reachable: [], gate: { x: 32 * 16 + 8, y: (H - 5) * 16 + 8 }, warps: [pick(), pick(), pick(), pick()], landmarks: [pick(), pick(), pick()],
    events: Array.from({ length: 8 }, (_, i) => ({ id: 100 + i, ...pick() })), chests: Array.from({ length: 14 }, pick), monsters: Array.from({ length: 30 }, pick), pass,
    hx: 0, hy: 0, path: [], walking: false, grace: 0
  };
  dist.forEach((v, i) => { if (v >= 0) st.reachable.push(i); });
  st.door = makeDoor(st, W, trail);
  closeDoor(st);
  return { st, start, boss: 9 * W + 32 };
}
const log: string[] = [];
const hands: DoorHands = { say: t => log.push(t), gate: () => log.push('GATE'), witness: i => log.push(`CLOCK ${i}`), mark: id => log.push(`#${id}`), opened: () => log.push('OPENED'), changed() {}, look() {} };

const WANT: Record<number, number> = { 1: 4, 2: 0, 3: 4, 4: 1, 5: 0, 6: 1, 7: 0, 8: 4, 9: 2, 10: 4 };
for (let zone = 1; zone <= 10; zone++) for (let seed = 1; seed <= 15; seed++) {
  const { st, start, boss } = land(zone, seed), d = st.door!, tag = `zone ${zone} seed ${seed}`;
  assert.equal(d.parts.length, WANT[zone], `${tag}: every part has a place`);
  const shut = flood(st.kind, start);
  assert.ok(shut[boss] < 0, `${tag}: a shut gate really blocks the pass`);
  assert.ok(shut[d.front] >= 0, `${tag}: the gate itself can be reached`);
  for (const p of d.parts) assert.ok([0, 1, -1, W, -W].some(o => shut[p.tile + o] >= 0), `${tag}: ${p.kind} ${p.i} can be reached while the gate is shut`);
  for (const p of [...st.warps, ...st.chests, ...st.events, ...st.landmarks]) assert.ok(shut[(p.y >> 4) * W + (p.x >> 4)] >= 0, `${tag}: nothing else is cut off`);
  if (zone === 5) assert.ok(shut[(d.guard!.y >> 4) * W + (d.guard!.x >> 4)] >= 0, `${tag}: the Jailer can be reached`);
  if (d.aide) assert.ok(shut[((d.aide.y + 4) >> 4) * W + (d.aide.x >> 4)] >= 0, `${tag}: the keeper can be reached`);
  for (const a of d.parts) for (const b of d.parts) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 60, `${tag}: parts lie apart`);
  // the same seed gives the same gate
  assert.deepEqual(land(zone, seed).st.door!.parts.map(p => p.tile), d.parts.map(p => p.tile));
  // open it, let the wings move, walk through
  st.hx = d.x; st.hy = d.y + 60;
  openDoor(st, hands);
  for (let i = 0; i < 60; i++) tickDoor(st, W, 0.05, hands);
  assert.ok(flood(st.kind, start)[boss] >= 0, `${tag}: an open gate leads to the guardian`);
  // resumed trips keep what was done
  const b = land(zone, seed).st;
  resumeDoor(b, [DOOR_OPEN]);
  assert.ok(b.door!.open && flood(b.kind, start)[boss] >= 0, `${tag}: stays open after a resume`);
  const c = land(zone, seed).st;
  resumeDoor(c, [3, 101]);
  assert.ok(!c.door!.open && c.door!.done === 0);
}
// a guardian beaten on this trip never stands behind a shut gate
{ const b = land(1, 3).st; resumeDoor(b, [300]); assert.ok(b.door!.open); }
// maps without the pass (very old trips) get no gate
{ const { st } = land(1, 1); st.pass = undefined; assert.equal(makeDoor(st, W, new Uint8Array(W * H)), undefined); }

// ── zone 1: three levers are not enough; progress survives a resume
{
  const { st } = land(1, 7), d = st.door!;
  for (const p of d.parts.slice(0, 3)) { st.hx = p.x; st.hy = p.y + 15; tickDoor(st, W, 0.016, hands); }
  assert.equal(d.done, 3); assert.ok(!d.open);
  const again = land(1, 7).st; resumeDoor(again, [DOOR_PART, DOOR_PART + 2]);
  assert.equal(again.door!.done, 2); assert.ok(again.door!.parts[0].done && !again.door!.parts[1].done);
  st.hx = d.parts[3].x; st.hy = d.parts[3].y + 15; tickDoor(st, W, 0.016, hands);
  assert.ok(d.open); assert.equal(log[log.length - 1], 'OPENED');
  assert.ok(st.kind[d.tiles[0]], 'the wings wait until somebody sees them');
}
// ── zone 4: hot soup opens, cold soup costs only another walk
{
  const { st } = land(4, 5), d = st.door!, pot = d.parts[0];
  const take = () => { st.hx = pot.x; st.hy = pot.y + 60; tickDoor(st, W, 0.01, hands); st.hy = pot.y + 15; tickDoor(st, W, 0.01, hands); };
  take(); assert.equal(d.carry?.kind, 'soup');
  st.hy = pot.y + 60;
  for (let t = 0; t < 90; t += 0.5) tickDoor(st, W, 0.5, hands);
  assert.equal(d.carry, undefined); assert.equal(d.misses, 1);
  take(); st.hx = d.aide!.x; st.hy = d.aide!.y + 4; tickDoor(st, W, 0.01, hands);
  assert.ok(d.open);
  for (const tiles of [20, 30, 46]) { assert.ok(soupTime(tiles, 0) > tiles * 16 / 78 * 1.6, 'a straight walk leaves room for a fight or a wrong turn'); assert.ok(soupTime(tiles, 1) > soupTime(tiles, 0)); }
  assert.ok(toll('normal') < toll('hard') && toll('hard') < toll('hell'));
}
// ── zone 6: cold iron is refused, lava heats it again, however long it takes
{
  const { st } = land(6, 5), d = st.door!, cart = d.parts[0];
  st.magma = { hot: new Uint8Array(W * H), cliff: new Uint8Array(W * H) };
  st.hx = cart.x; st.hy = cart.y + 15; tickDoor(st, W, 0.01, hands);
  assert.equal(d.carry?.kind, 'iron');
  st.hy = cart.y + 60; for (let t = 0; t < 60; t++) tickDoor(st, W, 1, hands);
  st.hx = d.aide!.x; st.hy = d.aide!.y + 4; tickDoor(st, W, 0.01, hands);
  assert.ok(!d.open && d.carry); assert.equal(log[log.length - 1], 'GATE');
  st.hx = cart.x; st.hy = cart.y + 60; st.magma.hot[(st.hy >> 4) * W + (st.hx >> 4)] = 1;
  for (let t = 0; t <= REHEAT + 0.2; t += 0.1) tickDoor(st, W, 0.1, hands);
  st.hx = d.aide!.x; st.hy = d.aide!.y + 4; tickDoor(st, W, 0.01, hands);
  assert.ok(d.open);
  assert.ok(coolTime(20) * (1 - 0.35) > 20 * 16 / 78, 'the bar stays hot from the nearest lava to the anvil');
}
// ── zone 7: every question has one right answer, all come before one repeats
{
  assert.ok(RIDDLES.length >= 20);
  for (const seed of [1, 77, 912345]) {
    const asked = Array.from({ length: RIDDLES.length }, (_, n) => riddle(seed, n));
    assert.equal(new Set(asked.map(r => r.q)).size, RIDDLES.length);
    for (const r of asked) { assert.equal(new Set(r.a).size, 3); assert.equal(r.a[r.right], RIDDLES.find(o => o.q === r.q)!.a[0]); }
    assert.ok(new Set(asked.map(r => r.right)).size === 3, 'the right answer moves about');
  }
  for (const r of RIDDLES) { assert.ok(r.q.length <= 95, r.q); for (const a of r.a) assert.ok(a.length <= 42, a); }
  assert.ok(BITE < 0.1);
}
// ── zone 8: four different signs, exactly one matches the gate and lands behind it
for (let seed = 1; seed < 60; seed++) {
  const s = signsFor(seed);
  assert.equal(new Set(s.rings).size, 4); assert.ok(s.rings.includes(s.gate));
}
for (const s of SIGNS) for (const [a, b] of s.lines) assert.ok(s.stars[a] && s.stars[b]);
{
  const { st } = land(8, 9), d = st.door!;
  st.floor = { keep: new Uint8Array(W * H) } as DoorLand['floor'];
  const wrong = d.parts.find(p => p.sign !== d.sign)!, right = d.parts.find(p => p.sign === d.sign)!;
  st.hx = wrong.x; st.hy = wrong.y; tickDoor(st, W, 0.01, hands);
  assert.ok(st.floor!.jump?.land && !d.open);
  st.floor!.jump = undefined; st.hx = right.x; st.hy = right.y; right.armed = true; tickDoor(st, W, 0.01, hands);
  const to = st.floor!.jump!.land!;
  assert.ok(d.open); assert.equal(st.kind[(to.y >> 4) * W + (to.x >> 4)], 0); assert.ok(to.y < d.foot, 'behind the gate');
}
// ── zone 9: both old clocks lead to the same right time
for (let seed = 1; seed < 300; seed++) {
  const c = clockTask(seed);
  assert.ok(c.time % 15 === 0 && c.time < FACE);
  const [f, s] = c.witnesses, fast = Number(/(\d+) hour/.exec(f.says)![1]) * 60, slow = Number(/(\d+) minutes/.exec(s.says)![1]);
  assert.equal((f.shows - fast + FACE) % FACE, c.time); assert.equal((s.shows + slow) % FACE, c.time);
  assert.ok(tooEarly((c.time + FACE - 15) % FACE, c.time)); assert.ok(!tooEarly((c.time + 15) % FACE, c.time));
}
assert.equal(clockText(0), '12:00'); assert.equal(clockText(195), '3:15');
// ── zones 2 and 5: fights
assert.ok(torchTime(1) > torchTime(0));
{ const s = torchStage(0, 0); assert.equal(s.hurry?.left, torchTime(0)); assert.ok(!s.isBoss); }
{ const j = jailerStage(5); assert.ok(!j.isBoss && j.captain && j.artId === undefined, 'the Jailer never counts as a zone clear'); assert.ok(j.intents.some(i => i.type === 'heavy')); }
for (let z = 1; z <= 10; z++) assert.ok(DOORS[z].how.length < 330);
// a step that is done twice counts once
{ const { st } = land(3, 2); doorStep(st, 1, hands); doorStep(st, 1, hands); assert.equal(st.door!.done, 1); }
console.log('boss doors ok');
