// PATCH 127. Static terrain is baked once; only the visible canopy and glints animate.
import { box, hash, oval, stamp, strip } from './meadow';
type C = CanvasRenderingContext2D;
const white = '#fffdf1',
  ruby = '#d93645',
  gold = '#ffc34f',
  ink = '#372940';
const themes = [
  // floor, shade, fleck, path, path edge, water, depths, shore, glint, needles (shadow/mid/light), snow
  [
    '#e0eff8',
    '#c9dfee',
    '#f8feff',
    '#edc5a2',
    '#be9079',
    '#48b9cf',
    '#258ab4',
    '#8ee8e0',
    '#e1fff2',
    '#123f50',
    '#166557',
    '#389373',
    '#faffff',
  ],
  [
    '#cce2f5',
    '#aac8e6',
    '#effaff',
    '#aac5df',
    '#779abc',
    '#6faad8',
    '#4276ad',
    '#91eafa',
    '#f5ffff',
    '#233d68',
    '#306386',
    '#609fb0',
    '#f4ffff',
  ],
  [
    '#ecdcc3',
    '#dfc6a9',
    '#fff2d5',
    '#c6946a',
    '#956248',
    '#619e9e',
    '#3c778a',
    '#93c8b7',
    '#eaffe5',
    '#303d43',
    '#426443',
    '#87a356',
    '#ffe1a1',
  ],
  [
    '#d6c7ea',
    '#c3b2dc',
    '#fff0ff',
    '#afa1d7',
    '#8867ad',
    '#8271cf',
    '#594bb0',
    '#58dfd7',
    '#ccfff8',
    '#382555',
    '#61468c',
    '#ad6db5',
    '#fae9ff',
  ],
  [
    '#ad96a0',
    '#927d8e',
    '#dbc0ac',
    '#887380',
    '#624b60',
    '#f56c36',
    '#c33036',
    '#ffb446',
    '#fff18c',
    '#2d243f',
    '#533750',
    '#975154',
    '#d78262',
  ],
];
function spark(c: C, x: number, y: number, f: number, col: string) {
  box(c, col, x, y);
  if (f === 0) {
    box(c, col, x - 1, y, 3);
    box(c, col, x, y - 1, 1, 3);
    box(c, white, x, y);
  }
}
// Unequal swept boughs overlap at the trunk. Snow rests on the upper face of each branch.
function evergreen(c: C, z: number, v: number, f: number) {
  const p = themes[z - 1],
    sway = [0, 1, 0, -1][f],
    height = [36, 29, 38, 24, 32, 34][v],
    top = 40 - height;
  const lean = (v % 3) - 1;
  box(c, ink, 13, 31, 6, 10);
  box(c, '#93563b', 14, 32, 3, 8);
  box(c, '#d48c52', 14, 35, 1, 4);
  for (let level = 3; level >= 0; level--) {
    const t = level / 3,
      cy = top + Math.floor((height - 14) * t);
    const cx = 16 + Math.round((1 - t) * (sway + lean * 2));
    const width = 5 + level * 2 + (v === 2 ? -1 : v === 1 ? 2 : 0);
    for (const side of [-1, 1]) {
      const len = width + ((v + level + (side > 0 ? 1 : 0)) % 3);
      for (let a = len; a >= 0; a--) {
        const n = a / len,
          x = cx + a * side;
        const y = cy + Math.floor(7 * n + Math.sin(n * Math.PI) * 2) + (side === 1 ? 1 : 0);
        const tuft = (a + v + level) % 4,
          hanging = tuft === 0 ? 2 : tuft === 1 ? 1 : 0;
        const h = Math.floor(9 - 6 * n) + hanging;
        box(c, p[9], x, y, 1, h);
        box(c, p[10], x, y, 1, h - 2);
        if (side < 0 || tuft === 1) box(c, p[11], x, y, 1, Math.max(1, h - 4));
        if (z !== 3 && (n < 0.83 || level === 0)) {
          const snow = 1 + Math.floor((1 - n) * 3) + ((a + level) % 5 === 0 ? 1 : 0);
          box(c, z === 4 ? '#b793d6' : '#91c5d6', x, y, 1, snow + 1);
          if (side < 0 || n < 0.45 || tuft === 0) box(c, p[12], x, y - 1, 1, snow);
        }
      }
    }
    if ((v === 0 || v === 4) && level > 0) {
      for (let a = -width + 2; a <= width - 2; a++) {
        const y = cy + 7 + Math.round(2 * Math.cos((a * 3) / width));
        box(c, '#774939', cx + a, y);
        if ((a + width) % 5 === 2) {
          const bright = (f + level + a + 12) % 4 === 0;
          box(c, bright ? gold : ruby, cx + a - 1, y, 3, 3);
          box(c, white, cx + a - 1, y);
          if (bright) spark(c, cx + a, y, 0, gold);
        }
      }
    }
  }
  if (v === 0) {
    const x = 16 + sway + lean * 2;
    box(c, gold, x - 2, top, 5, 2);
    box(c, gold, x, top - 2, 1, 6);
    spark(c, x, top, f, white);
  }
}
function shard(c: C, x: number, y: number, h: number, r: number, tilt: number, colors: string[]) {
  for (let a = 0; a < h; a++) {
    const w = Math.min(r, Math.floor((h - a) * 0.6)),
      mid = x + Math.round((tilt * a) / h);
    box(c, colors[0], mid - w, y - a, w * 2 + 1);
    box(c, colors[1], mid - w, y - a, w + 1);
    if (a > h * 0.38) box(c, colors[2], mid - w, y - a, 1 + Math.floor(w / 2));
    if (a > h * 0.75) box(c, white, mid, y - a);
  }
}
function prop(c: C, z: number, v: number, f: number) {
  const p = themes[z - 1];
  oval(c, '#35294c44', 16, 39, 13, 3);
  if ((z === 1 && v < 5) || (z === 2 && v < 3) || (z === 3 && v < 3) || (z === 4 && v === 1)) {
    evergreen(c, z, v, f);
    return;
  }
  if (z === 1) {
    for (let j = 0; j < 3; j++) {
      const x = 7 + j * 8,
        y = 34 - (j % 2) * 6;
      oval(c, p[9], x, y, 7, 6);
      oval(c, p[11], x, y - 2, 6, 4);
      oval(c, white, x, y - 5, 5, 2);
      box(c, ruby, x - 2, y, 3, 3);
      box(c, gold, x + 2, y - 1, 2, 2);
    }
    return;
  }
  if (z === 3) {
    for (let j = 0; j < 3; j++) {
      const x = [3, 15, 9][j],
        y = 26 - (j === 2 ? 12 : 0);
      const color = [ruby, '#3f8497', '#cc8541'][(v + j) % 3];
      box(c, ink, x, y, 13, 14);
      box(c, color, x + 1, y + 1, 11, 11);
      box(c, white, x + 1, y + 1, 11, 2);
      if (v === 4) {
        box(c, gold, x + 5, y + 2, 3, 11);
        box(c, gold, x + 1, y + 6, 11, 2);
      } else {
        box(c, gold, x + 3, y + 4, 7, 6);
        box(c, color, x + 4, y + 5, 5, 4);
        box(c, white, x + 6, y + 6, 1, 2);
      }
    }
    spark(c, 15, 12, f, gold);
    return;
  }
  if (z === 5 && v < 3) {
    for (let side of [-1, 1])
      for (let j = 0; j < 11; j++) {
        const x = 15 + side * j,
          y = 28 - j - (side > 0 ? 5 : 0);
        box(c, p[9], x, y, 3, 5);
        box(c, p[10], x, y, 2);
        if (j === 7) box(c, p[9], x, y - 6, 2, 8);
      }
    for (let j = 0; j < 30; j++) {
      const x = 14 + Math.round(Math.sin(j * 0.22 + v) * 2);
      box(c, p[9], x, 40 - j, j < 8 ? 7 : 4);
      box(c, p[10], x, 40 - j, 2);
      if (j % 9 < 5) box(c, p[11], x + 2, 40 - j);
    }
    spark(c, 10 + v * 5, 13 - f * 2, f, gold);
    return;
  }
  const col =
    z === 2
      ? ['#496da9', '#70c6e2', '#befbff']
      : z === 4
        ? v % 2
          ? ['#3f468d', '#2999bb', '#6dffee']
          : ['#573689', '#a466dc', '#f4aeff']
        : ['#362b42', '#604052', '#aa5c54'];
  shard(c, 15, 37, 20 + v * 3, 7, v % 2 ? 3 : -2, col);
  shard(c, 11, 39, 13 + v, 5, -6, col);
  shard(c, 21, 40, 16 + v, 5, 5, col);
  if (z === 5) {
    for (let j = 0; j < 9; j++) box(c, j % 4 === f ? gold : '#fa632e', 12 + (j % 4), 30 + j, 2);
  }
  spark(c, 14, 17 - v * 3, f, p[8]);
  spark(c, 23, 25, (f + 2) % 4, p[8]);
}
function ornament(c: C, z: number, i: number) {
  const p = themes[z - 1];
  oval(c, '#49395230', 8, 13, 7, 2);
  if (i === 0) {
    // Paired lantern posts at the village entrance.
    box(c, ink, 7, 3, 3, 11);
    box(c, ink, 4, 3, 9, 7);
    box(c, p[9], 3, 2, 11, 2);
    box(c, p[12], 5, 1, 7, 2);
    box(c, z === 4 ? p[7] : gold, 5, 4, 7, 5);
    box(c, white, 6, 4, 3, 4);
    box(c, ink, 8, 4, 1, 5);
  } else if (z === 1) {
    if (i === 1) {
      box(c, white, 5, 4, 3, 10);
      box(c, white, 6, 2, 6, 3);
      box(c, white, 10, 4, 3, 3);
      for (let y = 5; y < 14; y += 4) box(c, ruby, 5, y, 3, 2);
      box(c, ruby, 8, 2, 2, 3);
    } else {
      for (let j = 0; j < 3; j++) {
        oval(c, p[10], 4 + j * 4, 10 - (j % 2) * 3, 3, 2);
        box(c, ruby, 4 + j * 3, 10 - j, 2, 2);
      }
      box(c, white, 3, 7, 4, 1);
    }
  } else if (z === 3) {
    oval(c, '#8c5038', 8, 9, 5, 5);
    oval(c, gold, 8, 9, 4, 4);
    oval(c, '#996248', 8, 9, 2, 2);
    for (const x of [-1, 1]) {
      box(c, '#8c5038', 7 + x * 5, 8, 3, 3);
      box(c, '#8c5038', 7, 8 + x * 5, 3, 3);
    }
  } else if (z === 5) {
    oval(c, p[9], 7, 11, 6, 3);
    box(c, '#ff7534', 5, 9, 7, 2);
    box(c, gold, 7, 8, 2, 2);
    box(c, p[9], 11, 5, 2, 2);
  } else {
    const col = z === 4 ? ['#7c529c', '#cb82db', '#fff1ff'] : ['#6497ba', '#96deef', '#ffffff'];
    shard(c, 6, 13, 6 + i, 2, -2, col);
    shard(c, 10, 13, 6, 2, 2, col);
  }
}
function build(z: number) {
  const p = themes[z - 1];
  return {
    canopy: strip(32, 44, 24, (c, i) => prop(c, z, i >> 2, i % 4)),
    decor: strip(16, 16, 3, (c, i) => ornament(c, z, i)),
    ground: strip(16, 16, 8, (c, i) => {
      box(c, p[0], 0, 0, 16, 16);
      for (let j = 0; j < 5; j++) {
        const v = hash(98 + i * 7 + j);
        box(c, j % 2 ? p[1] : p[2], v % 14, (v >>> 9) % 16, 1 + (v % 3));
      }
      if (i === 7) {
        box(c, p[1], 2, 10, 10, 2);
        box(c, p[2], 4, 9, 8);
        box(c, p[1], 10, 7, 3);
      }
    }),
    edges: strip(16, 16, 32, (c, i) => {
      const wet = i >= 16;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const a = Math.min(i & 1 ? y : 16, i & 4 ? 15 - y : 16),
            b = Math.min(i & 8 ? x : 16, i & 2 ? 15 - x : 16);
          const d = Math.min(a, b, Math.floor((a + b - 2) * 0.75)),
            v = hash(x + 16 * y);
          let col = wet
            ? d < 1
              ? p[2]
              : d === 1
                ? p[4]
                : d < 4
                  ? p[7]
                  : p[5]
            : d < 1
              ? p[0]
              : d === 1
                ? p[4]
                : p[3];
          if (!wet && d > 2 && (v % 19 === 1 || (z === 3 && y % 5 === 0) || (z === 5 && x % 7 === y % 5)))
            col = p[4];
          box(c, col, x, y);
        }
    }),
  };
}
const kits = new Map<number, ReturnType<typeof build>>();
export function forestKit(z: number) {
  if (!kits.has(z)) kits.set(z, build(z));
  return kits.get(z)!;
}
interface MapArt {
  zone: number;
  seed: number;
  kind: Uint8Array;
  gate: { x: number; y: number };
  landmarks: { tx: number; ty: number }[];
  events: { x: number; y: number }[];
  warps: { x: number; y: number }[];
  chests: { x: number; y: number }[];
}
export function paintTerrain(c: C, st: MapArt, trail: Uint8Array) {
  const { kind, zone: z, seed } = st,
    k = forestKit(z),
    p = themes[z - 1],
    w = c.canvas.width / 16;
  const reserved = new Set(
    [...st.events, ...st.warps, ...st.chests].map((o) => Math.floor(o.y / 16) * w + Math.floor(o.x / 16)),
  );
  for (let i = 0; i < kind.length; i++) {
    const tx = i % w,
      ty = Math.floor(i / w),
      x = tx * 16,
      y = ty * 16,
      v = hash(i ^ seed),
      wet = kind[i] === 2;
    if (wet || (!kind[i] && trail[i])) {
      const same = (n: number) => (wet ? kind[n] === 2 : !kind[n] && trail[n]);
      const mask = (same(i - w) ? 0 : 1) | (same(i + 1) ? 0 : 2) | (same(i + w) ? 0 : 4) | (same(i - 1) ? 0 : 8);
      stamp(c, k.edges, mask + (wet ? 16 : 0), x, y);
      // Distance to adjacent banks, including inside corners. Dither only the transition.
      if (wet) {
        for (let dy = 0; dy < 16; dy++)
          for (let dx = 0; dx < 16; dx++) {
            const u = dx < 8 ? dx : 15 - dx,
              b = dy < 8 ? dy : 15 - dy;
            const di = dx < 8 ? -1 : 1,
              dj = dy < 8 ? -w : w;
            const d = Math.min(
              same(i + di) ? 16 : u,
              same(i + dj) ? 16 : b,
              same(i + di + dj) ? 16 : Math.max(u, b) + Math.min(u, b) * 0.5,
            );
            const n = hash(x + dx + 2048 * (y + dy));
            if (d >= 5 && d >= 7 + (n % 4)) box(c, p[6], x + dx, y + dy);
            else if (d >= 4 && d < 7 && n % 8 === 0) box(c, p[7], x + dx, y + dy);
          }
        if (z === 2 && v % 3 === 1)
          for (let j = 0; j < 9; j++) box(c, p[8], x + 4 + j, y + 10 - Math.floor(j / 3), 1, 1);
      }
      continue;
    }
    stamp(c, k.ground, v % 8, x, y);
    if (kind[i] === 1) {
      box(c, p[9] + '44', x, y, 16, 16);
      continue;
    }
    if (kind[i] || reserved.has(i) || st.landmarks.some((l) => Math.abs(l.tx - tx) < 4 && Math.abs(l.ty - ty) < 5))
      continue;
    const fringe = [i - 1, i + 1, i - w, i + w].some((j) => kind[j] === 1);
    if (fringe && z === 1 && v % 3 === 0) {
      oval(c, p[1], x + 8, y + 10, 7, 3);
      oval(c, p[2], x + 7, y + 9, 6, 2);
    }
    if (v % (fringe ? 5 : 43) === 0) stamp(c, k.decor, 1 + ((v >> 8) & 1), x, y);
    if (!fringe && v % 17 === 0) {
      for (let j = 0; j < 3; j++) box(c, p[1], x + 4 + j * 3, y + 8 - (j % 2) * 3, 2, 3);
    }
  }
  for (const dx of [-40, 24]) {
    stamp(c, k.decor, 0, st.gate.x + dx, st.gate.y - 16);
    if (z === 1) {
      const side = dx < 0 ? -1 : 1;
      stamp(c, k.decor, 2, st.gate.x + dx + side * 10, st.gate.y - 12);
      stamp(c, k.decor, 1, st.gate.x + dx + side * 17, st.gate.y - 22);
    }
  }
}
export function paintForest(
  c: C,
  st: MapArt & { hx: number; hy: number; explored: Uint8Array },
  q: { y: number; draw: () => void }[],
  cx: number,
  cy: number,
  w: number,
  h: number,
  cols: number,
  t: number,
) {
  const k = forestKit(st.zone),
    frame = Math.floor(t * 4),
    p = themes[st.zone - 1];
  for (let y = Math.max(0, cy >> 4); y <= (cy + h + 36) >> 4; y++)
    for (let x = Math.max(0, (cx - 10) >> 4); x < cols && x <= (cx + w + 10) >> 4; x++) {
      const i = y * cols + x;
      if (!st.explored[i]) continue;
      const v = hash(i ^ st.seed),
        px = x * 16 - cx,
        py = y * 16 - cy;
      if (st.kind[i] === 2 && v % 3 === 0) {
        const u = (v + frame) % 8;
        box(c, p[8], px + 3 + Math.min(u, 8 - u), py + 6, 5);
        box(c, p[7], px + 5, py + 9, 3);
        if (u === 2) spark(c, px + 6, py + 5, 0, p[8]);
      }
      if (st.kind[i] !== 1) continue;
      const type = (v >>> 8) % 6,
        dx = (v % 5) - 2,
        dy = ((v >>> 16) % 5) - 2;
      q.push({
        y: y * 16 + 8,
        draw: () => {
          const behind = Math.abs(st.hx - x * 16 - 8) < 23 && st.hy < y * 16 + 8 && st.hy > y * 16 - 34;
          if (behind) c.globalAlpha = 0.42;
          stamp(c, k.canopy, type * 4 + ((frame + Math.floor(x / 3) + y) % 4), px - 8 + dx, py - 26 + dy);
          if (behind) c.globalAlpha = 1;
        },
      });
    }
}
