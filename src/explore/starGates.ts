/**
 * Starless Deep (PATCH 253). Rune rings stand in pairs: walk into one and you step out of its twin. Two pairs are
 * shortcuts across the map, the golden pair leads to an island in the void: the Trial of Three Stars. Every wave won
 * there lights a star, and the star throws a bridge of light to a rock with a chest.
 */
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const T = 16;

export interface StarGate extends Point { /** 3 = silver, the rings of the Star Gate (bossDoor.ts) */ pair: 0 | 1 | 2 | 3; to: number; armed: boolean; tile: number }
export interface StarBridge { tiles: number[]; /** chest on the rock */ chest: Point; star: Point; /** seconds since it was lit, -1 = dark */ t: number }
export interface StarArena { x0: number; y0: number; altar: Point; spot: Point; bridges: StarBridge[]; lit: number }
export interface Stars { gates: StarGate[]; arena?: StarArena }

/** `~` void, `#` island, `A` the altar, `*` where the hero stands, `G` the way back, 1-3 rocks, a-c bridges (closed until lit).
 *  Void on every side: nobody walks onto a rock from the land. */
export const ISLAND = [
  '~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~333~~~~~~~~',
  '~~~~~~~~333~~~~~~~~',
  '~~~~~~~~~c~~~~~~~~~',
  '~~~~~~~~~c~~~~~~~~~',
  '~~~~~~#######~~~~~~',
  '~111~~###A###~~222~',
  '~111aa###*###bb222~',
  '~111~~#######~~222~',
  '~~~~~~#######~~~~~~',
  '~~~~~~~#####~~~~~~~',
  '~~~~~~~~#G#~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~'
];
export const GATE_COL = [['#0e2a4e', '#1f7fc0', '#6fe6ff'], ['#40123e', '#b23a94', '#ffa4e0'], ['#46260c', '#d48a1e', '#ffe27a'], ['#23285a', '#7c8ad8', '#f0f4ff']] as const;

const lcg = (seed: number): (() => number) => {
  let s = (seed ^ 0x5b7a3) >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
};

