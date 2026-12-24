/**
 * The locked gate in front of each guardian's pass (PATCH 254): where its levers, gems, lanterns... go, what happens when the hero
 * touches them, and how gate and parts are drawn. Words, fights and rewards belong to the Wilds scene (Hands); rules to data/bossDoors.ts.
 * Only trips that started with `expedition.bossDoor` have one, so older maps never get locked.
 */
import { sharedImage } from '../graphics/assetLoader';
import { clockTask, coolTime, DOOR_OPEN, DOOR_PART, DOOR_SEEN, DOORS, FORGE_HEAT, REHEAT, SIGNS, signsFor, soupTime, type DoorDef, type Sign } from '../data/bossDoors';
import { SFX } from '../audio/sfx';
import { drawEvent } from './poiArt';
import { sceneProp } from './scenery';
import { skyAt } from './mirrorIce';
import { drawGate as drawRing } from './starGates';
import type { Floor } from './realmFloor';

type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type PartKind = 'lever' | 'gem' | 'pot' | 'cart' | 'clock' | 'ring' | 'lantern';
export interface DoorPart extends Point { i: number; kind: PartKind; tile: number; done: boolean; armed: boolean; /** seconds since it was done */ t: number; sign?: number }
export interface BossDoor {
  zone: number; def: DoorDef;
  /** the spot in front of the gate; `foot` = its threshold */
  x: number; y: number; foot: number;
  tiles: number[]; front: number;
  parts: DoorPart[]; done: number;
  seen: boolean; armed: boolean; open: boolean;
  /** 0 shut ... 1 wide open; starts to move when the hero can see it */
  t: number;
  /** yeti (4) or anvil (6) beside the gate */
  aide?: Point & { tiles: number[]; armed: boolean };
  /** where the Jailer stands (5) */
  guard?: Point;
  carry?: { kind: 'soup'; left: number; total: number } | { kind: 'iron'; heat: number };
  misses: number;
  /** walking distance pot -> gate, seconds until a bar is cold */
  walk: number; cool: number;
  /** 8: the sign on the slab. 9: the right time, and what the hero set last */
  sign: number; time: number; set?: number;
  /** 3: rings that run out from the hero's feet */
  echo: number; echoCol: string;
  asked: number;
  sparks: { x: number; y: number; vx: number; vy: number; t: number; col: string }[];
}
export interface DoorLand {
  zone: number; seed: number; kind: Uint8Array; dist: Int16Array; reachable: number[]; gate: Point; warps: Point[];
  landmarks: Point[]; events: (Point & { id: number })[]; chests: Point[]; monsters: Point[];
  pass?: { mouth: number; side: number }; foundry?: unknown;
  magma?: { hot: Uint8Array; cliff: Uint8Array }; candy?: { syrup: Uint8Array }; floor?: Floor;
  hx: number; hy: number; path: Point[]; walking: boolean; grace: number; door?: BossDoor;
}
export interface DoorHands {
  say(text: string): void;
  /** the hero stands before the gate / the keeper */
  gate(): void;
  /** an old street clock */
  witness(i: number): void;
  /** remember this id in the expedition */
  mark(id: number): void;
  /** everything is done: rewards */
  opened(): void;
  changed(): void;
  look(): void;
}

const T = 16, ROW = 24;
export const GEMS = [['#7c1030', '#e8325a', '#ffb0c4'], ['#123c8c', '#3a8cf0', '#bfe6ff'], ['#0e5a34', '#35c46a', '#c6ffd6'], ['#7c4a08', '#f0b030', '#fff0b0']] as const;
const near4 = (cols: number): number[] => [1, -1, cols, -cols];
function flood(kind: Uint8Array, cols: number, start: number): Int16Array {
  const d = new Int16Array(kind.length).fill(-1), q = [start];
  d[start] = 0;
  for (const i of q) for (const o of near4(cols)) if (!kind[i + o] && d[i + o] < 0) { d[i + o] = d[i] + 1; q.push(i + o); }
  return d;
}

/** Open ground in front of the gate, before anything is placed on the map. Only trees go. */
export function clearCourt(kind: Uint8Array, trail: Uint8Array, cols: number, mouth: number): void {
  for (let y = ROW + 1; y <= ROW + 4; y++) for (let x = mouth - 3; x <= mouth + 3; x++) if (kind[y * cols + x] === 1 && x > 1 && x < cols - 2) kind[y * cols + x] = 0;
  for (let y = ROW + 1; y <= ROW + 3; y++) if (!kind[y * cols + mouth]) trail[y * cols + mouth] = 1;
}

