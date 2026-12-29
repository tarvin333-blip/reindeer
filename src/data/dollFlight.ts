/**
 * How a helper doll flies after its hero (PATCH 316, owner: "with a delay, not stuck to the hero, with magic dust along
 * its way"). Pure numbers, no canvas. It heads for where the hero WAS a moment ago, on a soft spring, so it is late to
 * leave, hurries, sails a little past and settles. While the hero stands it strolls about by itself.
 */
export const LAG = 0.3, BEHIND = 21, HOVER = 20, LOST = 130, STEP = 6;
const PULL = 26, DRAG = 6.4;
export interface Mote { x: number; y: number; vx: number; vy: number; t: number; life: number; big: boolean; tone: number; seed: number }
export interface Flight {
  x: number; y: number; vx: number; vy: number; face: number; faceS: number; flap: number; idle: number; gone: number;
  roam: { x: number; y: number } | null; roamAt: number; past: { t: number; x: number; y: number; f: number }[]; t: number; motes: Mote[];
}
export const newFlight = (x: number, y: number, f: number): Flight =>
  ({ x: x - f * BEHIND, y, vx: 0, vy: 0, face: f, faceS: f, flap: 0, idle: 0, gone: 0, roam: null, roamAt: 0, past: [], t: 0, motes: [] });

function mote(d: Flight, rnd: () => number, big: boolean, spread = 4): void {
  if (d.motes.length > 44) return;
  d.motes.push({
    x: d.x - Math.sign(d.vx || d.face) * 5 + (rnd() - 0.5) * spread * 2, y: d.y + 10 - HOVER + (rnd() - 0.3) * spread * 2,
    vx: d.vx * 0.14 + (rnd() - 0.5) * 8, vy: d.vy * 0.14 + (rnd() - 0.7) * 6, t: 0, life: 0.7 + rnd() * 0.7, big, tone: Math.floor(rnd() * 3), seed: rnd() * 6
  });
}

/** One frame. `hx, hy` = the hero, `f` = where the hero looks (1 or -1). */
export function fly(d: Flight, hx: number, hy: number, f: number, dt: number, rnd: () => number = Math.random): void {
  dt = Math.min(0.05, Math.max(0, dt));
  d.t += dt;
  const last = d.past[d.past.length - 1], still = !!last && Math.hypot(hx - last.x, hy - last.y) < 0.05;
  d.idle = still ? d.idle + dt : 0;
  d.past.push({ t: d.t, x: hx, y: hy, f });
  while (d.past.length > 2 && d.past[1].t <= d.t - LAG) d.past.shift();
  // warp stones, star gates: it does not cross the whole map, it pops up beside the hero
  if (Math.hypot(hx - d.x, hy - d.y) > LOST) {
    Object.assign(d, { x: hx - f * BEHIND, y: hy, vx: 0, vy: 0, roam: null, past: [{ t: d.t, x: hx, y: hy, f }] });
    for (let i = 0; i < 9; i++) mote(d, rnd, i % 3 === 0, 9);
  }
  const old = d.past[0];
  if (d.idle < 2.5) d.roam = null;
  else if (d.t > d.roamAt) {
    d.roamAt = d.t + 1.8 + rnd() * 2.2;
    const a = rnd() * Math.PI * 2, r = 20 + rnd() * 16;
    d.roam = rnd() < 0.35 ? null : { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.6 };
  }
  const tx = (d.roam ? hx + d.roam.x : old.x - old.f * BEHIND) + Math.sin(d.t * 1.3) * 3, ty = (d.roam ? hy + d.roam.y : old.y) + Math.sin(d.t * 2.1) * 2;
  const pull = d.roam ? PULL * 0.3 : PULL, drag = d.roam ? DRAG * 0.6 : DRAG;
  d.vx += ((tx - d.x) * pull - d.vx * drag) * dt;
  d.vy += ((ty - d.y) * pull - d.vy * drag) * dt;
  d.x += d.vx * dt; d.y += d.vy * dt;
  const v = Math.hypot(d.vx, d.vy);
  if (Math.abs(d.vx) > 9) d.face = Math.sign(d.vx); else if (v < 6 && Math.abs(hx - d.x) > 6) d.face = Math.sign(hx - d.x); // at rest it looks at its hero
  d.faceS += (d.face - d.faceS) * Math.min(1, dt * 12);
  d.flap += dt / (v > 40 ? 0.085 : 0.14);
  // dust by the way flown, never by the frame; a lone twinkle while it hovers
  d.gone += Math.max(v * dt, dt * 5);
  while (d.gone >= STEP) { d.gone -= STEP; mote(d, rnd, rnd() < 0.28); }
  for (let i = d.motes.length - 1; i >= 0; i--) {
    const m = d.motes[i];
    m.t += dt;
    if (m.t >= m.life) { d.motes.splice(i, 1); continue; }
    m.vx *= 1 - 1.6 * dt; m.vy += 13 * dt;
    m.x += (m.vx + Math.sin(m.t * 5 + m.seed) * 7) * dt; m.y += m.vy * dt;
  }
}
