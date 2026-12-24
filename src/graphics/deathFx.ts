/**
 * An ordinary monster's end (PATCH 260, user): frost runs up the body, it cracks, bursts, and every pixel of its own sprite
 * crumbles into ice flakes (18+ mode: and flakes of blood) that swing down and lie strewn over the floor.
 * Guardians, captains and PvP avatars never crumble. Nothing is loaded: the picture is read once from the fighter's canvas.
 */
import { isAdultMode } from '../state/saveStore';
import type { StageDef } from '../data/itemsAndStages';
import { effectSound } from '../audio/cues';
import type { FxStage } from './classFx';
import { playStage } from './combatVfx';
import { wipeStageSplatter } from './splatterFx';

/** ms: the frost has reached the head, the body bursts, the floor is quiet again. */
export const CRUMBLE = { frost: 210, burst: 290, done: 1300 };
const KEEP_MS = 20000; // it lies there until the next fight clears the stage

export const crumbles = (s: StageDef, pvp: boolean): boolean => !pvp && !s.isBoss && !s.captain;

type Kind = 'dust' | 'sliver' | 'flake' | 'blood';
interface Grain {
  x: number; y: number; vx: number; vy: number; col: string; own: string;
  shard: number; edge: boolean; free: number; kind: Kind; sway: number; floor: number; lies: boolean; stays: boolean; gone: number;
}
interface Shard { x: number; y: number; vx: number; vy: number; dx: number; dy: number }

const ICE = ['#3f7fb4', '#5fb0e4', '#93d3f4', '#cdeefc', '#ffffff'], BLOOD = ['#8e1426', '#b81d33', '#d8384a'];
const GRAV = 230;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** Reads the sprite and deals every pixel to one of the shards. Units are art pixels of the 64px frame. */
function read(cv: HTMLCanvasElement, blood: boolean): { grains: Grain[]; shards: Shard[]; top: number; bottom: number } | null {
  const W = cv.width, H = cv.height, d = cv.getContext('2d', { willReadFrequently: true })?.getImageData(0, 0, W, H).data;
  if (!d) return null;
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 100;
  const px: Array<[number, number]> = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) px.push([x, y]);
  if (!px.length) return null;
  const top = px[0][1], bottom = px[px.length - 1][1], cx = px.reduce((n, p) => n + p[0], 0) / px.length;
  const shards: Shard[] = Array.from({ length: 15 }, (_, i) => {
    const [x, y] = px[Math.floor((i + Math.random()) / 15 * px.length)], up = 1 - (y - top) / Math.max(1, bottom - top);
    // thrown away from the blow (it came from the left), the upper pieces higher and further
    return { x, y, vx: (x - cx) * 2.6 + rnd(-8, 26), vy: -rnd(18, 42) - up * 48, dx: 0, dy: 0 };
  });
  const near = (x: number, y: number): number => {
    let best = 0, dist = 1e9;
    shards.forEach((s, i) => { const q = Math.abs(s.x - x) + Math.abs(s.y - y) * 1.2; if (q < dist) { dist = q; best = i; } });
    return best;
  };
  const grains = px.map(([x, y]): Grain => {
    const o = (y * W + x) * 4, lum = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255, shard = near(x, y), r = Math.random();
    const kind: Kind = blood && r < 0.2 ? 'blood' : r > 0.965 ? 'flake' : r > 0.66 ? 'sliver' : 'dust';
    return {
      x, y, vx: 0, vy: 0, own: `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`, col: ICE[Math.min(4, Math.floor(lum * 5))],
      shard, edge: near(x + 1, y) !== shard || near(x, y + 1) !== shard, free: CRUMBLE.burst + 40 + Math.random() ** 1.4 * 420,
      kind, sway: rnd(0, 6.28), floor: rnd(-2.4, 1.6), lies: false, stays: kind === 'flake' || Math.random() < (kind === 'dust' ? 0.35 : 0.6), gone: rnd(420, 760)
    };
  });
  return { grains, shards, top, bottom };
}