export function makeDoor(st: DoorLand, cols: number, trail: Uint8Array): BossDoor | undefined {
  const def = DOORS[st.zone];
  if (!st.pass || !def) return undefined;
  const { kind, dist, zone, seed, pass } = st, at = ROW * cols + pass.mouth;
  const d: BossDoor = {
    zone, def, x: pass.mouth * T + 8, y: (ROW + 1) * T + 9, foot: (ROW + 1) * T + 4, front: at + cols,
    tiles: [at - 1, at, at + 1].filter(i => i === at || kind[i] === 0), // the foundry's entrance is three tiles wide
    parts: [], done: 0, seen: false, armed: true, open: false, t: 0, misses: 0, walk: 0, cool: 20, sign: signsFor(seed).gate, time: clockTask(seed).time,
    echo: 0, echoCol: '', asked: 0, sparks: []
  };
  let s = (seed ^ 0x6c0d1) >>> 0;
  const rnd = (): number => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const far = flood(kind, cols, d.front), rows = kind.length / cols;
  if (zone === 4 || zone === 6) { // keeper or anvil, on the side that faces the middle of the map
    const tx = pass.mouth - pass.side * 4, i = (ROW + 1) * cols + tx, tiles = [i - 1, i, i + 1];
    d.aide = { x: tx * T + 8, y: (ROW + 2) * T + 7, tiles, armed: true };
  }
  // ── places for the parts: a free ring of tiles all round, so a solid part never cuts anything off
  const busy: { x: number; y: number; r: number }[] = [
    { x: d.x, y: d.y, r: 120 }, { ...st.gate, r: 90 }, ...st.warps.map(p => ({ x: p.x, y: p.y, r: 52 })), ...st.chests.map(p => ({ x: p.x, y: p.y, r: 38 })),
    ...st.landmarks.map(p => ({ x: p.x, y: p.y, r: 84 })), ...st.events.map(p => ({ x: p.x, y: p.y, r: p.id >= 106 ? 84 : 52 })), ...st.monsters.map(p => ({ x: p.x, y: p.y, r: 14 }))
  ];
  const spots: { i: number; d: number; order: number }[] = [];
  let top = 0;
  for (let y = ROW + 6; y < rows - 5; y++) for (let x = 3; x < cols - 3; x++) {
    const i = y * cols + x;
    let ok = dist[i] >= 10 && !trail[i];
    for (let v = -1; ok && v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const j = i + v * cols + u;
      if (kind[j] || dist[j] < 0 || st.magma?.hot[j] || st.magma?.cliff[j] || st.candy?.syrup[j] || st.floor?.keep[j]) { ok = false; break; }
    }
    if (!ok || busy.some(p => Math.hypot(p.x - x * T - 8, p.y - y * T - 8) < p.r)) continue;
    spots.push({ i, d: dist[i], order: rnd() });
    top = Math.max(top, dist[i]);
  }
  spots.sort((a, b) => a.order - b.order);
  const taken: number[] = [];
  /** `lo`..`hi` = share of the way from the village; `gap` in tiles to the other parts. */
  const place = (kindOf: PartKind, lo: number, hi: number, gap = 15, more: (i: number) => boolean = () => true): DoorPart | undefined => {
    for (const [g, a, b] of [[gap, lo, hi], [gap * 0.6, lo - 0.15, hi + 0.15], [7, 0, 1], [3, 0, 1]]) {
      const hit = spots.find(o => o.d >= a * top && o.d <= b * top && more(o.i) && !taken.some(t => Math.hypot(t % cols - o.i % cols, Math.floor(t / cols) - Math.floor(o.i / cols)) < g))
        ?? (g === 3 ? spots.find(o => !taken.includes(o.i)) : undefined);
      if (!hit) continue;
      taken.push(hit.i);
      const p: DoorPart = { i: d.parts.length, kind: kindOf, tile: hit.i, x: hit.i % cols * T + 8, y: Math.floor(hit.i / cols) * T + 8, done: false, armed: true, t: 9 };
      d.parts.push(p);
      return p;
    }
    return undefined;
  };
  const west = (i: number): boolean => i % cols < cols / 2, east = (i: number): boolean => !west(i);
  if (zone === 1 || zone === 3 || zone === 8) {
    const what: PartKind = zone === 1 ? 'lever' : zone === 3 ? 'gem' : 'ring', bands = [[0.12, 0.4, 0], [0.3, 0.6, 1], [0.5, 0.8, 0], [0.62, 1, 1]] as const, turn = rnd() < 0.5 ? 0 : 1;
    for (const [a, b, w] of bands) place(what, a, b, 15, (w ^ turn) ? west : east);
    if (zone === 8) signsFor(seed).rings.forEach((sign, i) => { if (d.parts[i]) d.parts[i].sign = sign; });
  } else if (zone === 4) {
    const pot = place('pot', 0.3, 0.9, 15, i => far[i] >= 26 && far[i] <= 46);
    if (pot) d.walk = Math.max(20, far[pot.tile]);
  } else if (zone === 5) {
    // the Jailer stands on the avenue, past the middle of the way
    const road = [...trail.keys()].filter(i => trail[i] && !kind[i] && i > (ROW + 7) * cols && dist[i] > 0 && near4(cols).every(o => !kind[i + o]));
    road.sort((a, b) => dist[a] - dist[b]);
    const spot = road[Math.floor(road.length * (0.58 + rnd() * 0.18))] ?? spots[0]?.i;
    if (spot !== undefined) d.guard = { x: spot % cols * T + 8, y: Math.floor(spot / cols) * T + 8 };
  } else if (zone === 6) {
    place('cart', 0.25, 0.75, 15);
    let hot = 999;
    st.magma?.hot.forEach((v, i) => { if (v && far[i] >= 0) hot = Math.min(hot, far[i]); });
    d.cool = coolTime(hot === 999 ? 60 : hot);
  } else if (zone === 9) { place('clock', 0.15, 0.55, 20); place('clock', 0.5, 0.95, 20); }
  else if (zone === 10) { // two pairs: who hurries lights both in one night sky
    for (const [a, b, w] of [[0.15, 0.55, 0], [0.5, 0.95, 1]] as const) {
      const one = place('lantern', a, b, 18, w ? west : east);
      if (one) place('lantern', 0, 1, 6, i => { const g = Math.hypot(i % cols - one.tile % cols, Math.floor(i / cols) - Math.floor(one.tile / cols)); return g >= 7 && g <= 13; });
    }
  }
  return d;
}
/** Buried gems and star rings are walked over; the rest stands in the way. */
const solid = (p: DoorPart): boolean => p.kind !== 'gem' && p.kind !== 'ring';
/** After the ground is painted: the gate and its parts become solid. */
export function closeDoor(st: DoorLand): void {
  const d = st.door;
  if (!d) return;
  const shut = new Set<number>([...d.tiles, ...(d.aide?.tiles ?? []), ...d.parts.filter(solid).map(p => p.tile)]);
  shut.forEach(i => { st.kind[i] = 3; });
  st.reachable = st.reachable.filter(i => !shut.has(i));
}
const unlock = (st: DoorLand): void => { for (const i of st.door!.tiles) st.kind[i] = 0; };
export function resumeDoor(st: DoorLand, used: number[]): void {
  const d = st.door;
  if (!d) return;
  d.seen = used.includes(DOOR_SEEN);
  for (const p of d.parts) p.done = used.includes(DOOR_PART + p.i);
  d.done = Math.min(d.def.count, used.filter(id => id >= DOOR_PART && id < DOOR_PART + d.def.count).length);
  if (used.includes(DOOR_OPEN) || used.includes(300)) { d.open = true; d.t = 1; d.done = d.def.count; unlock(st); }
}
/** One more lever, torch, answer... `i` = which one. Opens the gate with the last. */
export function doorStep(st: DoorLand, i: number, h: DoorHands): void {
  const d = st.door;
  if (!d || d.open) return;
  const p = d.parts[i];
  if (p?.done) return;
  if (p) { p.done = true; p.t = 0; }
  d.done++;
  h.mark(DOOR_PART + i);
  if (d.done >= d.def.count) openDoor(st, h);
}
export function openDoor(st: DoorLand, h: DoorHands): void {
  const d = st.door;
  if (!d || d.open) return;
  d.open = true; d.done = d.def.count; d.carry = undefined; d.seen = true;
  h.mark(DOOR_OPEN);
  h.opened();
}
const burst = (d: BossDoor, x: number, y: number, cols: readonly string[], n: number): void => {
  for (let i = 0; i < n; i++) { const a = -Math.PI * (0.1 + 0.8 * (i + 0.5) / n), v = 34 + (i * 37 % 40); d.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.3, t: 0, col: cols[i % cols.length] }); }
};
/** How warm the trail is, 0..1; undefined = no gem within reach. */
export function gemEcho(st: DoorLand): { part: DoorPart; warm: number } | undefined {
  let best: DoorPart | undefined, r = 22 * T;
  for (const p of st.door?.parts ?? []) { const k = Math.hypot(p.x - st.hx, p.y - st.hy); if (p.kind === 'gem' && !p.done && k < r) { r = k; best = p; } }
  return best && { part: best, warm: 1 - r / (22 * T) };
}

