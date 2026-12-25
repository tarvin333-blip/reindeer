// Physics pixel particles layered on top of every combat effect (#stageParticleCanvas, 320x152).
// Two motions, both eased (never linear):
//   gather: things spiral in toward a point, accelerating, and wink out as they arrive (charge-up).
//   burst:  things fly out, drag + gravity pull them down.
//   float:  things rise slowly.
// PATCH 215 (user: "what are the loose pixels supposed to say?"): a particle is never a bare square. Every element has a
// SHAPE that reads as the thing itself, few and legible: ice = slivers and snow crystals, gold = sparks and twinkles,
// green = leaves, earth = lit rocks, water and milk = drops, reaper = souls, pink = hearts, holy = feathers.
// Light things (leaf, feather, flake) swing and drift down at a slant; they never drop in a straight line.
import { stageNow } from './stageClock';
import { PAL, type Palette } from './pixelArtFx';
import { isAdultMode } from '../state/saveStore';
import { bodyBox } from './bodyAnchor';

type Mode = 'gather' | 'burst' | 'float';
export type Shape = 'shard' | 'flake' | 'spark' | 'star' | 'leaf' | 'feather' | 'rock' | 'drop' | 'heart' | 'flame' | 'soul';
/** What each palette looks like when it is thrown (burst) and when it gathers or rises. */
const SHAPES: Array<[Palette, Shape, Shape]> = [
  [PAL.ice, 'shard', 'flake'], [PAL.gold, 'spark', 'star'], [PAL.fire, 'spark', 'flame'], [PAL.blood, 'drop', 'drop'],
  [PAL.aurora, 'star', 'star'], [PAL.holy, 'feather', 'star'], [PAL.violet, 'star', 'star'], [PAL.steel, 'spark', 'spark'],
  [PAL.green, 'leaf', 'leaf'], [PAL.earth, 'rock', 'rock'], [PAL.reaper, 'spark', 'soul'], [PAL.milk, 'drop', 'drop'], [PAL.pink, 'heart', 'heart']
];
function shapeOf(pal: Palette, mode: Mode): Shape {
  const s = SHAPES.find(q => q[0] === pal);
  const v = s ? s[mode === 'burst' ? 1 : 2] : 'spark';
  return v === 'drop' && pal === PAL.blood && !isAdultMode() ? 'spark' : v; // no blood drops in SFW mode
}
/** Shapes are bigger than the old squares, so fewer of them say more. */
const few = (n: number): number => Math.max(3, Math.round(n * 0.45));
const LIGHT = new Set<Shape>(['leaf', 'feather', 'flake']);
interface P {
  mode: Mode;
  x: number; y: number; vx: number; vy: number;
  tx: number; ty: number;          // gather target
  sx: number; sy: number;          // gather start
  swirl: number;
  t: number; life: number;
  size: number;                    // 0..1, small to large
  shape: Shape; ang: number; spin: number; landed: number;
  grav: number; drag: number; ground: number; bounce: number;
  pal: Palette;
}

const MAX = 420;
let parts: P[] = [];
let raf = 0;
let last = 0;

function layer(): HTMLCanvasElement | null {
  return document.getElementById('stageParticleCanvas') as HTMLCanvasElement | null;
}

/** Where a choreographed move lands (screen CSS x, 0 = none), e.g. the Vanguard ULT dive. */
let landScreenX = 0;
export function setLandingX(sx: number): void { landScreenX = sx; }
/** The landing point in particle-layer x, or null when no move set one. */
export function landingX(): number | null {
  const cv = layer();
  if (!landScreenX || !cv) return null;
  const r = cv.getBoundingClientRect();
  return r.width ? ((landScreenX - r.left) * cv.width) / r.width : null;
}

/** Body anchor of a fighter in particle-layer pixels: centre, ground (feet) and size. */
export function anchorOf(target: 'hero' | 'boss'): { x: number; y: number; ground: number; w: number; h: number } {
  const cv = layer();
  const b = cv ? bodyBox(target === 'hero' ? 'bPlayerCanvas' : 'bBossCanvas', cv) : null;
  if (b) return { x: b.cx, y: b.cy, ground: b.bottom, w: b.w, h: b.h };
  return target === 'hero' ? { x: 56, y: 108, ground: 146, w: 60, h: 75 } : { x: 264, y: 108, ground: 146, w: 60, h: 75 };
}

function rnd(a: number, b: number): number { return a + Math.random() * (b - a); }

function push(p: P): void {
  if (parts.length >= MAX) parts.shift();
  parts.push(p);
  if (!raf) { last = stageNow(); raf = requestAnimationFrame(tick); }
}

