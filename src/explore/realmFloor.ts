/**
 * Floor mechanics of zones 8-10 (PATCH 253) in one place, so the Wilds scene only calls make / bake / tick / draw.
 * They change how the whole map is walked: jump and fight (8), wait for the clock (9), wait for the lights (10).
 */
import { SFX } from '../audio/sfx';
import { bumpQuest } from '../state/questState';
import { armHits, bakeYard, beltPush, beltSpeed, drawArm, drawBelts, makeYard, STRIKE_EVERY, warmYard, ARM_HURT, ARM_RX, type Yard } from './clockYard';
import { bakeIce, carveLake, drawIce, drawLightsInSky, FADE, glide, GLIDE, holds, makeMirror, setIce, skyAt, warmMirror, WET, type Mirror } from './mirrorIce';
import { carveIsland, drawGate, drawIris, drawIsland, GATE_COL, ISLAND, jumpPose, JUMP, lightStars, makeStars, paveIsland, SWITCH, type Stars } from './starGates';

type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
export interface Floor { stars?: Stars; yard?: Yard; mirror?: Mirror; /** tiles that must stay clear of props and events */ keep: Uint8Array; jump?: { to: number; t: number; pair: number; /** a silver ring lands here instead of at a twin */ land?: Point }; fling?: { x: number; y: number; t: number }; altar: boolean; steps: number }
/** The part of the expedition the floor needs. */
export interface Land {
  zone: number; seed: number; kind: Uint8Array; dist: Int16Array; gate: Point; warps: Point[]; landmarks: (Point & { kind: string })[];
  events: Point[]; chests: (Point & { id: number; opened: boolean; lid: number; raised: boolean })[];
  hx: number; hy: number; path: Point[]; walking: boolean; grace: number; floor?: Floor;
}
export interface Hands {
  /** moves the hero as far as the ground allows */
  push(dx: number, dy: number): boolean;
  /** share of max HP; returns the HP really lost */
  hurt(part: number): number;
  say(text: string): void;
  look(): void;
  /** the map changed: redraw the minimap, throw away a path that no longer works */
  changed(): void;
  trial(wave: number): void;
}
/** Chests that only this zone's trick can reach. Their ids stay clear of the seeded ones. */
export const STAR_CHEST = 20, ISLE_CHEST = 30, WAVE_DONE = 520;

const T = 16;
/** Where the island (zone 8) or the lakes (zone 10) went, in tiles. */
export type FloorPlan = Point[];
/**
 * Cuts the big pieces into the land before anything is placed on it. Whatever the hero needs (`goals`) stays connected
 * to the village; corners that get cut off are filled in.
 */
export function shapeFloor(zone: number, seed: number, kind: Uint8Array, cols: number, trail: Uint8Array, start: number, goals: number[], avoid: (Point & { rx: number; ry: number })[]): FloorPlan {
  const plan: FloorPlan = [], rows = kind.length / cols;
  if (zone !== 8 && zone !== 10) return plan;
  let s = (seed ^ 0x2f6b1) >>> 0;
  const rnd = (): number => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const W = ISLAND[0].length, H = ISLAND.length;
  const flood = (k: Uint8Array): Uint8Array => {
    const seen = new Uint8Array(k.length), q = [start];
    seen[start] = 1;
    for (const i of q) for (const d of [1, -1, cols, -cols]) if (!k[i + d] && !seen[i + d]) { seen[i + d] = 1; q.push(i + d); }
    return seen;
  };
  const spots: { x: number; y: number; rx: number; ry: number; cost: number }[] = [];
  for (let y = 34; y < rows - 11; y++) for (let x = 9; x < cols - 9; x++) {
    const rx = zone === 8 ? W / 2 : 5.4 + rnd() * 1.4, ry = zone === 8 ? H / 2 : 4 + rnd() * 0.8;
    if (y - ry < 27 || y + ry > rows - 9 || avoid.some(a => Math.abs(a.x - x) < a.rx + rx && Math.abs(a.y - y) < a.ry + ry)) continue;
    let free = 0, ok = true;
    for (let v = Math.floor(y - ry); ok && v <= y + ry; v++) for (let u = Math.floor(x - rx); u <= x + rx; u++) {
      const i = v * cols + u;
      if (trail[i] || kind[i] === 3) { ok = false; break; }
      if (!kind[i]) free++;
    }
    if (ok) spots.push({ x, y, rx, ry, cost: free + rnd() * 24 });
  }
  spots.sort((a, b) => a.cost - b.cost);
  const want = zone === 8 ? 1 : 3;
  let tries = 0;
  for (const p of spots) {
    if (plan.length === want || tries > 90) break;
    if (plan.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 16)) continue;
    tries++;
    const k = kind.slice(), corner = { x: p.x - (W >> 1), y: p.y - (H >> 1) };
    if (zone === 8) carveIsland(k, cols, corner.x, corner.y); else carveLake(k, cols, p.x, p.y, p.rx, p.ry);
    const seen = flood(k);
    if (goals.some(g => !seen[g])) continue;
    let cut = 0, shore = false;
    const lost: number[] = [];
    for (let i = 0; i < k.length; i++) {
      if (k[i] === 2 && kind[i] !== 2 && !shore) shore = [1, -1, cols, -cols].some(d => seen[i + d]);
      const x = i % cols, y = Math.floor(i / cols), own = zone === 8 ? x >= corner.x && x < corner.x + W && y >= corner.y && y < corner.y + H : Math.abs(x - p.x) < 2 && y <= p.y && y >= p.y - 1;
      if (!k[i] && !seen[i] && !own && !plan.some(o => zone === 10 && Math.abs(x - o.x) < 2 && y <= o.y && y >= o.y - 1)) { cut++; lost.push(i); }
    }
    if (cut > 40 || (zone === 10 && !shore)) continue;
    for (const i of lost) k[i] = 1;
    kind.set(k);
    plan.push(zone === 8 ? corner : { x: p.x, y: p.y });
  }
  return plan;
}