/** Returns true when a window took over. */
export function tickDoor(st: DoorLand, cols: number, dt: number, h: DoorHands): boolean {
  const d = st.door;
  if (!d) return false;
  for (const p of d.parts) p.t += dt;
  if (d.sparks.length) d.sparks = d.sparks.filter(s => { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 150 * dt; return s.t < 0.7; });
  if (d.open) {
    if (d.t >= 1) return false;
    // the wings wait until somebody is there to see them move
    if (d.t === 0) {
      if (Math.abs(st.hy - d.foot) > 150 || Math.abs(st.hx - d.x) > 110) return false;
      SFX.rock(2, 0.5);
    }
    const was = d.t;
    d.t = Math.min(1, d.t + dt / 1.5);
    for (const [k, n] of [[0.3, 1], [0.55, 2], [0.8, 4]]) if (was < k && d.t >= k) SFX.crunch(n);
    if (Math.floor(d.t * 12) !== Math.floor(was * 12)) burst(d, d.x + ((Math.floor(d.t * 12) * 13) % 27) - 13, d.foot - 2, ['#fff6dc', '#c9b8a8', '#8f7c74'], 2);
    if (d.t >= 1) { unlock(st); h.changed(); SFX.win(); }
    return false;
  }
  const gap = (p: Point): number => Math.hypot(p.x - st.hx, p.y - st.hy);
  if (d.carry?.kind === 'soup' && (d.carry.left -= dt) <= 0) {
    d.carry = undefined; d.misses++;
    SFX.deny(); h.say('The soup is stone cold. Fetch a fresh bowl!');
  }
  if (d.carry?.kind === 'iron') {
    const c = d.carry, hot = !!st.magma?.hot[(st.hy >> 4) * cols + (st.hx >> 4)], was = c.heat;
    c.heat = hot ? Math.min(1, c.heat + dt / REHEAT) : Math.max(0, c.heat - dt / d.cool);
    if (was < 1 && c.heat === 1) SFX.orbArrive(5);
    if (was >= FORGE_HEAT && c.heat < FORGE_HEAT) h.say('The iron turns dark. Dip it into the lava!');
  }
  // ── the gate and whoever stands beside it
  const spot = d.aide ? { x: d.aide.x, y: d.aide.y + 4 } : undefined, byGate = gap(d), byAide = spot ? gap(spot) : 99;
  if (byGate > 26 && byAide > 30) d.armed = true;
  if (d.armed && (byGate < 12 || byAide < 20)) {
    d.armed = false;
    st.path = []; st.walking = false;
    if (!d.seen) { d.seen = true; h.mark(DOOR_SEEN); }
    if (d.carry?.kind === 'soup') { burst(d, spot!.x, spot!.y - 40, ['#ffd76a', '#fff6dc', '#ff9ab8'], 12); SFX.win(); openDoor(st, h); return false; }
    if (d.carry?.kind === 'iron' && d.carry.heat >= FORGE_HEAT) {
      burst(d, spot!.x, spot!.y - 26, ['#ffffff', '#ffd24a', '#ff7a2a'], 16);
      [0, 1, 2].forEach(i => setTimeout(() => SFX.crunch(i * 2), i * 210));
      openDoor(st, h);
      return false;
    }
    h.gate();
    return true;
  }
  for (const p of d.parts) {
    const r = gap(p);
    if (r > 34) p.armed = true;
    if (p.done) continue;
    if (p.kind === 'gem') {
      if (r < 10) { burst(d, p.x, p.y - 4, GEMS[p.i], 14); SFX.fuse(3); h.say(`A gem lies under the ice! ${d.done + 1}/${d.def.count}`); doorStep(st, p.i, h); }
      continue;
    }
    if (p.kind === 'ring') {
      const f = st.floor;
      if (!p.armed || r > 11 || !f || f.jump) continue;
      const right = p.sign === d.sign, to = d.parts[(p.i + 1) % d.parts.length];
      if (!right) to.armed = false;
      p.armed = false;
      f.jump = { to: -1, t: 0, pair: 3, land: right ? { x: d.x, y: (ROW - 1) * T + 10 } : { x: to.x, y: to.y + 5 } };
      st.path = []; st.walking = false;
      SFX.wind(900, 0.3, right ? 1.35 : 0.8, 0.45, 0.4);
      if (right) { doorStep(st, p.i, h); d.t = 0.001; }
      else h.say(`A false ring: ${SIGNS[p.sign!].name} is not the sign on the gate.`);
      return false;
    }
    if (!p.armed || r > 21) continue;
    if (p.kind === 'lantern') {
      if (st.floor?.mirror && !skyAt(st.floor.mirror.clock).lit) continue;
      burst(d, p.x, p.y - 30, ['#8cffc9', '#fff6c0', '#c9a0ff'], 12); SFX.fuse(3);
      h.say(`The lantern catches the northern light! ${d.done + 1}/${d.def.count}`);
      doorStep(st, p.i, h);
      continue;
    }
    p.armed = false;
    if (p.kind === 'lever') { burst(d, p.x, p.y - 8, ['#ffffff', '#ffd24a', '#e8475a'], 9); SFX.crunch(d.done * 2); h.say(`Clack! Lever ${d.done + 1}/${d.def.count}. One hole of the button lights up.`); doorStep(st, p.i, h); }
    else if (p.kind === 'pot') { d.carry = { kind: 'soup', total: soupTime(d.walk, d.misses), left: soupTime(d.walk, d.misses) }; SFX.heal(); h.say('A steaming bowl! Bring it to the yeti before it gets cold.'); }
    else if (p.kind === 'cart') { d.carry = { kind: 'iron', heat: 1 }; SFX.fuse(3); h.say('White-hot iron! Carry it to the anvil at the gate.'); }
    else if (p.kind === 'clock') { st.path = []; st.walking = false; h.witness(p.i); return true; }
  }
  if (d.zone === 3) {
    const g = gemEcho(st);
    if (!g) d.echo = 0;
    else { d.echoCol = GEMS[g.part.i][1]; d.echo = (d.echo + dt / (1.7 - 1.36 * g.warm ** 1.5)) % 1; }
  }
  return false;
}