export interface GatherOpts { count?: number; radius?: number; ms?: number; pal?: Palette; ground?: number; shape?: Shape }
/** Motes spiral in from a ring around (x,y), speeding up (ease-in) and vanishing on arrival. */
export function gather(x: number, y: number, o: GatherOpts = {}): void {
  const n = few(o.count ?? 22), pal = o.pal ?? PAL.ice, R = o.radius ?? 34, ms = o.ms ?? 420;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
    const r = R * rnd(0.7, 1.15);
    const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r * 0.8;
    push({ mode: 'gather', x: sx, y: sy, vx: 0, vy: 0, tx: x, ty: y, sx, sy, swirl: rnd(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1),
      t: -rnd(0, ms * 0.35) / 1000, life: ms / 1000 * rnd(0.55, 0.8), size: Math.random(), shape: o.shape ?? shapeOf(pal, 'gather'), ang: rnd(0, 6.28), spin: rnd(-6, 6), landed: 0,
      grav: 0, drag: 0, ground: o.ground ?? 999, bounce: 0, pal });
  }
}

export interface BurstOpts {
  count?: number; speed?: number; pal?: Palette; gravity?: number; ground?: number;
  angle?: number; spread?: number;   // direction (rad, -PI/2 = up) and cone width; spread 2PI = all round
  life?: number; bounce?: number; big?: number; drag?: number; jitter?: number; shape?: Shape;
}
/** Shards fly out with drag + gravity, bounce on the ground line and cool down through the palette. */
export function burst(x: number, y: number, o: BurstOpts = {}): void {
  const n = few(o.count ?? 18), pal = o.pal ?? PAL.ice, shape = o.shape ?? shapeOf(pal, 'burst'), light = LIGHT.has(shape), sp = o.speed ?? 90, spread = o.spread ?? Math.PI * 2, ang = o.angle ?? -Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const a = ang + (spread >= Math.PI * 2 ? (i / n) * Math.PI * 2 + rnd(-0.25, 0.25) : rnd(-spread / 2, spread / 2));
    const v = sp * rnd(0.45, 1.1);
    const jx = rnd(-(o.jitter ?? 2), o.jitter ?? 2), jy = rnd(-(o.jitter ?? 2), o.jitter ?? 2);
    const off = 4 + rnd(0, 7); // starts already apart, never one clump
    push({ mode: 'burst', x: x + jx + Math.cos(a) * off, y: y + jy + Math.sin(a) * off, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tx: 0, ty: 0, sx: 0, sy: 0, swirl: 0,
      t: 0, life: (o.life ?? 0.75) * rnd(0.7, 1.2) * (light ? 1.6 : 1), size: Math.min(1, Math.random() * 0.7 + (o.big ?? 0.3) * 0.6),
      shape, ang: a, spin: rnd(-9, 9), landed: 0,
      grav: light ? Math.min(70, o.gravity ?? 70) : o.gravity ?? 260, drag: light ? 3 : o.drag ?? 2.2, ground: o.ground ?? 999, bounce: o.bounce ?? 0.45,
      pal });
  }
}

/** Sparks drifting upward (heals, blessings): slow rise, gentle sway, fade. */
export function float(x: number, ground: number, w: number, o: { count?: number; pal?: Palette; life?: number; shape?: Shape } = {}): void {
  const n = few(o.count ?? 14), pal = o.pal ?? PAL.green;
  for (let i = 0; i < n; i++) {
    const sx = x + rnd(-w / 2, w / 2), sy = ground - rnd(0, 10);
    push({ mode: 'float', x: sx, y: sy, vx: rnd(-6, 6), vy: -rnd(18, 42), tx: 0, ty: 0, sx, sy, swirl: rnd(0, 6.28),
      t: -rnd(0, 0.35), life: (o.life ?? 0.9) * rnd(0.7, 1.2), size: Math.random(), shape: o.shape ?? shapeOf(pal, 'float'), ang: rnd(0, 6.28), spin: rnd(-4, 4), landed: 0,
      grav: -8, drag: 0.6, ground: 999, bounce: 0, pal });
  }
}

export function clearParticles(): void {
  parts = [];
  const cv = layer();
  cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
}

