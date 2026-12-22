import { stageFloor, stageSet } from './bossRooms';

import { REALMS } from '../data/realms';
// Native pixels. Ambient state belongs to a single expedition, never its loot RNG.
import { box, hash, oval } from './meadow';
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type Hare = Point & { dx: number; hop: number; wait: number };
export type LivingState = { steps: (Point & { t: number })[]; hares: Hare[]; populated?: boolean };
type Scene = {
  foundry?: unknown;
  court?: unknown;
  zone: number;
  seed: number;
  kind: Uint8Array;
  life: LivingState;
  hx: number;
  hy: number;
  walking: boolean;
  paused: boolean;
  bossDead: boolean;
  bossRoom: { cx: number; cy: number };
};
const white = '#fff9de',
  dusk = '#241c39',
  gold = '#ffcf62';
// Foundation, midtone, trim, jewel, floor.
const palettes = [
  ['#54304a', '#b44742', '#ffcf65', '#54c08b', '#dd9c68'],
  ['#172c4d', '#3c6591', '#ace4fa', '#f4fcff', '#7596b0'],
  ['#102b54', '#155f82', '#54efd9', '#daffff', '#246a8b'],
  ['#211537', '#58408a', '#d78aff', '#77ebff', '#483a6c'],
  ['#2d2250', '#882349', '#f6c155', '#bdf6ff', '#7796c8'],
];
palettes.push(...REALMS.map(({palette:p})=>[p[9],p[10],p[11],p[12],p[3]]));
function shine(c: C, x: number, y: number, t: number, color: string) {
  const r = Math.round(1.5 + 1.4 * Math.sin(t * 5));
  box(c, color, x - r, y, 2 * r + 1);
  box(c, color, x, y - r, 1, 2 * r + 1);
  box(c, white, x, y);
}
function gem(c: C, x: number, y: number, r: number, col: string, shadow: string) {
  for (let j = -r; j <= r; j++) {
    const a = r - Math.abs(j);
    box(c, shadow, x - a, y + j, 2 * a + 1);
    box(c, col, x - a, y + j, a + 1);
  }
  box(c, white, x - 1, y - 1, 2, 2);
}
export function paintChest(c: C, z: number, x: number, y: number, lid: number, looted: boolean, t: number) {
  const [edge, main, trim, jewel] = palettes[z - 1];
  const metal = looted ? '#a2989a' : trim,
    lift = Math.round(lid * 6);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  oval(c, '#161a395c', 0, 5, 13, 3);
  for (const i of [-9, 6]) box(c, edge, i, 3, 4, 3);
  box(c, dusk, -11, -6, 22, 11);
  box(c, edge, -10, -5, 20, 9);
  box(c, main, -9, -3, 18, 5);
  box(c, metal, -9, 2, 18);
  for (const dx of [-8, 6]) {
    box(c, metal, dx, -5, 2, 9);
    box(c, white, dx, -2);
  }
  const top = -12 - lift;
  box(c, dusk, -9, top, 18, 3);
  box(c, dusk, -11, top + 2, 22, 7 + lift);
  box(c, main, -8, top + 1, 16, 3);
  box(c, main, -10, top + 3, 20, 4);
  box(c, metal, -9, top + 2, 18);
  box(c, metal, -10, top + 6, 20);
  for (const dx of [-8, 6]) box(c, metal, dx, top + 1, 2, 6);
  if (z === 1) {
    for (const side of [-1, 1]) oval(c, '#286952', side * 3, top, 3, 2);
    box(c, '#ff5649', -1, top - 1, 3, 3);
  } else if (z === 2) {
    box(c, white, -8, top, 16, 3);
    for (let i = -7; i <= 7; i += 4) box(c, '#c7f6ff', i, top + 3, 2, 2 + (i & 3));
  } else if (z === 3 || z === 4) {
    for (const dx of [-6, 0, 6]) gem(c, dx, top + 1, dx ? 2 : 4, jewel, trim);
  } else {
    for (const dx of [-7, 0, 7]) box(c, metal, dx - 1, top - 3, 3, 5);
    box(c, metal, -7, top, 15, 2);
  }
  if (lift) {
    box(c, edge, -9, top + 7, 18, lift);
    box(c, dusk, -9, -5, 18, 3);
    box(c, metal, -9, -2, 18);
  } else if (!looted) {
    box(c, edge, -3, -7, 6, 7);
    gem(c, 0, -4, 2, jewel, metal);
    shine(c, 8, -15, t, gold);
    shine(c, -11, -8, t + 0.6, white);
  } else box(c, '#aaa1a0', -2, -4, 4);
  c.restore();
}

