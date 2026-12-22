// Physics pixel particles layered on top of every combat effect (#stageParticleCanvas, 320x152).
// Two motions, both eased (never linear):
//   gather — motes spiral in toward a point, accelerating, and wink out as they arrive (charge-up).
//   burst  — shards fly out, drag + gravity pull them down, they bounce on the ground line,
//            cool from hot white → light → body → dark as they age, then blink out.
// Plain squares, no outlines (user rule). Positions come from the fighters' bodies (bodyAnchor).
import { PAL, type Palette } from './pixelArtFx';
import { bodyBox } from './bodyAnchor';

type Mode = 'gather' | 'burst' | 'float';
interface P {
  mode: Mode;
  x: number; y: number; vx: number; vy: number;
  tx: number; ty: number;          // gather target
  sx: number; sy: number;          // gather start
  swirl: number;
  t: number; life: number;
  size: number;
  grav: number; drag: number; ground: number; bounce: number;
  pal: Palette;
  px: number; py: number;          // previous position (for a 1px motion trail)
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
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}

export interface GatherOpts { count?: number; radius?: number; ms?: number; pal?: Palette; ground?: number }
/** Motes spiral in from a ring around (x,y), speeding up (ease-in) and vanishing on arrival. */
export function gather(x: number, y: number, o: GatherOpts = {}): void {
  const n = o.count ?? 22, R = o.radius ?? 34, ms = o.ms ?? 420;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
    const r = R * rnd(0.7, 1.15);
    const sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * r * 0.8;
    push({ mode: 'gather', x: sx, y: sy, vx: 0, vy: 0, tx: x, ty: y, sx, sy, swirl: rnd(0.6, 1.4) * (Math.random() < 0.5 ? -1 : 1),
      t: -rnd(0, ms * 0.35) / 1000, life: ms / 1000 * rnd(0.55, 0.8), size: Math.random() < 0.3 ? 2 : 1,
      grav: 0, drag: 0, ground: o.ground ?? 999, bounce: 0, pal: o.pal ?? PAL.ice, px: sx, py: sy });
  }
}

export interface BurstOpts {
  count?: number; speed?: number; pal?: Palette; gravity?: number; ground?: number;
  angle?: number; spread?: number;   // direction (rad, -PI/2 = up) and cone width; spread 2PI = all round
  life?: number; bounce?: number; big?: number; drag?: number; jitter?: number;
}
/** Shards fly out with drag + gravity, bounce on the ground line and cool down through the palette. */
export function burst(x: number, y: number, o: BurstOpts = {}): void {
  const n = o.count ?? 18, sp = o.speed ?? 90, spread = o.spread ?? Math.PI * 2, ang = o.angle ?? -Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const a = ang + (spread >= Math.PI * 2 ? (i / n) * Math.PI * 2 + rnd(-0.25, 0.25) : rnd(-spread / 2, spread / 2));
    const v = sp * rnd(0.45, 1.1);
    const jx = rnd(-(o.jitter ?? 2), o.jitter ?? 2), jy = rnd(-(o.jitter ?? 2), o.jitter ?? 2);
    push({ mode: 'burst', x: x + jx, y: y + jy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tx: 0, ty: 0, sx: 0, sy: 0, swirl: 0,
      t: 0, life: (o.life ?? 0.75) * rnd(0.6, 1.2), size: Math.random() < (o.big ?? 0.3) ? 2 : 1,
      grav: o.gravity ?? 260, drag: o.drag ?? 2.2, ground: o.ground ?? 999, bounce: o.bounce ?? 0.45,
      pal: o.pal ?? PAL.ice, px: x, py: y });
  }
}

/** Sparks drifting upward (heals, blessings): slow rise, gentle sway, fade. */
export function float(x: number, ground: number, w: number, o: { count?: number; pal?: Palette; life?: number } = {}): void {
  const n = o.count ?? 14;
  for (let i = 0; i < n; i++) {
    const sx = x + rnd(-w / 2, w / 2), sy = ground - rnd(0, 10);
    push({ mode: 'float', x: sx, y: sy, vx: rnd(-6, 6), vy: -rnd(18, 42), tx: 0, ty: 0, sx, sy, swirl: rnd(0, 6.28),
      t: -rnd(0, 0.35), life: (o.life ?? 0.9) * rnd(0.7, 1.2), size: Math.random() < 0.3 ? 2 : 1,
      grav: -8, drag: 0.6, ground: 999, bounce: 0, pal: o.pal ?? PAL.green, px: sx, py: sy });
  }
}

export function clearParticles(): void {
  parts = [];
  const cv = layer();
  cv?.getContext('2d')?.clearRect(0, 0, cv.width, cv.height);
}

function colourAt(p: P, k: number): string {
  // ages hot → light → body → dark
  return k < 0.12 ? p.pal.hot : k < 0.4 ? p.pal.light : k < 0.75 ? p.pal.body : p.pal.dark;
}

function tick(now: number): void {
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
    if (k >= 1) continue;
    p.px = p.x; p.py = p.y;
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
      if (p.mode === 'float') p.vx += Math.sin(p.t * 5 + p.swirl) * 10 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > p.ground) { // bounce on the floor, losing energy; tiny ones stick
        p.y = p.ground;
        p.vy = -Math.abs(p.vy) * p.bounce;
        p.vx *= 0.7;
        if (Math.abs(p.vy) < 12) p.vy = 0;
      }
    }
    const col = p.mode === 'gather' ? (k > 0.85 ? p.pal.hot : k > 0.5 ? p.pal.light : p.pal.body) : colourAt(p, k);
    // blink out at the end of life instead of a soft fade (reads as pixel art)
    if (k > 0.82 && Math.floor(p.t * 30) % 2 === 0) { alive.push(p); continue; }
    c.fillStyle = col;
    const s = p.size;
    const sp = Math.hypot(p.x - p.px, p.y - p.py);
    if (sp > 1.5) { // short trail for fast pixels
      c.globalAlpha = 0.5;
      c.fillRect(Math.round(p.px), Math.round(p.py), 1, 1);
      c.globalAlpha = 1;
    }
    c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    alive.push(p);
  }
  parts = alive;
  raf = parts.length ? requestAnimationFrame(tick) : 0;
  if (!raf) c.clearRect(0, 0, cv.width, cv.height);
}