const HEART = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'];
/** One particle, `k` = age 0..1. All shapes are rasterised on the layer's own pixels, no outlines. */
function paint(c: CanvasRenderingContext2D, p: P, k: number): void {
  const { hot, light, body, dark } = p.pal, x = p.x, y = p.y;
  const dot = (dx: number, dy: number, col: string, w = 1, h = 1): void => { c.fillStyle = col; c.fillRect(Math.round(x + dx), Math.round(y + dy), w, h); };
  // grows in fast, shrinks away at the end
  const g = Math.min(1, k / 0.1) * (p.mode === 'gather' ? 1 - k * 0.45 : Math.min(1, (1 - k) / 0.3)), big = p.size;
  const ca = Math.cos(p.ang), sa = Math.sin(p.ang), sp = Math.hypot(p.vx, p.vy);
  switch (p.shape) {
    case 'shard': { // splinter of ice: one lit side, one shaded side
      const L = (4 + big * 5) * g;
      for (let i = -L; i <= L; i += 0.7) {
        const w = (1 - Math.abs(i) / L) * (1.2 + big * 1.4) * (i > 0 ? 1 : 0.8);
        for (let q = -w; q <= w; q += 0.8) dot(ca * i - sa * q, sa * i + ca * q, w > 0.8 && q < -w * 0.55 ? hot : q < w * 0.1 ? light : q < w * 0.7 ? body : dark);
      }
      break;
    }
    case 'flake': { // small six-armed crystal, tumbling like paper
      const R = (2.4 + big * 2.2) * g, tum = 0.45 + 0.55 * Math.abs(Math.cos(p.t * 3 + p.swirl));
      for (let a = 0; a < 3; a++) {
        const t = p.ang + a * 1.047, cx = Math.cos(t) * tum, cy = Math.sin(t);
        for (let i = -R; i <= R; i++) dot(cx * i, cy * i, Math.abs(i) < R * 0.5 ? hot : light);
      }
      if (R > 3) dot(-1, -1, hot, 2, 2);
      break;
    }
    case 'spark': { // a streak along its own path: bright head, tail that dies out
      const v = p.mode === 'gather' ? 60 + k * 160 : sp, L = Math.min(11, 2 + v * 0.055) * g;
      const dx = p.mode === 'gather' ? p.tx - x : p.vx, dy = p.mode === 'gather' ? p.ty - y : p.vy, m = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < L; i += 0.8) dot(-dx / m * i, -dy / m * i, i < L * 0.25 ? hot : i < L * 0.6 ? light : body);
      if (big > 0.45 && L > 4) dot(0, 0, hot, 2, 2);
      break;
    }
    case 'star': { // four-point twinkle that opens and closes
      const R = Math.round((2 + big * 3) * (p.mode === 'gather' ? g : Math.abs(Math.sin(k * Math.PI * (big > 0.5 ? 1 : 2)))));
      for (let i = -R; i <= R; i++) { const col = Math.abs(i) > R * 0.6 ? body : light; dot(i, 0, col); dot(0, i, col); }
      if (R > 2) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) dot(a, b, light);
      if (R > 0) dot(0, 0, hot);
      break;
    }
    case 'leaf': case 'feather': { // pointed blade turning over as it falls: midrib, light half, dark half
      const f = p.shape === 'feather', L = (f ? 5.5 + big * 2.5 : 4 + big * 2.4) * g, turn = Math.cos(p.t * 5 + p.swirl), W = (f ? 1.5 : 2.3) * (0.25 + 0.75 * Math.abs(turn));
      for (let i = -L; i <= L; i += 0.7) {
        const w = Math.sin(((i + L) / (2 * L)) * Math.PI) * W, bend = (i * i / (L * L)) * 1.6;
        for (let q = -w; q <= w; q += 0.8) dot(ca * i - sa * (q + bend), sa * i + ca * (q + bend), f ? (q > w * 0.4 ? body : hot) : (q < 0) === turn > 0 ? (q < -w * 0.5 || q > w * 0.5 ? light : body) : dark);
      }
      if (!f) dot(ca * -L - sa * 1.6, sa * -L + ca * 1.6, dark);
      break;
    }
    case 'rock': { // lit boulder: light top left, dark underside
      const R = (1.6 + big * 2.2) * g;
      for (let j = -R; j <= R; j++) {
        const w = Math.sqrt(Math.max(0, R * R - j * j)) * (1 + 0.2 * Math.sin(j * 2 + p.swirl * 7));
        for (let i = -w; i <= w; i++) dot(i, j, i + j < -R * 0.7 ? hot : i + j < R * 0.15 ? light : i + j < R * 0.9 ? body : dark);
      }
      break;
    }
    case 'drop': { // round head, tail along the path; splats flat where it lands
      if (p.landed) { const w = Math.round((2 + big * 3) * (1 - p.landed / 0.16)); dot(-w, -1, light, w * 2 + 1, 1); dot(-w - 1, 0, body, w * 2 + 3, 1); if (p.landed < 0.07) { dot(-w - 2, -3, light); dot(w + 2, -3, light); } break; }
      const m = sp || 1, r = big > 0.5 ? 1 : 0, L = Math.min(5, 1 + sp * 0.03) * g;
      for (let i = 1; i <= L + r; i++) dot(-p.vx / m * i, -p.vy / m * i, body);
      dot(-r, -r, light, 2 + r, 2 + r); dot(-r, -r, hot);
      break;
    }
    case 'heart': {
      const n = g > 0.5 ? 0 : 2; if (g < 0.2) break;
      HEART.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x' && i >= n && i < 7 - n && j >= n / 2) dot(i - 3, j - 3, j < 2 && i > 0 && i < 3 ? light : i > 4 || j > 3 ? dark : body); }));
      break;
    }
    case 'flame': { // a tongue of fire: fat foot, licking tip
      const H = (4 + big * 5) * (1 - k * 0.7), W = 1.2 + big * 1.6;
      for (let j = 0; j < H; j++) {
        const q = j / H, w = W * (1 - q) * (0.6 + 0.4 * Math.sin(q * 3)), o = Math.sin(p.t * 14 + q * 3 + p.swirl) * q * 2;
        for (let i = -w; i <= w; i++) dot(i + o, -j, Math.abs(i) < w * 0.4 && q < 0.45 ? light : q < 0.65 ? body : dark);
      }
      break;
    }
    case 'soul': { // small ghost light with a waving tail
      const dx = p.mode === 'gather' ? p.tx - x : p.vx, dy = p.mode === 'gather' ? p.ty - y : p.vy, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, L = (6 + big * 6) * g;
      for (let i = 1; i < L; i++) { const w = Math.sin(i * 0.8 - p.t * 14) * (i / L) * 2.2, col = i < L * 0.4 ? body : dark; dot(-ux * i - uy * w, -uy * i + ux * w, col, i < L * 0.5 ? 2 : 1, i < L * 0.5 ? 2 : 1); }
      if (g > 0.3) { dot(-1, -2, light, 3, 4); dot(-2, -1, light, 5, 2); dot(-1, -1, dark); dot(1, -1, dark); }
      break;
    }
  }
}