export function makeFloor(st: Land, cols: number, trail: Uint8Array, plan: FloorPlan): Floor | undefined {
  if (st.zone < 8 || st.zone > 10) return undefined;
  const { kind, dist, seed } = st, f: Floor = { keep: new Uint8Array(kind.length), altar: true, steps: 0 };
  const sites = [st.gate, ...st.warps, ...st.events, ...st.landmarks], busy = [...sites, ...st.chests];
  const chest = (id: number, p: Point): void => { st.chests.push({ id, x: p.x, y: p.y, opened: false, lid: 0, raised: false }); };
  const mark = (i: number, rx: number, ry: number): void => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) f.keep[i + y * cols + x] = 1; };
  if (st.zone === 8) {
    f.stars = makeStars(kind, dist, cols, seed, busy, trail, plan[0]);
    for (const g of f.stars.gates) mark(g.tile, 2, 2);
    f.stars.arena?.bridges.forEach((b, i) => chest(STAR_CHEST + i, b.chest));
  } else if (st.zone === 9) {
    f.yard = makeYard(kind, dist, cols, seed, busy, st.chests, trail);
    f.yard.on.forEach((v, i) => { if (v) f.keep[i] = 1; });
    for (const a of f.yard.arms) mark((a.y >> 4) * cols + (a.x >> 4), 3, 2);
  } else {
    f.mirror = makeMirror(kind, cols, st.landmarks.filter(l => l.kind === 'spring'), plan);
    f.mirror.shore = { x: st.hx, y: st.hy };
    f.mirror.islands.forEach((p, i) => { chest(ISLE_CHEST + i, p); mark((p.y >> 4) * cols + (p.x >> 4), 2, 2); });
  }
  return f;
}
export function bakeFloor(c: C, st: Land, pool: string[]): void {
  const f = st.floor;
  if (f?.stars?.arena) paveIsland(c, f.stars.arena);
  if (f?.yard) { bakeYard(c, f.yard); warmYard(); }
  if (f?.mirror) { bakeIce(c, f.mirror, pool); warmMirror(); }
}
/** A resumed trip: the waves that were already won. */
export function resumeFloor(st: Land, used: number[]): void {
  const a = st.floor?.stars?.arena;
  if (a) lightStars(st.kind, a, [0, 1, 2].filter(i => used.includes(WAVE_DONE + i)).length, true);
  for (const arm of st.floor?.yard?.arms ?? []) if (st.chests.find(c => c.id === arm.chest)?.opened) arm.rest = 0;
}
export const FLOOR_TIP: Record<number, string> = {
  8: 'Star rings come in pairs: step in, step out far away. Gold leads to a trial!',
  9: 'Belts carry you and turn round when the clock strikes. Mind the gold arms!',
  10: 'Northern lights freeze the lakes. Cross before the ice breaks!'
};
export const islandWon = (st: Land): number => st.floor?.stars?.arena?.lit ?? 0;
export function winWave(st: Land): number {
  const a = st.floor?.stars?.arena;
  if (!a || a.lit >= 3) return 3;
  lightStars(st.kind, a, a.lit + 1);
  st.floor!.altar = false;
  return a.lit;
}