// Render once into the terrain. All ornament is floor inlay or background scenery.
export function paintArena(c:C,z:number,x:number,y:number,kind:Uint8Array,cols:number) {
  stageFloor(c,z,x,y,kind,cols,palettes[z-1]);
}

const halos = new Map<string, HTMLCanvasElement>();
function glow(c: C, x: number, y: number, r: number, color: string) {
  let cv = halos.get(color);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    for (let a = 32; a >= 2; a -= 2) oval(g, color, 32, 32, a, a);
    halos.set(color, cv);
  }
  c.drawImage(cv, Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
}
function light(c: C, z: number, x: number, y: number, t: number, spriteOnly = false) {
  const flicker = Math.floor(Math.sin(t * 4 + x * 0.03) * 2);
  if (z === 5 || z === 1) {
    if (!spriteOnly) glow(c, x, y - 11, 34 + flicker, '#ffaf3610');
    oval(c, dusk, x, y, 5, 2);
    for (const dx of [-3, 0, 3]) {
      const h = dx ? 6 : 10;
      box(c, gold, x + dx - 1, y - h, 3, h);
      box(c, white, x + dx - 1, y - h, 1, h - 1);
      oval(c, '#ff7927', x + dx, y - h - 2, 2, 3);
      box(c, white, x + dx, y - h - 4, 1, 4 + flicker);
    }
  } else {
    glow(c, x, y - 10, 44 + flicker, z === 4 ? '#bd65ff12' : '#55edff13');
    gem(c, x, y - 7, 5, z === 4 ? '#dea3ff' : '#7fffff', '#4e8dcf');
    shine(c, x, y - 10, t, white);
  }
}
export function livingGround(c: C, st: Scene, cx: number, cy: number, w: number, h: number, cols: number, t: number, planted = false) {
  const z = st.zone,
    life = st.life,
    x = Math.round(st.hx),
    y = Math.round(st.hy);
  if (z >= 3) {
    box(c, z === 7 ? '#ffc7890d' : z === 5 ? '#1413432e' : z === 3 ? '#090e3c5c' : z === 10 ? '#1424603c' : z === 9 ? '#08102440' : '#0905284a', 0, 0, w, h);
    glow(c, x - cx, y - cy, 52, '#c8eaff09');
    if (!planted) for (let row = Math.max(1, Math.floor((cy - 44) / 16)); row <= Math.floor((cy + h + 56) / 16); row++) {
      for (
        let col = Math.max(1, Math.floor((cx - 44) / 16));
        col < Math.min(cols - 1, Math.ceil((cx + w + 44) / 16));
        col++
      ) {
        const i = row * cols + col;
        if (st.kind[i] !== 1 || st.kind[i + cols] !== 0) continue;
        if (z === 5 ? row % 6 !== 0 && hash(i) % 7 !== 0 : hash(i) % 3 !== 0) continue;
        if (z === 7) shine(c,col*16+8-cx,row*16-cy,t+i,'#fff4bf');
        else if (z === 6) glow(c,col*16+8-cx,row*16+4-cy,26,'#ff632b09');
        else if (z === 5) glow(c, col * 16 + 8 - cx, row * 16 + 4 - cy, 34, '#ffaf3610');
        else light(c, z, col * 16 + 8 - cx, row * 16 + 15 - cy, t + i);
      }
    }
  }
  const bx = st.bossRoom.cx * 16 + 8 - cx,
    by = st.bossRoom.cy * 16 + 8 - cy;
  if (by > -90 && by < h + 180) {
    if(!st.foundry && !st.court) stageSet(c,z,bx,by,t);
    if(st.bossDead) shine(c,bx,by,t,'#8bffbe');
  }
  if (z === 5 || (st.foundry && y<400)) return;
  const prev = life.steps[life.steps.length - 1];
  if (st.walking && !st.paused && (!prev || Math.hypot(x - prev.x, y - prev.y) >= 8)) life.steps.push({ x, y, t });
  while (life.steps.length && t - life.steps[0].t > 2.4) life.steps.shift();
  for (const step of life.steps) {
    const age = t - step.t,
      u = step.x - cx,
      v = step.y - cy + 6;
    c.globalAlpha = Math.max(0, Math.min(1, 2.4 - age));
    if (z === 7) {
      box(c,'#f29452',u-3,v,3,2);
      box(c,'#fffbd3',u+1,v-2,2,3);
    } else if (z === 1) {
      box(c, '#91aec5', u - 3, v, 2, 3);
      box(c, '#91aec5', u + 2, v - 2, 2, 3);
    } else {
      const r = Math.max(1, Math.round(6 * Math.min(1, age * 5, 2.4 - age)));
      oval(c, '#b3efff', u, v, r + 1, 3);
      oval(c, '#34779d', u, v, r, 2);
      box(c, '#7be3eb', u - 1, v - 1, Math.min(r, 3));
    }
  }
  c.globalAlpha = 1;
}
export function livingActors(
  c: C,
  st: Scene,
  cx: number,
  cy: number,
  w: number,
  h: number,
  cols: number,
  t: number,
  dt: number,
  q: { y: number; draw: () => void }[],
) {
  if (st.zone === 5) {
    // Sort sconces just in front of the wall, behind passing heroes.
    for (let row = Math.max(1, cy >> 4); row <= (cy + h + 16) >> 4; row++)
      for (let col = Math.max(1, cx >> 4); col < Math.min(cols, ((cx + w) >> 4) + 1); col++) {
        const i = row * cols + col;
        if (st.kind[i] !== 1 || st.kind[i + cols] !== 0 || col % 7 !== 3) continue;
        q.push({ y: row * 16 + 10, draw: () => light(c, 5, col * 16 + 8 - cx, row * 16 + 15 - cy, t + i, true) });
      }
  }
  if (st.zone !== 1) return;
  const life = st.life;
  if (!life.populated) {
    life.populated = true;
    for (let i = cols * 17; i < st.kind.length - cols * 2; i++) {
      if (hash(st.seed ^ i) % 130 !== 0 || st.kind[i] || st.kind[i + 1] || st.kind[i - 1]) continue;
      life.hares.push({ x: (i % cols) * 16 + 8, y: Math.floor(i / cols) * 16 + 8, hop: 0, dx: 1, wait: hash(i) % 4 });
    }
  }
  for (const a of life.hares) {
    if (a.x < cx - 15 || a.x > cx + w + 15 || a.y < cy - 15 || a.y > cy + h + 15) continue;
    const near = Math.hypot(st.hx - a.x, st.hy - a.y) < 46;
    if (!st.paused) {
      a.wait -= dt;
      if (!a.hop && (a.wait <= 0 || (near && a.wait > 0.8))) {
        a.dx = near ? (st.hx < a.x ? 1 : -1) : Math.sin(t + a.y) > 0 ? 1 : -1;
        const i = Math.floor(a.y / 16) * cols + Math.floor(a.x / 16);
        if (st.kind[i + a.dx]) a.dx *= -1;
        if (!st.kind[i + a.dx]) a.hop = 1;
        a.wait = near ? 0.5 : 2.3;
      }
      if (a.hop) {
        const step = Math.min(a.hop, dt * 3.2);
        a.hop -= step;
        a.x += a.dx * step * 16;
      }
    }
    const x = Math.round(a.x - cx),
      y = a.y - cy,
      lift = Math.round(Math.sin(a.hop * Math.PI) * 6);
    q.push({
      y: a.y,
      draw: () => {
        oval(c, '#18384f54', x, y, 6, 2);
        c.save();
        c.translate(x, y - lift);
        c.scale(a.dx, 1);
        oval(c, '#865465', 0, -3, 5, 3);
        oval(c, '#eeb887', 0, -4, 4, 2);
        oval(c, '#a56862', 3, -6, 3, 3);
        box(c, '#a56862', 1, -12, 2, 6);
        box(c, '#bf7967', 4, -11, 2, 5);
        box(c, dusk, 4, -7);
        box(c, white, -6, -5, 3, 3);
        c.restore();
      },
    });
  }
  const phase = (t + (st.seed % 11)) % 14;
  if (phase < 6) {
    for (let j = 0; j < 3; j++) {
      const x = Math.round(((w + 96) * phase) / 6) - j * 18 - 12,
        y = 48 + j * 12 + Math.round(12 * Math.sin(phase + j));
      const wing = Math.round(3 * Math.sin(t * 10 + j));
      box(c, '#273754', x - 2, y, 6, 2);
      box(c, gold, x + 4, y, 2);
      for (let k = 1; k <= 6; k++)
        for (const side of [-1, 1]) box(c, '#40567b', x + side * k, y + Math.round((k * wing) / 6), 2, 2);
    }
  }
}