/** Starts the scene on the enemy where it stands now. */
export function crumble(): void {
  const cv = document.getElementById('bBossCanvas') as HTMLCanvasElement | null;
  const seen = cv && read(cv, isAdultMode());
  if (!cv || !seen) return;
  const { grains, shards, top, bottom } = seen, tall = Math.max(1, bottom - top), box = cv.getBoundingClientRect();
  cv.classList.add('crumbled'); // the pieces take over; a new fight takes the class away again
  wipeStageSplatter(0.45); // drops that clung to the body would hang in the air
  effectSound('boss', 'foe_crumble', CRUMBLE.done);
  let last = 0, ox = 0, oy = 0, left = 0, right = 0;

  const step = (s: FxStage, from: number, dt: number): void => {
    const u = s.half * 2, line = (s.ground - oy) / u;
    if (from >= CRUMBLE.burst) for (const p of shards) { p.vy += GRAV * dt; p.vx *= 1 - 1.4 * dt; p.dx += p.vx * dt; p.dy += p.vy * dt; }
    for (const g of grains) {
      if (g.lies) continue;
      const p = shards[g.shard];
      if (from < g.free) {
        if (g.y + p.dy < line + g.floor - 1 || from < CRUMBLE.burst) continue;
        g.free = from; // this piece has reached the floor: it falls apart there
      }
      if (g.free > 0) { // leaves its shard and goes its own way
        g.x += p.dx; g.y = Math.min(g.y + p.dy, line + g.floor);
        g.vx = p.vx * 0.55 + rnd(-16, 16); g.vy = Math.min(20, p.vy * 0.4) - rnd(0, 26); g.gone += from; g.free = -1;
      }
      const light = g.kind === 'flake' ? 0.42 : g.kind === 'dust' ? 0.5 : 1;
      g.vy = Math.min(g.vy + GRAV * light * dt, 130 * light);
      g.vx *= 1 - 2.2 * dt;
      g.x += (g.vx + Math.sin(from / 130 + g.sway) * 16 * (1 - light * 0.7)) * dt;
      g.y += g.vy * dt;
      g.x = Math.max(left, Math.min(right, g.x));
      if (g.y >= line + g.floor) { g.y = line + g.floor; g.lies = true; }
    }
  };

  const draw = (s: FxStage, ms: number): void => {
    const c = s.front, u = s.half * 2, fine = Math.max(1, Math.round(s.half));
    if (!ox) {
      const f = c.canvas.getBoundingClientRect(), k = c.canvas.width / Math.max(1, f.width);
      ox = (box.left - f.left) * k; oy = (box.top - f.top) * k;
      left = -ox / u + 1; right = (c.canvas.width - ox) / u - 3;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) for (; last < CRUMBLE.done * 2; last += 16) step(s, last, 0.016);
    }
    for (; last < Math.min(ms, CRUMBLE.done * 2.5); last += 16) step(s, last, 0.016);
    const t = Math.max(ms, last), rime = bottom + 2 - (t / CRUMBLE.frost) * (tall + 6), cracked = t > CRUMBLE.frost * 0.6;
    const dot = (x: number, y: number, col: string, w = u, h = u): void => { c.fillStyle = col; c.fillRect(Math.round(ox + x * u), Math.round(oy + y * u), w, h); };
    for (const g of grains) {
      if (g.free > 0) { // still part of the body or of a shard
        const p = shards[g.shard], crack = cracked && g.edge;
        const line = Math.abs(g.y - rime) < 1.5;
        dot(g.x + p.dx, g.y + p.dy, line || (crack && t < CRUMBLE.burst) ? '#ffffff' : g.y > rime ? (crack ? ICE[0] : g.col) : g.own);
        continue;
      }
      if (!g.stays) { if (t > g.gone || (g.lies && g.kind === 'dust')) continue; }
      const red = BLOOD[Math.floor(g.sway) % 3], turn = Math.abs(Math.cos(t / 90 + g.sway));
      switch (g.kind) {
        case 'dust': dot(g.x, g.y, g.col, fine, fine); break;
        case 'blood':
          if (g.lies) dot(g.x, g.y, red, g.sway > 4 ? u * 2 : u + fine, fine);
          else { dot(g.x, g.y, red, fine, u + fine); }
          break;
        case 'sliver':
          if (g.lies) { dot(g.x, g.y, g.col, u + fine, fine); if (g.sway > 3) dot(g.x + 0.5, g.y - 0.5, ICE[3], fine, fine); }
          else if (turn > 0.5) { dot(g.x, g.y, g.col, fine, fine); dot(g.x + 0.5, g.y - 0.5, ICE[3], fine, fine); dot(g.x + 1, g.y - 1, ICE[4], fine, fine); }
          else dot(g.x, g.y - 0.5, ICE[3], fine, u);
          break;
        case 'flake': { // six-armed crystal that tumbles like a leaf, then lies flat
          const w = g.lies ? 1 : 0.4 + 0.6 * turn, h = g.lies ? 0.5 : 1;
          for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) dot(g.x + a * w * (a && b ? 0.6 : 1), g.y + b * h * (a && b ? 0.6 : 1), a && b ? ICE[2] : ICE[3], fine, fine);
          dot(g.x, g.y, ICE[4], fine, fine);
        }
      }
      if (g.lies && g.kind !== 'blood' && Math.sin(t / 310 + g.sway * 9) > 0.985) dot(g.x, g.y - 0.5, '#ffffff', fine, fine); // a glint on the ice
    }
  };
  playStage(KEEP_MS, draw);
}