const onIce = (st: Land, cols: number, x = st.hx, y = st.hy): boolean => !!st.floor?.mirror?.on[(y >> 4) * cols + (x >> 4)];
/** The tile under a monster's next step is ice: it stays on the shore. */
export const icy = (st: Land, cols: number, x: number, y: number): boolean => onIce(st, cols, x, y);
export const surfaceSpeed = (st: Land, cols: number): number => onIce(st, cols) ? GLIDE : 1;
export const jumping = (st: Land): boolean => !!st.floor?.jump || !!st.floor?.fling;
/** On ice the stick only sets where the hero wants to go; the ice decides how fast that happens. */
export function iceMove(st: Land, cols: number, wx: number, wy: number, dt: number, tight: boolean, h: Hands): boolean {
  const m = st.floor?.mirror;
  if (!m) return false;
  if (!onIce(st, cols)) { m.vx = wx; m.vy = wy; return false; }
  glide(m, wx, wy, dt, tight);
  const x = st.hx, y = st.hy;
  if (m.vx || m.vy) h.push(m.vx * dt, m.vy * dt);
  if (Math.abs(st.hx - x) < 0.001) m.vx = 0;
  if (Math.abs(st.hy - y) < 0.001) m.vy = 0;
  m.ride += Math.hypot(st.hx - x, st.hy - y);
  if (m.ride > 96) { bumpQuest('ice_glide', Math.floor(m.ride / 16)); m.ride %= 16; }
  return true;
}