// ───────────────────────── drawing ─────────────────────────
export const doorArtPath = (): string => `${import.meta.env.BASE_URL}assets/maps/doors.webp`;
/** Opening of each gate in its 96px cell: left edge, width, top, threshold. */
const HOLE: Record<number, readonly [number, number, number, number]> = {
  1: [32, 32, 57, 89], 2: [37, 22, 57, 87], 3: [35, 27, 47, 83], 4: [36, 24, 48, 84], 5: [36, 25, 47, 82], 6: [36, 25, 46, 82], 7: [34, 28, 44, 82], 8: [36, 25, 42, 82], 9: [28, 40, 47, 85], 10: [35, 26, 49, 84]
};
const SOCKETS = [[42, 58], [55, 58], [42, 71], [55, 71]], BUTTON = [[43, 69], [51, 69], [43, 76], [51, 76]], TORCH = [[36, 46], [48, 44], [59, 46]], PAPER = [[11, 43], [33, 47], [63, 47], [84, 43]];
const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const art = (): HTMLImageElement | null => { const i = sharedImage(doorArtPath()); return i.complete && i.naturalWidth ? i : null; };
const line = (c: C, x0: number, y0: number, x1: number, y1: number, col: string, dash = 0): void => {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  c.fillStyle = col;
  for (let i = 0; i <= n; i++) if (!dash || i % dash === 0) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
};
/** A star sign with its middle at x, y; `s` = pixels per field. */
export function drawSign(c: C, sign: Sign, x: number, y: number, s: number, t: number, col = '#cfe4ff'): void {
  const at = ([u, v]: [number, number]): [number, number] => [Math.round(x + (u - 3) * s), Math.round(y + (v - 3) * s)];
  for (const [a, b] of sign.lines) { const p = at(sign.stars[a]), q = at(sign.stars[b]); line(c, p[0], p[1], q[0], q[1], '#7f8fd0', 2); }
  sign.stars.forEach((p, i) => {
    const [u, v] = at(p);
    c.fillStyle = col; c.fillRect(u - 1, v, 3, 1); c.fillRect(u, v - 1, 1, 3);
    c.fillStyle = '#ffffff'; c.fillRect(u, v, 1, 1);
    if (s > 4 || (Math.floor(t * 3) + i) % 5 === 0) { c.fillRect(u - 1, v, 3, 1); c.fillRect(u, v - 1, 1, 3); }
  });
}
/** Hands on a face of radius `r`: minutes long, hours short and thick. */
export function drawHands(c: C, x: number, y: number, r: number, minutes: number): void {
  const m = minutes % 60 / 60 * Math.PI * 2, u = minutes / 720 * Math.PI * 2;
  for (const [ox, oy] of r > 20 ? [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]] : [[0, 0], [1, 0], [0, 1]]) line(c, x + ox, y + oy, x + ox + Math.sin(u) * r * 0.52, y + oy - Math.cos(u) * r * 0.52, '#7a2438');
  for (const [ox, oy] of r > 20 ? [[0, 0], [1, 0], [0, 1]] : [[0, 0]]) line(c, x + ox, y + oy, x + ox + Math.sin(m) * r * 0.84, y + oy - Math.cos(m) * r * 0.84, '#2a1a30');
  c.fillStyle = '#e0a93a'; c.fillRect(x - 1, y - 1, 3, 3);
}
let leaf: { key: string; cv: HTMLCanvasElement } | undefined;
/** The door wings with whatever already glows in them. */
function wings(d: BossDoor, img: HTMLImageElement): HTMLCanvasElement {
  const key = `${d.zone}|${d.done}|${d.sign}|${d.parts.map(p => +p.done).join('')}`;
  if (leaf?.key === key) return leaf.cv;
  const cv = canvas(96, 96), c = cv.getContext('2d')!;
  c.drawImage(img, (d.zone - 1) * 96, 96, 96, 96, 0, 0, 96, 96);
  const dot = (x: number, y: number, r: number, col: string): void => { c.fillStyle = col; c.fillRect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1); c.fillRect(x - r + 1, y - r, r * 2 - 1, r * 2 + 1); };
  if (d.zone === 1) BUTTON.slice(0, d.done).forEach(([x, y]) => { dot(x, y, 2, '#ffb02e'); dot(x, y, 1, '#fff3b0'); });
  if (d.zone === 3) SOCKETS.forEach(([x, y], i) => { if (!d.open && !d.parts[i]?.done) return; dot(x, y, 3, GEMS[i][0]); dot(x, y, 2, GEMS[i][1]); c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 1, 1, 1); c.fillStyle = GEMS[i][2]; c.fillRect(x, y - 1, 2, 1); });
  if (d.zone === 6 && d.open) { dot(48, 63, 2, '#ff7a2a'); c.fillStyle = '#ffe27a'; c.fillRect(47, 62, 2, 6); }
  if (d.zone === 8) drawSign(c, SIGNS[d.sign], 48, 60, 3, 0);
  leaf = { key, cv };
  return cv;
}
const ease = (k: number): number => k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
/** Gatehouse with its middle at x and the threshold at `foot`. `talk` = the gingerbread face is speaking. */
export function drawDoor(c: C, d: BossDoor, x: number, foot: number, t: number, talk = false): void {
  const img = art(), z = d.zone, [ox, ow, oy, ob] = HOLE[z];
  if (!img) return;
  const k = ease(Math.max(0, Math.min(1, d.t))), moving = d.t > 0 && d.t < 1, X = x - 48 + (moving ? Math.floor(t * 28) % 2 : 0), Y = foot - ob, oh = ob - oy, l = wings(d, img);
  const front = (): void => { c.drawImage(img, (z - 1) * 96, 0, 96, 96, X, Y, 96, 96); };
  if (k > 0) { // the dark passage behind the wings; the road itself stays visible
    c.fillStyle = 'rgba(18,10,30,0.5)'; c.fillRect(X + ox, Y + oy, ow, Math.round(oh * 0.36));
    c.fillStyle = 'rgba(18,10,30,0.3)'; c.fillRect(X + ox, Y + oy + Math.round(oh * 0.36), ow, Math.round(oh * 0.24));
  }
  if (z === 1) { // a round button rolls aside
    front();
    const cx = X + 48 + Math.round(k * 30), cy = Y + 72;
    c.save(); c.translate(cx, cy); c.rotate(Math.round(k * 5) * Math.PI / 4); c.drawImage(l, 31, 56, 34, 34, -17, -16, 34, 34); c.restore();
  } else {
    if (z === 4) { const up = Math.round(k * (oh - 7)); c.drawImage(l, ox, oy + up, ow, oh - up, X + ox, Y + oy, ow, oh - up); }
    else if (z === 8) { const down = Math.round(k * oh); if (down < oh) c.drawImage(l, ox, oy, ow, oh - down, X + ox, Y + oy + down, ow, oh - down); }
    else { const half = ow >> 1, w = Math.max(3, Math.round(half * (1 - k) + 3 * k)); c.drawImage(l, ox, oy, half, oh, X + ox, Y + oy, w, oh); c.drawImage(l, ox + half, oy, ow - half, oh, X + ox + ow - w, Y + oy, w, oh); }
    front();
  }
  const box = (col: string, u: number, v: number, w = 1, h = 1): void => { c.fillStyle = col; c.fillRect(X + u, Y + v, w, h); };
  if (z === 2) TORCH.slice(0, d.done).forEach(([u, v], i) => {
    const f = Math.floor(t * 9 + i * 1.7) % 3;
    box('#ff7a2a', u - 1, v - 3, 4, 5); box('#ffb02e', u - 1 + (f === 1 ? 1 : 0), v - 5, 3, 4); box('#ff7a2a', u + (f - 1), v - 7 + (f & 1), 1, 2); box('#fff3b0', u, v - 2, 2, 3);
  });
  if (z === 7 && !d.open) {
    if (t % 3.6 < 0.14) for (const u of [40, 51]) { box('#b4743c', u, 56, 6, 6); box('#5a2c16', u, 59, 5, 1); }
    if (talk && Math.floor(t * 7) % 2) { box('#5a2c16', 43, 68, 10, 4); box('#8f2f3a', 45, 70, 6, 2); }
  }
  if (z === 9 && (d.set !== undefined || d.open)) drawHands(c, X + 48, Y + 47, 11, d.open ? d.time : d.set!);
  if (z === 10) PAPER.slice(0, d.done).forEach(([u, v], i) => { box('#8cffc9', u - 2, v - 3, 5, 7); box('#eaffd8', u - 1, v - 2, 3, 5); if (Math.floor(t * 2 + i) % 3 === 0) box('#ffffff', u, v - 1, 1, 3); });
  if (z === 5 && !d.open) { const g = Math.floor(t * 2) % 4 ? '#ff5a4a' : '#ffd0a0'; box(g, 45, 34); box(g, 50, 34); }
}
interface View extends Point { w: number; h: number; t: number }
/** Flat things under everybody's feet: echoes of a buried gem, glitter over it, light round the lanterns. */
export function doorGround(c: C, st: DoorLand, v: View): void {
  const d = st.door;
  if (!d || d.open) return;
  if (d.zone === 3) {
    const g = gemEcho(st);
    if (g) {
      const x = Math.round(st.hx - v.x), y = Math.round(st.hy - v.y) + 7, r = 6 + d.echo * 30, n = 22;
      c.fillStyle = d.echoCol;
      if (d.echo < 0.86) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = d.echo < 0.4 ? 2 : 1; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.5), s, s); }
      const px = Math.round(g.part.x - v.x), py = Math.round(g.part.y - v.y);
      if (g.warm > 0.72) for (let i = 0; i < 4; i++) { // close enough to see it glitter through the ground
        const f = Math.floor(v.t * 5 + i * 3) % 12, u = px + [-5, 4, 0, -2][i], w = py + [-2, 0, 3, -5][i];
        if (f < 3) { c.fillStyle = f === 1 ? '#ffffff' : GEMS[g.part.i][2]; c.fillRect(u - (f === 1 ? 1 : 0), w, f === 1 ? 3 : 1, 1); c.fillRect(u, w - (f === 1 ? 1 : 0), 1, f === 1 ? 3 : 1); }
      }
    }
  }
}
const inView = (v: View, x: number, y: number, up = 100): boolean => x > -56 && x < v.w + 56 && y > -10 && y < v.h + up;
/** Gate, keeper and parts, sorted with the actors. `tag` = a gold-rimmed plate. */
export function doorTall(c: C, st: DoorLand, v: View, q: { y: number; draw: () => void }[], tag: (text: string, x: number, y: number) => void): void {
  const d = st.door, img = d && art();
  if (!d || !img) return;
  const x = Math.round(d.x - v.x), foot = Math.round(d.foot - v.y);
  if (inView(v, x, foot)) {
    q.push({ y: d.foot - 6, draw: () => {
      const behind = st.hy < d.foot - 14 && st.hy > d.foot - 96 && Math.abs(st.hx - d.x) < 48 && !(st.hy > d.foot - 34 && Math.abs(st.hx - d.x) < 9);
      if (behind) c.globalAlpha = 0.42;
      drawDoor(c, d, x, foot, v.t);
      c.globalAlpha = 1;
      if (!d.open) tag(d.def.count > 1 ? `${d.def.tag} ${d.done}/${d.def.count}` : d.def.tag, x, foot - 98 + Math.round(Math.sin(v.t * 2.4) * 1.5));
    } });
    if (d.aide) q.push({ y: d.aide.y - 8, draw: () => {
      const ax = Math.round(d.aide!.x - v.x), ay = Math.round(d.aide!.y - v.y);
      if (d.zone === 4) c.drawImage(img, Math.floor(v.t * 5) % 8 * 96, 288, 96, 96, ax - 48, ay - 90, 96, 96);
      else { sceneProp(c, 6, 8, ax, ay); if (d.carry?.kind === 'iron') tag('ANVIL', ax, ay - 56); }
    } });
  }
  for (const p of d.parts) {
    const px = Math.round(p.x - v.x), py = Math.round(p.y - v.y) + 7, bob = Math.round(Math.sin(v.t * 3 + p.i) * 1.5), close = Math.hypot(p.x - st.hx, p.y - st.hy) < 92;
    if (!inView(v, px, py)) continue;
    if (p.kind === 'gem') {
      if (p.t < 1.4) q.push({ y: p.y + 30, draw: () => { const k = Math.min(1, p.t / 0.5), e = 1 - (1 - k) ** 2, f = p.t > 1 ? Math.floor(v.t * 16) % 2 : 0; if (!f) c.drawImage(img, 288, 192, 96, 96, px - 48, py - 74 - Math.round(e * 22), 96, 96); } });
      continue;
    }
    q.push({ y: p.y - 2, draw: () => {
      if (p.kind === 'lever') {
        const kick = p.done && p.t < 0.24 ? Math.round(Math.sin(p.t * 60)) : 0;
        if (p.done) { c.save(); c.translate(px + kick, 0); c.scale(-1, 1); c.drawImage(img, 96, 192, 96, 96, -48, py - 94, 96, 96); c.restore(); }
        else { c.drawImage(img, 96, 192, 96, 96, px - 48, py - 94, 96, 96); if (close) tag('LEVER', px, py - 70 + bob); }
      } else if (p.kind === 'clock') {
        c.drawImage(img, 192, 192, 96, 96, px - 48, py - 94, 96, 96);
        drawHands(c, px, py - 38, 10, clockTask(st.seed).witnesses[p.i].shows);
        if (close && !d.open) tag('OLD CLOCK', px, py - 68 + bob);
      } else if (p.kind === 'pot') { drawEvent(c, 4, 'cauldron', px, py + 2, v.t); if (close && !d.open && !d.carry) tag('SOUP', px, py - 84 + bob); }
      else if (p.kind === 'cart') { sceneProp(c, 6, 6, px, py); if (close && !d.open && !d.carry) tag('IRON', px, py - 58 + bob); }
      else if (p.kind === 'ring') {
        drawRing(c, { x: p.x, y: p.y, pair: 3, to: -1, armed: true, tile: p.tile }, px, py - 5, v.t + p.i, (X, f) => sceneProp(c, 8, 4, X, f));
        const y = py - 76 + bob;
        c.fillStyle = '#5f6fb8'; c.fillRect(px - 14, y - 13, 29, 27); c.fillStyle = '#141138'; c.fillRect(px - 13, y - 12, 27, 25);
        drawSign(c, SIGNS[p.sign ?? 0], px, y, 3, v.t);
      } else { // stone lantern
        if (p.done) { c.fillStyle = 'rgba(140,255,201,0.16)'; for (const [w, h] of [[44, 14], [34, 20]]) c.fillRect(px - w / 2, py - 2 - h / 2, w, h); }
        sceneProp(c, 10, 2, px, py);
        if (p.done) { const f = Math.floor(v.t * 6 + p.i) % 3; c.fillStyle = '#8cffc9'; c.fillRect(px - 4, py - 38, 9, 9); c.fillStyle = '#f4ffd8'; c.fillRect(px - 2, py - 37 + (f & 1), 5, 7 - (f & 1)); }
        else if (close) { const m = st.floor?.mirror, dark = m && !skyAt(m.clock).lit; tag(dark && Math.hypot(p.x - st.hx, p.y - st.hy) < 30 ? 'WAIT FOR THE LIGHTS' : 'LANTERN', px, py - 66 + bob); }
      }
    } });
  }
}
/** What the hero carries, its clock, and sparks; over the actors, under the fog. */
export function doorAir(c: C, st: DoorLand, v: View, text: (s: string, x: number, y: number, col: string) => void): void {
  const d = st.door;
  if (!d) return;
  for (const s of d.sparks) { const x = Math.round(s.x - v.x), y = Math.round(s.y - v.y), n = s.t < 0.35 ? 2 : 1; c.fillStyle = s.t < 0.1 ? '#ffffff' : s.col; c.fillRect(x, y, n, n); }
  if (!d.carry) return;
  const x = Math.round(st.hx - v.x), y = Math.round(st.hy - v.y) - 27 + (st.walking ? Math.floor(v.t * 9) % 2 : 0);
  const box = (col: string, u: number, w: number, ww: number, h: number): void => { c.fillStyle = col; c.fillRect(x + u, y + w, ww, h); };
  if (d.carry.kind === 'soup') {
    const k = d.carry.left / d.carry.total;
    box('#4a2430', -8, -7, 17, 3); box('#fff3dc', -7, -7, 15, 1); box('#4fc83a', -6, -6, 13, 2); box('#b8f07a', -3, -6, 4, 1); box('#a8443c', -7, -4, 15, 4); box('#d8685a', -6, -4, 4, 3); box('#4a2430', -5, 0, 11, 1);
    for (let i = 0; i < 3; i++) { const f = (v.t * 0.9 + i / 3) % 1; if (f < 0.3 + k * 0.7) box(f > 0.6 ? '#d6dcec' : '#ffffff', -4 + i * 4 + Math.round(Math.sin(v.t * 4 + i * 2)), -10 - Math.round(f * 9), 1, 3); }
    text(`SOUP ${Math.ceil(d.carry.left)}`, x, y - 22, k < 0.25 && Math.floor(v.t * 6) % 2 ? '#ffffff' : k < 0.25 ? '#ff9ab8' : '#ffe08a');
  } else {
    const h = d.carry.heat, [deep, mid, hi] = h > 0.75 ? ['#ff9a2a', '#ffe27a', '#ffffff'] : h > 0.5 ? ['#d84a1c', '#ff8a2a', '#ffd24a'] : h >= FORGE_HEAT ? ['#a02a1c', '#e0502a', '#ff9a4a'] : ['#3a3442', '#5c5466', '#8a8296'];
    box('#1c1424', -10, -8, 21, 7); box(deep, -9, -7, 19, 5); box(mid, -9, -7, 19, 3); box(hi, -8, -7, 15, 1);
    if (h > 0.5) for (let i = 0; i < 3; i++) { const f = (v.t * 1.3 + i / 3) % 1; box(hi, -7 + i * 7, -9 - Math.round(f * 8), 1, 1); }
    // heat gauge with a mark where the anvil still takes it
    box('#1c1424', -11, 1, 23, 4); box(mid, -10, 2, Math.round(h * 21), 2); box('#ffffff', -10 + Math.round(FORGE_HEAT * 21), 1, 1, 4);
    if (h < FORGE_HEAT) text('TOO COLD: LAVA!', x, y - 14, '#ffb53a');
  }
}
/** Minimap: the gate, and its parts once the gate told the hero about them. */
export function doorDots(st: DoorLand, explored: (p: Point) => boolean): (Point & { col: string; r: number })[] {
  const d = st.door;
  if (!d) return [];
  const out: (Point & { col: string; r: number })[] = [];
  if (d.seen || d.open || explored({ x: d.x, y: d.y })) out.push({ x: d.x, y: d.foot - 8, col: d.open ? '#8cff93' : '#ff5a8a', r: 1 });
  if (!d.open) for (const p of d.parts) if (!p.done && p.kind !== 'gem' && (d.seen || explored(p))) out.push({ x: p.x, y: p.y, col: '#ff8fd0', r: 1 });
  if (!d.open && d.seen && d.zone === 3) for (const p of d.parts) if (!p.done) out.push({ x: p.x + ((p.tile * 7) % 9 - 4) * T, y: p.y + ((p.tile * 5) % 9 - 4) * T, col: '#8a4a78', r: 3 }); // only roughly
  return out;
}
/** One line for the strip under the HUD. */
export function doorGoal(st: DoorLand): string | null {
  const d = st.door;
  if (!d || d.open) return null;
  if (d.carry) return d.carry.kind === 'soup' ? '<b>Hot soup!</b> Bring it to the yeti at the gate' : '<b>Hot iron!</b> Bring it to the anvil at the gate';
  return d.seen ? ({ 1: `<b>Levers ${d.done}/4</b> open the gate`, 2: `<b>Torches ${d.done}/3</b> open the gate`, 3: `<b>Gems ${d.done}/4</b> open the gate`, 4: '<b>Pay the yeti</b> or fetch him hot soup', 5: '<b>The Jailer</b> on the avenue has the key',
    6: '<b>Fetch iron</b> from the ore cart for the key', 7: `<b>Answers ${d.done}/3</b> open the gate`, 8: `<b>Find the ring</b> under ${SIGNS[d.sign].name}`, 9: '<b>Ask the old clocks</b> for the right time', 10: `<b>Lanterns ${d.done}/4</b> open the gate` } as Record<number, string>)[d.zone] : null;
}
