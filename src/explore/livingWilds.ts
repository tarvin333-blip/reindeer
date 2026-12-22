import { candyArt } from './candy';
import { forgeArt, foundryFloor } from './magma';
import { REALMS } from '../data/realms';
// Native pixels. Ambient state belongs to a single expedition, never its loot RNG.
import { box, hash, oval } from './meadow';
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type Hare = Point & { dx: number; hop: number; wait: number };
export type LivingState = { steps: (Point & { t: number })[]; hares: Hare[]; populated?: boolean };
type Scene = {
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
export function paintArena(c: C, z: number, x: number, y: number) {
  const [edge, main, trim, jewel, floor] = palettes[z - 1];
  c.save();
  c.translate(x, y);
  const arch = z === 5,
    ginger = z === 1 || z === 7;
  for (let j = -10; j <= 10; j++)
    for (let i = -16; i <= 16; i++) {
      if (!arch && Math.abs(i) + Math.abs(j) > 22) continue;
      box(c, edge, i * 8 - 4, j * 8 - 4, 8, 8);
      box(c, floor, i * 8 - 4, j * 8 - 4, 8, 7);
      if ((i + j) % 2 === 0) box(c, '#10193419', i * 8 - 4, j * 8 - 4, 8, 7);
      if (Math.abs(i) === 15 || Math.abs(j) === 9) box(c, trim, i * 8 - 4, j * 8 - 4, 7, 7);
    }
  if (z === 6) { c.restore(); foundryFloor(c,x,y); return; }
  if (arch || ginger) {
    box(c, edge, -24, -80, 48, 168);
    box(c, trim, -22, -80, 44, 168);
    box(c, main, -19, -80, 38, 168);
    for (let j = -72; j < 86; j += 8) for (const dx of [-16, 16]) gem(c, dx, j, 2, trim, edge);
  }
  if (ginger) {
    // Scalloped cookie with a piped icing swirl and holly.
    oval(c, edge, 0, 0, 67, 49);
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12;
      oval(c, '#924027', Math.round(61 * Math.cos(a)), Math.round(44 * Math.sin(a)), 9, 7);
    }
    oval(c, '#b86134', 0, 0, 60, 44);
    for (let j = 0; j < 270; j++) {
      const a = j / 15,
        r = 8 + j / 6;
      oval(c, white, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.72), 2, 2);
    }
    for (const side of [-1, 1]) {
      oval(c, '#257358', side * 14, 25, 15, 6);
      oval(c, '#388658', side * 25, 18, 8, 6);
      box(c, '#83c482', side * 14 - 7, 24, 14);
      oval(c, main, side * 6, 25, 6, 6);
      box(c, white, side * 6 - 3, 22, 2, 2);
    }
    oval(c, '#d73142', 0, 31, 6, 6);
  } else if (arch) {
    // Royal runner with a five-point crown and twin flanking steps.
    for (let j = 0; j < 4; j++) {
      box(c, edge, -71 + j * 7, -48 + j * 6, 142 - j * 14, 96 - j * 12);
      box(c, j % 2 ? trim : floor, -70 + j * 7, -47 + j * 6, 140 - j * 14, 94 - j * 12);
    }
    box(c, main, -44, -48, 88, 100);
    for (const side of [-1, 1]) for (let j = -41; j <= 45; j += 12) gem(c, side * 39, j, 3, trim, edge);
    for (let i = -30; i <= 30; i++) {
      const top = 6 - Math.round(17 * Math.pow(Math.cos((i * Math.PI) / 15), 2)) + (i === 0 ? -3 : 0);
      box(c, trim, i, top, 1, 20 - top);
      box(c, white, i, top, 1, 2);
    }
    box(c, trim, -31, 22, 63, 4);
    for (let i = -2; i <= 2; i++) gem(c, i * 15, -12, 4, jewel, edge);
    for (let i = -1; i <= 1; i++) gem(c, i * 19, 12, 5, jewel, edge);
  } else if (z === 4) {
    // Shadow well, suspended stone spokes and a square central dais.
    for (let j = 0; j < 7; j++) oval(c, j % 2 ? edge : '#160f30', 0, 0, 72 - j * 7, 53 - j * 5);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        box(c, trim, side * (32 + j * 9) - 3, -6, 7, 12);
        box(c, main, side * (32 + j * 9) - 3, -5, 7, 10);
      }
      for (let j = 0; j < 4; j++) box(c, main, -10, side * (28 + j * 7) - 2, 20, 5);
    }
    for (let j = -28; j <= 28; j++) {
      const r = 35 - Math.abs(j);
      box(c, trim, -r, j, r * 2 + 1);
      box(c, main, 2 - r, j, 2 * r - 3);
    }
    gem(c, 0, 0, 17, jewel, edge);
    gem(c, 0, 0, 10, trim, main);
  } else {
    // Fractured floe in the pass, faceted turquoise geode in the cave.
    for (let j = -50; j <= 50; j++) {
      const r = z === 2 ? Math.round(69 * Math.sqrt(1 - (j / 50) ** 2)) : 72 - Math.floor(Math.abs(j) * 0.8);
      box(c, edge, -r, j, 2 * r + 1);
      if (r > 5) box(c, trim, 4 - r, j, 2 * r - 7);
      if (r > 12 && Math.abs(j) < 46) box(c, main, 9 - r, j, 2 * r - 17);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      for (let j = 5; j < 40; j++) {
        const u = Math.round(Math.cos(a) * j * 1.42),
          v = Math.round(Math.sin(a) * j);
        box(c, trim, u - 1, v - 1, 3, 3);
        if (z === 2 && j >= 22 && j <= 32)
          for (const sign of [-1, 1]) {
            const fork = a + sign * 0.84;
            box(
              c,
              white,
              Math.round(Math.cos(a) * 31 + Math.cos(fork) * (j - 22) * 1.42),
              Math.round(Math.sin(a) * 22 + Math.sin(fork) * (j - 22)),
              2,
              2,
            );
          }
      }
      if (z === 3) gem(c, Math.round(Math.cos(a) * 38), Math.round(Math.sin(a) * 28), 10, jewel, edge);
    }
    gem(c, 0, 0, 10, trim, edge);
  }
  for (const side of [-1, 1]) {
    for (const j of [-54, 42]) {
      c.save();
      c.translate(side * 88, j);
      oval(c, '#14163850', 0, 6, 16, 5);
      if (ginger) {
        box(c, edge, -6, -31, 12, 37);
        box(c, white, -4, -30, 8, 34);
        for (let k = 0; k < 8; k++)
          for (let a = 0; a < 8; a++) box(c, main, a - 4, 1 - k * 4 - Math.floor(a / 3), 1, 2);
        oval(c, edge, 0, -29, 11, 10);
        oval(c, '#27815c', 0, -30, 10, 9);
        oval(c, white, 0, -30, 5, 4);
        for (const dx of [-5, 0, 5]) box(c, '#ff514d', dx - 1, -25, 3, 3);
      } else if (arch) {
        box(c, edge, -10, -38, 20, 43);
        box(c, floor, -7, -34, 14, 34);
        for (const dx of [-6, 4]) box(c, jewel, dx, -34, 2, 34);
        for (const k of [-35, -4]) {
          box(c, edge, -12, k, 24, 8);
          box(c, trim, -11, k + 1, 22, 3);
        }
        gem(c, 0, -39, 8, trim, main);
        box(c, main, -5, -28, 10, 19);
        gem(c, 0, -19, 3, trim, edge);
      } else {
        for (const dx of [-9, 8, 0]) {
          const h = dx ? 20 : z === 2 ? 32 : 42;
          for (let n = 0; n < h; n++) {
            const r = Math.min(dx ? 5 : 8, Math.floor((h - n) * 0.48)),
              u = dx + Math.round((dx * n) / 28);
            box(c, edge, u - r, 4 - n, 2 * r + 1);
            box(c, trim, u - r, 4 - n, r + 1);
            if (n > h * 0.5) box(c, jewel, u - r, 4 - n, 2);
          }
        }
      }
      c.restore();
    }
  }
  if (arch) {
    for (let i = -3; i <= 3; i++) {
      const h = 12 - Math.abs(i) * 2;
      box(c, edge, i * 12 - 6, -74 - h, 12, h + 13);
      box(c, trim, i * 12 - 5, -74 - h, 10, 3);
      box(c, jewel, i * 12 - 4, -71 - h, 8, h + 4);
    }
  } else if (z === 4) {
    for (let i = -4; i <= 4; i++) gem(c, i * 13, -65 + Math.abs(i) * 3, 5, trim, edge);
  } else if (z === 2) {
    for (let i = -6; i <= 6; i++) box(c, white, i * 11, -68 + (i % 3) * 3, 10, 3);
  } else if (z === 3) {
    for (let i = -5; i <= 5; i++) gem(c, i * 12, -69, 3 + Math.abs(i % 4), jewel, trim);
  } else {
    for (let i = -7; i <= 7; i++) oval(c, i % 2 ? white : main, i * 9, -65 - Math.floor((i * i) / 4), 4, 4);
  }
  c.restore();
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
export function livingGround(c: C, st: Scene, cx: number, cy: number, w: number, h: number, cols: number, t: number) {
  const z = st.zone,
    life = st.life,
    x = Math.round(st.hx),
    y = Math.round(st.hy);
  if (z >= 3) {
    box(c, z === 7 ? '#ffc7890d' : z === 5 ? '#14134342' : z === 3 ? '#090e3c70' : '#09052866', 0, 0, w, h);
    glow(c, x - cx, y - cy, 52, '#c8eaff09');
    for (let row = Math.max(1, Math.floor((cy - 44) / 16)); row <= Math.floor((cy + h + 56) / 16); row++) {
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
  if (by > -90 && by < h + 100) {
    if(z===7) {
      candyArt(c,2,bx,by-28,106);
      for(const side of [-1,1]) {
        candyArt(c,1,bx+side*89,by-15,56);
        candyArt(c,7,bx+side*93,by+60,42);
      }
    } else if (z===6) {
      forgeArt(c,6,bx,by-29,98);
      for(const side of [-1,1]){
        forgeArt(c,7,bx+side*95,by-20,52);
        forgeArt(c,3,bx+side*90,by+60,37);
        glow(c,bx+side*85,by+44,35,'#ff63130a');
      }
    } else for (const dx of [-88, 88]) for (const dy of [-54, 42]) light(c, z, bx + dx, by + dy, t);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + t * 0.28;
      shine(
        c,
        bx + Math.round(Math.cos(a) * 62),
        by + Math.round(Math.sin(a) * 45),
        t + j,
        st.bossDead ? '#8bffbe' : palettes[z - 1][2],
      );
    }
  }
  if (z === 5) return;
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
        if (st.kind[i] !== 1 || st.kind[i + cols] !== 0 || (row % 6 !== 0 && hash(i) % 7 !== 0)) continue;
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