/** Returns true while the floor has taken over and the hero cannot be steered. */
export function tickFloor(st: Land, cols: number, dt: number, near: (x: number, y: number) => boolean, monsters: (Point & { dead: boolean; boss?: boolean })[], carry: (m: Point, dx: number, dy: number) => void, h: Hands): boolean {
  const f = st.floor;
  if (!f) return false;
  if (f.stars) {
    const { gates, arena } = f.stars;
    if (f.jump) {
      const before = f.jump.t, { land } = f.jump, g = gates[f.jump.to];
      f.jump.t += dt / 0.95;
      if (before < SWITCH && f.jump.t >= SWITCH) {
        if (land) { st.hx = land.x; st.hy = land.y; } else { st.hx = g.x; st.hy = g.y + 5; g.armed = false; }
        h.look();
      }
      st.grace = Math.max(st.grace, 1.6);
      if (f.jump.t >= JUMP) { f.jump = undefined; bumpQuest('star_gate'); }
      return true;
    }
    for (const g of gates) {
      const d = Math.hypot(g.x - st.hx, g.y - st.hy);
      if (d > 26) g.armed = true;
      else if (d < 11 && g.armed && g.to >= 0) {
        f.jump = { to: g.to, t: 0, pair: g.pair };
        st.path = []; st.walking = false;
        SFX.wind(900, 0.3, 1.35, 0.45, 0.4);
        return true;
      }
    }
    if (arena) {
      for (const b of arena.bridges) if (b.t >= 0) b.t += dt;
      const d = Math.hypot(arena.spot.x - st.hx, arena.spot.y - st.hy);
      if (d > 30) f.altar = true;
      if (f.altar && d < 13 && arena.lit < 3) { f.altar = false; h.trial(arena.lit + 1); }
    }
  }
  if (f.yard) {
    const y = f.yard, turn = Math.floor(y.clock / STRIKE_EVERY);
    y.clock += dt;
    y.roll += beltSpeed(y.clock) * dt;
    y.dizzy = Math.max(0, y.dizzy - dt);
    if (Math.floor(y.clock / STRIKE_EVERY) !== turn && y.belts.some(b => near((b.x + (b.across ? b.len / 2 : 1)) * T, (b.y + (b.across ? 1 : b.len / 2)) * T))) SFX.crunch(0);
    const p = beltPush(y, cols, st.hx, st.hy);
    if (p) {
      const x0 = st.hx, y0 = st.hy;
      h.push(p.x * dt, p.y * dt);
      f.steps += Math.hypot(st.hx - x0, st.hy - y0);
      if (f.steps > 96) { bumpQuest('belt_ride', Math.floor(f.steps / 16)); f.steps %= 16; }
      if (st.path.length && Math.hypot(st.path[0].x - st.hx, st.path[0].y - st.hy) > 22) h.changed();
    }
    for (const m of monsters) { if (m.dead || m.boss) continue; const q = beltPush(y, cols, m.x, m.y); if (q) carry(m, q.x * dt, q.y * dt); }
    for (const a of y.arms) {
      if (a.rest !== undefined) continue;
      if (st.chests.find(c => c.id === a.chest)?.opened) { a.rest = y.clock; continue; }
      if (y.dizzy > 0 || !armHits(a, y.clock, st.hx, st.hy)) continue;
      const th = Math.atan2(st.hy - a.y, st.hx - a.x), out = ARM_RX + 20 - Math.hypot(st.hx - a.x, st.hy - a.y);
      f.fling = { x: Math.cos(th) * out - Math.sin(th) * a.turn * 14, y: Math.sin(th) * out + Math.cos(th) * a.turn * 14, t: 0 };
      y.dizzy = 1.5;
      st.path = []; st.walking = false;
      const lost = h.hurt(ARM_HURT);
      SFX.hit(1);
      h.say(`The arm knocks you off the plate!${lost ? ` -${lost} HP` : ''}`);
    }
    if (f.fling) { // eased flight, stopped by walls
      const k0 = 1 - (1 - f.fling.t) ** 3;
      f.fling.t = Math.min(1, f.fling.t + dt / 0.34);
      const k = 1 - (1 - f.fling.t) ** 3 - k0;
      h.push(f.fling.x * k, f.fling.y * k);
      if (f.fling.t >= 1) f.fling = undefined;
      return true;
    }
  }
  if (f.mirror) {
    const m = f.mirror, was = m.frozen;
    m.clock += dt;
    const now = holds(m.clock);
    if (now !== was) {
      const wet = !now && onIce(st, cols), seen = m.pools.some(p => near(p.x + p.w / 2, p.y + p.h / 2));
      setIce(st.kind, m, now);
      if (now && seen) SFX.frost(0, 1100);
      if (!now && seen) SFX.iceShatter(0, wet ? 0.5 : 0.34);
      if (wet) {
        const from = { x: st.hx, y: st.hy };
        st.hx = m.shore.x; st.hy = m.shore.y;
        m.vx = m.vy = 0;
        m.splash = { ...from, t: 0 };
        st.grace = Math.max(st.grace, 2);
        const lost = h.hurt(WET);
        h.say(`The ice breaks! You climb ashore, cold and wet.${lost ? ` -${lost} HP` : ''}`);
      }
      h.changed();
    }
    if (m.splash && (m.splash.t += dt) > 0.7) m.splash = undefined;
    if (!onIce(st, cols)) m.shore = { x: st.hx, y: st.hy };
  }
  return false;
}