/** Cuts the island out of the land with its top left corner on tile x0, y0. */
export function carveIsland(kind: Uint8Array, cols: number, x0: number, y0: number): void {
  ISLAND.forEach((row, y) => [...row].forEach((ch, x) => { kind[(y0 + y) * cols + x0 + x] = ch === 'A' ? 3 : '#*G123'.includes(ch) ? 0 : 2; }));
}
/** `at` = the corner of the island, `dist` = walking distance from the village gate, `busy` = everything the hero can use. */
export function makeStars(kind: Uint8Array, dist: Int16Array, cols: number, seed: number, busy: Point[], trail: Uint8Array, at?: Point): Stars {
  const rnd = lcg(seed), rows = kind.length / cols;
  const gates: StarGate[] = [];
  let arena: StarArena | undefined;
  let back: Point | undefined;
  if (at) {
    const find = (ch: string): Point => { const y = ISLAND.findIndex(r => r.includes(ch)); return { x: (at.x + ISLAND[y].indexOf(ch)) * T + 8, y: (at.y + y) * T + 8 }; };
    const tiles = (ch: string): number[] => ISLAND.flatMap((row, y) => [...row].flatMap((c, x) => c === ch ? [(at.y + y) * cols + at.x + x] : []));
    const px = (x: number, y: number): Point => ({ x: (at.x + x) * T + 8, y: (at.y + y) * T + 8 });
    arena = {
      x0: at.x, y0: at.y, altar: find('A'), spot: find('*'), lit: 0,
      bridges: [
        { tiles: tiles('a').reverse(), chest: px(2, 7), star: px(6, 7), t: -1 },
        { tiles: tiles('b'), chest: px(16, 7), star: px(12, 7), t: -1 },
        { tiles: tiles('c').reverse(), chest: px(9, 1), star: px(9, 5), t: -1 }
      ]
    };
    arena.bridges[2].chest.y += 6;
    back = find('G');
  }
  // ── places for the rings: open ground, off the avenue, away from everything else
  const land: { i: number; d: number; order: number }[] = [];
  let far = 0;
  for (let i = 0; i < kind.length; i++) if (dist[i] > far && i >= 27 * cols) far = dist[i];
  for (let y = 29; y < rows - 5; y++) for (let x = 3; x < cols - 3; x++) {
    const i = y * cols + x;
    if (dist[i] < 10 || trail[i]) continue;
    let ok = true;
    for (let v = -2; ok && v <= 1; v++) for (let u = -1; u <= 1; u++) if (kind[i + v * cols + u] || dist[i + v * cols + u] < 0) { ok = false; break; }
    if (!ok || busy.some(p => Math.abs(p.x - x * T - 8) < 58 && Math.abs(p.y - y * T - 8) < 58)) continue;
    land.push({ i, d: dist[i] / far, order: rnd() });
  }
  land.sort((a, b) => a.order - b.order);
  const clear = (i: number, gap: number): boolean => !gates.some(g => Math.hypot(g.tile % cols - i % cols, Math.floor(g.tile / cols) - Math.floor(i / cols)) < gap);
  const add = (i: number, pair: 0 | 1 | 2): number => gates.push({ x: i % cols * T + 8, y: Math.floor(i / cols) * T + 10, pair, to: -1, armed: true, tile: i }) - 1;
  const pick = (lo: number, hi: number, more: (i: number) => boolean = () => true): number | undefined =>
    land.find(l => l.d >= lo && l.d <= hi && clear(l.i, 9) && more(l.i))?.i ?? land.find(l => clear(l.i, 9) && more(l.i))?.i;
  const link = (pair: 0 | 1, near: [number, number], end: [number, number]): void => {
    const a = pick(...near);
    if (a === undefined) return;
    const x = a % cols, y = Math.floor(a / cols);
    const b = pick(...end, i => Math.hypot(i % cols - x, Math.floor(i / cols) - y) >= 24);
    if (b === undefined) return;
    const p = add(a, pair), q = add(b, pair);
    gates[p].to = q; gates[q].to = p;
  };
  if (back) {
    const a = pick(0.16, 0.5);
    if (a !== undefined) {
      const p = add(a, 2), q = gates.push({ ...back, y: back.y + 2, pair: 2, to: p, armed: true, tile: (back.y >> 4) * cols + (back.x >> 4) }) - 1;
      gates[p].to = q;
    }
  }
  link(0, [0.06, 0.26], [0.62, 0.95]);
  link(1, [0.3, 0.55], [0.4, 1]);
  return { gates, arena };
}

/** Opens the bridges of the first `n` waves. `now` = they were already open (a resumed trip). */
export function lightStars(kind: Uint8Array, a: StarArena, n: number, now = false): void {
  for (let i = 0; i < n; i++) if (a.bridges[i].t < 0) {
    a.bridges[i].t = now ? 9 : 0;
    for (const t of a.bridges[i].tiles) kind[t] = 0;
  }
  a.lit = Math.max(a.lit, n);
}