function tick(): void {
  const now = stageNow();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const cv = layer();
  const c = cv?.getContext('2d');
  if (!cv || !c) { parts = []; raf = 0; return; }
  c.clearRect(0, 0, cv.width, cv.height);
  const alive: P[] = [];
  for (const p of parts) {
    p.t += dt;
    if (p.t < 0) { alive.push(p); continue; }
    const k = p.t / p.life;
    if (k >= 1 || (p.shape === 'spark' && p.mode === 'burst' && Math.hypot(p.vx, p.vy) < 14)) continue;
    if (p.landed) p.landed += dt;
    if (p.landed > 0.16) continue;
    p.ang += p.spin * dt * (p.shape === 'shard' ? 1 : 0.35);
    if (p.mode === 'gather') {
      // eased spiral: radius shrinks with ease-in (slow start, rushes in), angle winds up
      const e = k * k * k;
      const dx = p.sx - p.tx, dy = p.sy - p.ty;
      const rot = p.swirl * e * 1.6;
      const cs = Math.cos(rot), sn = Math.sin(rot);
      p.x = p.tx + (dx * cs - dy * sn) * (1 - e);
      p.y = p.ty + (dx * sn + dy * cs) * (1 - e);
    } else {
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt;
      p.vy += p.grav * dt;
      if (LIGHT.has(p.shape)) { p.vx += (Math.cos(p.t * 4 + p.swirl * 3) * 90 + 14) * dt; p.ang += Math.cos(p.t * 4 + p.swirl * 3) * 2.4 * dt; } // swings and slants down
      else if (p.mode === 'float') p.vx += Math.sin(p.t * 5 + p.swirl) * 10 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > p.ground) { // bounce on the floor, losing energy; tiny ones stick
        p.y = p.ground;
        if (p.shape === 'drop') { p.landed = p.landed || 0.001; p.vx = p.vy = 0; }
        if (p.shape === 'spark') continue; // a spark dies on the floor
        if (LIGHT.has(p.shape)) { p.vx = p.vy = p.spin = 0; } // lies where it fell
        p.vy = -Math.abs(p.vy) * p.bounce;
        p.vx *= 0.7;
        if (Math.abs(p.vy) < 12) p.vy = 0;
      }
    }
    paint(c, p, k);
    alive.push(p);
  }
  parts = alive;
  raf = parts.length ? requestAnimationFrame(tick) : 0;
  if (!raf) c.clearRect(0, 0, cv.width, cv.height);
}