// ───────────────────────── drawing ─────────────────────────
export interface View { x: number; y: number; w: number; h: number; t: number }
/** Flat things under everybody's feet. */
export function floorGround(c: C, st: Land, cols: number, v: View): void {
  const f = st.floor;
  if (f?.stars?.arena) drawIsland(c, f.stars.arena, v.x, v.y, v.w, v.h, cols, v.t);
  if (f?.yard) {
    drawBelts(c, f.yard, v.x, v.y, v.w, v.h, v.t);
    for (const a of f.yard.arms) if (Math.abs(a.x - v.x - v.w / 2) < v.w / 2 + 50 && Math.abs(a.y - v.y - v.h / 2) < v.h / 2 + 50) drawArm(c, a, a.rest ?? f.yard.clock, a.x - v.x, a.y - v.y);
  }
  if (f?.mirror) {
    drawIce(c, f.mirror, v.x, v.y, v.w, v.h, v.t);
    const s = f.mirror.splash;
    if (s) for (let i = 0; i < 12; i++) { // ring and drops
      const k = s.t / 0.7, a = i / 12 * Math.PI * 2, r = 5 + k * 18;
      c.fillStyle = i % 2 ? '#ffffff' : '#a9dff5';
      c.fillRect(Math.round(s.x - v.x + Math.cos(a) * r), Math.round(s.y - v.y + Math.sin(a) * r * 0.5 - Math.sin(k * Math.PI) * (i % 3) * 8), k < 0.6 ? 3 : 2, k < 0.6 ? 2 : 1);
    }
  }
}
/** Standing things that heroes walk behind. `prop` draws a 64px piece of the zone's atlas. */
export function floorTall(c: C, st: Land, v: View, q: { y: number; draw: () => void }[], prop: (i: number, x: number, foot: number) => void, tag: (text: string, x: number, y: number) => void): void {
  const f = st.floor;
  if (!f?.stars) return;
  for (const g of f.stars.gates) {
    const x = Math.round(g.x - v.x), y = Math.round(g.y - v.y);
    if (x < -40 || x > v.w + 40 || y < -8 || y > v.h + 60) continue;
    q.push({ y: g.y - 6, draw: () => drawGate(c, g, x, y, v.t, (X, foot) => prop(4, X, foot)) });
  }
  const a = f.stars.arena;
  if (a) {
    const x = a.altar.x - v.x, y = a.altar.y - v.y;
    if (x > -40 && x < v.w + 40 && y > -20 && y < v.h + 70) q.push({ y: a.altar.y + 4, draw: () => {
      prop(3, x, y + 9);
      if (a.lit < 3) tag(`TRIAL ${a.lit}/3`, x, y - 50 + Math.round(Math.sin(v.t * 3) * 1.5));
    } });
  }
}
/** How the hero is drawn while a ring swallows them. */
export const heroJump = (st: Land): { size: number; lift: number } | null => st.floor?.jump ? jumpPose(st.floor.jump.t) : null;
/** Upside-down picture of the hero in the ice. */
export function heroMirror(c: C, st: Land, cols: number, sp: CanvasImageSource & { width: number }, x: number, footY: number, face: number): void {
  if (!onIce(st, cols) || !st.floor!.mirror!.frozen) return;
  c.save();
  c.globalAlpha = 0.3;
  c.translate(x, footY - 2);
  c.scale(face, -0.8);
  c.drawImage(sp, -sp.width / 2, -sp.width, sp.width, sp.width);
  c.restore();
}
/** Words and light over the scene, still under the fog. */
export function floorAir(c: C, st: Land, cols: number, v: View, text: (s: string, x: number, y: number, col: string) => void): void {
  const f = st.floor;
  if (!f) return;
  const x = Math.round(st.hx - v.x), y = Math.round(st.hy - v.y);
  if (f.yard && f.yard.dizzy > 0.3) for (let i = 0; i < 3; i++) { // stars round the head
    const a = v.t * 7 + i * 2.09, sx = Math.round(x + Math.cos(a) * 9), sy = Math.round(y - 24 + Math.sin(a) * 3);
    c.fillStyle = '#ffd24a'; c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3);
  }
  if (f.mirror) {
    drawLightsInSky(c, f.mirror, v.x, v.y, v.w, v.h, v.t);
    const s = skyAt(f.mirror.clock);
    if (s.lit && s.left < FADE && onIce(st, cols)) text(`ICE BREAKS IN ${Math.max(1, Math.ceil(s.left))}`, x, y - 34, s.left < 1.5 && Math.floor(v.t * 8) % 2 ? '#ffffff' : '#ff9ab8');
  }
}
/** The wipe while the hero jumps; over the fog. */
export function floorVeil(c: C, st: Land, v: View): void {
  const j = st.floor?.jump;
  if (j) drawIris(c, j.t, Math.round(st.hx - v.x), Math.round(st.hy - v.y - 14), v.w, v.h, GATE_COL[j.pair][2]);
}
/** Minimap: colour of a tile, and dots for the rings. */
export function floorTile(st: Land, i: number): number[] | null {
  const f = st.floor;
  if (f?.yard?.on[i]) return [216, 140, 70];
  if (f?.mirror?.on[i]) return f.mirror.frozen ? [214, 246, 255] : [58, 110, 170];
  return null;
}
export const floorDots = (st: Land): (Point & { col: string })[] => (st.floor?.stars?.gates ?? []).map(g => ({ x: g.x, y: g.y, col: GATE_COL[g.pair][2] }));