// ───────────────────────── drawing ─────────────────────────
const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const SPIN = 16, HOLE = 32;
let swirls: HTMLCanvasElement[] | undefined;
/** A two-armed galaxy turning inside the ring: 16 steps of half a turn (it looks the same after half a turn). */
function swirl(pair: number, t: number): [HTMLCanvasElement, number] {
  swirls ??= GATE_COL.map(([deep, mid, light]) => {
    const cv = canvas(HOLE * SPIN, HOLE), c = cv.getContext('2d')!;
    for (let f = 0; f < SPIN; f++) for (let y = 0; y < HOLE; y++) for (let x = 0; x < HOLE; x++) {
      const dx = x - HOLE / 2 + 0.5, dy = y - HOLE / 2 + 0.5, r = Math.hypot(dx, dy);
      if (r > 15.4) continue;
      const arm = Math.cos(2 * (Math.atan2(dy, dx) - f / SPIN * Math.PI) + r * 0.52), star = (x * 53 + y * 97 + (x * y) % 7) % 71 === 0;
      c.fillStyle = r < 2.2 ? '#ffffff' : r < 3.6 ? '#fffbe6' : arm > 0.78 - (r > 11 ? -0.12 : 0) ? light : arm > 0.34 ? mid : star ? '#ffffff' : arm > -0.3 ? deep : '#0a0620';
      c.fillRect(f * HOLE + x, y, 1, 1);
    }
    return cv;
  });
  return [swirls[pair], Math.floor(t * 14) % SPIN];
}
/** The rune ring itself is a prop of the zone's atlas (`ring`); `y` = the spot where the hero stops. */
export function drawGate(c: C, g: StarGate, x: number, y: number, t: number, ring: (x: number, foot: number) => void): void {
  const [img, f] = swirl(g.pair, t), mid = y - 20 + Math.round(Math.sin(t * 1.6 + g.pair) * 1.4);
  c.drawImage(img, f * HOLE, 0, HOLE, HOLE, x - HOLE / 2, mid - HOLE / 2, HOLE, HOLE);
  ring(x, mid + 32);
  for (let i = 0; i < 5; i++) { // motes drawn in along a spiral
    const k = (t * 0.45 + i / 5) % 1, a = i * 2.4 + k * 4, r = 27 * (1 - k * k);
    c.fillStyle = k > 0.6 ? '#ffffff' : GATE_COL[g.pair][2];
    c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(mid + Math.sin(a) * r), k > 0.5 ? 1 : 2, k > 0.5 ? 1 : 2);
  }
}

/** Paved star floor of the island, baked into the ground. */
export function paveIsland(c: C, a: StarArena): void {
  const cx = a.spot.x, cy = a.spot.y;
  for (let j = -44; j <= 44; j++) for (let i = -56; i <= 56; i++) {
    const r = Math.hypot(i, j * 1.32), th = Math.atan2(j * 1.32, i);
    if (r > 54) continue;
    const five = (th + Math.PI / 2 + Math.PI * 4) % (Math.PI * 2 / 5) - Math.PI / 5; // a five-pointed star in the middle
    const star = r < 27 - Math.abs(five) * 27;
    const seam = Math.floor((th + Math.PI) * 24 / Math.PI) % 4 === 0 && r > 33;
    c.fillStyle = r > 52 ? '#120c2c' : r > 49.5 ? '#c9b8ff' : r > 47 ? '#4b3d86' : Math.abs(r - 31) < 1.1 ? '#a48df0' : star ? (five > 0 ? '#8f7be0' : '#5f4eb0')
      : seam ? '#372c6c' : (Math.floor(r / 8) + Math.floor((th + Math.PI) * 6 / Math.PI)) % 2 ? '#5a4c94' : '#665aa6';
    c.fillRect(cx + i, cy + j, 1, 1);
  }
}
const spark = (c: C, x: number, y: number, r: number, col: string): void => {
  c.fillStyle = col; c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1);
  c.fillStyle = '#ffffff'; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3);
};
/** Stars in the floor, rays between them and the bridges of light, plank by plank. */
export function drawIsland(c: C, a: StarArena, cx: number, cy: number, w: number, h: number, cols: number, t: number): void {
  const ox = a.spot.x - cx, oy = a.spot.y - cy;
  if (ox < -150 || ox > w + 150 || oy < -120 || oy > h + 120) return;
  for (const b of a.bridges) {
    const sx = b.star.x - cx, sy = b.star.y - cy;
    if (b.t < 0) { c.fillStyle = '#2a2156'; c.fillRect(sx - 3, sy, 7, 1); c.fillRect(sx, sy - 3, 1, 7); continue; }
    // the ray from the altar to the star, dotted like a constellation
    const k = Math.min(1, b.t / 0.5), n = 9;
    for (let i = 1; i < n * k; i++) { c.fillStyle = (i + Math.floor(t * 6)) % 4 ? '#8fd8ff' : '#ffffff'; c.fillRect(Math.round(ox + (sx - ox) * i / n), Math.round(oy + (sy - oy) * i / n), 2, 1); }
    if (k >= 1) spark(c, sx, sy, 5 + Math.round(Math.sin(t * 4) * 1.4), '#7fe9ff');
    b.tiles.forEach((tile, i) => {
      const p = Math.max(0, Math.min(1, (b.t - 0.55 - i * 0.2) / 0.28));
      if (!p) return;
      const x = tile % cols * T - cx, y = Math.floor(tile / cols) * T - cy, up = Math.round((1 - p) * (1 - p) * 12), flat = b.tiles[1] - b.tiles[0];
      const across = Math.abs(flat) === 1;
      const run = Math.floor(t * 14), R = (col: string, u: number, v: number, w: number, h: number): void => { c.fillStyle = col; if (across) c.fillRect(x + u, y + up + v, w, h); else c.fillRect(x + v, y + up + u, h, w); }; // u along the bridge, v across it
      c.globalAlpha = 0.3; R('#3f7dff', 0, -1, 16, 18); c.globalAlpha = 1;
      R('#123a78', 0, 14, 16, 2);
      for (let k = 0; k < 2; k++) { // glass planks with a star cut into every second one
        const u = k * 8, lit = (i * 2 + k - Math.floor(run / 8)) % 7 === 0;
        R('#2f7fd0', u, 2, 8, 12); R(lit ? '#d9fbff' : '#63bdf2', u, 3, 7, 10); R(lit ? '#ffffff' : '#9fe4ff', u, 3, 7, 3); R(lit ? '#ffffff' : '#c8f4ff', u, 3, 1, 10);
        if (k) { R('#ffffff', u + 3, 6, 1, 5); R('#ffffff', u + 1, 8, 5, 1); }
      }
      R('#f4ffff', 0, 1, 16, 1); R('#f4ffff', 0, 13, 16, 1); // rails
      const spark = (run + i * 5) % 24;
      if (spark < 16) { R('#ffe27a', spark, 1, 2, 1); R('#ffe27a', 15 - spark, 13, 2, 1); }
    });
  }
}

/** The jump: 0-0.38 s pulled in, an iris of stars closes and opens, 0.62-1 s stepping out. Returns how the hero is drawn. */
export const JUMP = 1, SWITCH = 0.5;
export function jumpPose(t: number): { size: number; lift: number } {
  const k = t < SWITCH ? Math.max(0, 1 - (t / 0.4) ** 2) : Math.min(1, Math.max(0, (t - 0.6) / 0.34)), e = t < SWITCH ? k : 1 - (1 - k) * (1 - k);
  return { size: Math.max(0.05, e), lift: Math.round((1 - e) * 22) };
}
export function drawIris(c: C, t: number, x: number, y: number, w: number, h: number, col: string): void {
  const open = t < SWITCH ? 1 - Math.min(1, Math.max(0, t - 0.16) / 0.3) ** 2 : Math.min(1, Math.max(0, t - 0.54) / 0.36) ** 2;
  if (open >= 1) return;
  const R = open * Math.hypot(w, h) * 0.8, S = 6;
  c.fillStyle = '#0d0828';
  for (let Y = 0; Y < h; Y += S) {
    const d = Math.abs(Y + S / 2 - y), half = d < R ? Math.floor(Math.sqrt(R * R - d * d) / S) * S : 0;
    if (!half) { c.fillRect(0, Y, w, S); continue; }
    if (x - half > 0) c.fillRect(0, Y, x - half, S);
    if (x + half < w) c.fillRect(x + half, Y, w - x - half, S);
  }
  for (let i = 0; i < 26; i++) { // stars rush past
    const a = i * 2.399, r = R + 8 + (i * 37 % 60) + (t < SWITCH ? 1 - t * 2 : (t - SWITCH) * 2) * 60;
    c.fillStyle = i % 3 ? col : '#ffffff';
    c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2 + i % 2, 2);
  }
}
