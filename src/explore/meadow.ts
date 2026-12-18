// Cookie Meadow prototype. All frames are drawn once at native pixel resolution.
// The same transparent strips can be exported for replacement by an artist.
type C = CanvasRenderingContext2D;
const frost = '#fffef2',
  ice = '#b3d3ed',
  ink = '#40304b',
  red = '#c53443',
  gold = '#ffbb49';
function box(c: C, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function strip(w: number, h: number, n: number, paint: (c: C, i: number) => void) {
  const image = document.createElement('canvas');
  image.width = w * n;
  image.height = h;
  const c = image.getContext('2d')!;
  for (let i = 0; i < n; i++) {
    c.save();
    c.translate(i * w, 0);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    paint(c, i);
    c.restore();
  }
  return { image, w, h, n };
}
function stamp(c: C, s: ReturnType<typeof strip>, i: number, x: number, y: number) {
  c.drawImage(s.image, (i % s.n) * s.w, 0, s.w, s.h, x, y, s.w, s.h);
}
function hash(i: number) {
  const v = Math.imul(i ^ (i >>> 16), 0x45d9f3b);
  const mixed = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}
function snow(c: C, i: number) {
  box(c, '#dfedf9', 0, 0, 16, 16);
  for (let j = 0; j < 6; j++) {
    const v = hash(i * 17 + j);
    box(c, j % 2 ? '#f8fcff' : '#d0e4f6', v % 14, (v >>> 9) % 16, 1 + (v % 3));
  }
  if (i === 6) {
    box(c, '#c0dbef', 2, 10, 11, 2);
    box(c, '#8baac5', 4, 7, 7, 4);
    box(c, '#afcce1', 5, 6, 5, 4);
    box(c, frost, 4, 6, 6, 2);
    box(c, ice, 10, 9, 3, 2);
  }
  if (i === 3) {
    for (let j = 0; j < 5; j++) {
      const x = 3 + j * 2,
        y = 10 - (j % 3);
      box(c, '#9bb8d0', x, y, 1, 3);
      box(c, '#648fa6', x - 1, y, 1, 2);
      box(c, j % 3 ? frost : red, x - 1, y - 1, 2, 1);
    }
  }
}
// Mask bits N,E,S,W indicate exposed edges. Matching tiles share a flat edge.
function terrain(c: C, mask: number, water: boolean) {
  const palette = water
    ? [frost, ice, '#537da8', '#4bb8cf', '#76dfde', '#38a4c8']
    : ['#dfedf9', '#c6d4e2', '#cfaa95', '#e3bea1', '#efd1ad', '#eac39f'];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const a = Math.min(mask & 1 ? y : 16, mask & 4 ? 15 - y : 16);
      const b = Math.min(mask & 8 ? x : 16, mask & 2 ? 15 - x : 16);
      const d = Math.min(a, b, Math.floor((a + b - 2) * 0.75));
      const j = hash(x + 16 * y);
      const band = Math.max(0, d - (j % 11 === 0 ? 1 : 0));
      box(c, palette[band < 5 ? band : !water && j % 9 === 0 ? 4 : 5], x, y);
    }
}
function fir(c: C, i: number) {
  const swing = [0, 1, 0, -1][i % 4],
    decorated = i < 4;
  box(c, '#53749955', 2, 26, 20, 3);
  box(c, ink, 9, 21, 6, 8);
  box(c, '#ad6244', 10, 22, 2, 6);
  for (let tier = 2; tier >= 0; tier--) {
    const cx = 12 + (tier === 2 ? 0 : swing),
      top = 1 + tier * 6;
    for (let y = 0; y < 13; y++) {
      const w = Math.floor((y * (6 + tier * 2)) / 12);
      for (let x = -w; x <= w; x++) {
        const edge = Math.abs(x) === w;
        const cap = y + Math.floor(Math.abs(x) / 3) + (Math.abs(x + 2) % 4 === 0 ? -2 : 0);
        const tone =
          edge || y === 12
            ? '#194259'
            : cap < 7
              ? x > 1
                ? ice
                : frost
              : cap < 9
                ? '#85bbcd'
                : x > 1
                  ? '#1c5966'
                  : y % 3 === 1
                    ? '#399488'
                    : '#267674';
        box(c, tone, cx + x, top + y + (Math.abs(x) % 3 === 2 ? 1 : 0));
      }
    }
    if (decorated) {
      for (const x of [-3, 1, 4]) {
        const y = top + 9 - (x === 1 ? 0 : 2);
        box(c, ink, cx + x - 1, y, 3, 3);
        box(c, (x + tier + i) % 3 ? red : gold, cx + x - 1, y, 2, 2);
        box(c, frost, cx + x - 1, y);
      }
    }
  }
}
function windowLight(c: C, x: number, y: number, f: number) {
  box(c, ink, x - 2, y - 2, 12, 14);
  box(c, '#e4863b', x, y, 8, 10);
  box(c, f % 3 ? '#ffe384' : '#fff4ad', x + 1, y + 1, 6, 7);
  box(c, '#885047', x + 3, y, 1, 10);
  box(c, '#885047', x, y + 4, 8);
  box(c, frost, x - 2, y + 10, 12, 2);
}
function cottage(c: C, f: number) {
  box(c, '#43588360', 3, 66, 58, 5);
  box(c, ink, 7, 36, 50, 32);
  for (let j = 0; j < 7; j++) {
    box(c, '#985039', 9, 38 + j * 4, 46, 3);
    box(c, '#cd7746', 9, 38 + j * 4, 44);
  }
  box(c, ink, 44, 15, 10, 22);
  box(c, '#9d4740', 45, 16, 7, 19);
  box(c, frost, 42, 13, 13, 4);
  for (let j = 0; j < 3; j++) {
    const t = (j * 3 + f) % 9;
    box(c, '#aac5dda0', 48 + Math.floor(t / 2), 11 - t, 4 + (t % 3), 2);
    box(c, '#ffffffeb', 48 + Math.floor(t / 2), 10 - t, 3 + (t % 3), 2);
  }
  for (let y = 0; y < 26; y++) {
    const w = Math.min(30, 3 + y + Math.floor(y / 4));
    box(c, ink, 32 - w, 16 + y, 2 * w);
    box(c, y % 5 === 1 ? '#8f3541' : '#bd4645', 34 - w, 16 + y, 2 * w - 4);
    if (y < 12) box(c, y < 10 ? frost : ice, 33 - w, 16 + y, 2 * w - 2);
    box(c, frost, 32 - w, 16 + y, 3);
    box(c, ice, 29 + w, 16 + y, 3);
  }
  box(c, ink, 2, 41, 60, 3);
  box(c, frost, 2, 39, 60, 3);
  for (let x = 3; x < 61; x += 4) {
    box(c, frost, x, 41, 2, (x % 5) + 1);
    box(c, (x + f) % 3 ? gold : red, x + 2, 43, 2, 2);
  }
  windowLight(c, 13, 50, f);
  windowLight(c, 43, 50, f + 1);
  box(c, ink, 25, 47, 14, 21);
  box(c, '#306462', 27, 49, 10, 18);
  box(c, '#49947b', 28, 49, 2, 17);
  box(c, gold, 34, 58, 2, 2);
  box(c, red, 30, 52, 5, 3);
  box(c, frost, 24, 66, 16, 2);
  box(c, ink, 28, 30, 8, 8);
  box(c, gold, 30, 32, 4, 4);
}
function arch(c: C, f: number) {
  for (const x of [6, 45]) {
    box(c, ink, x, 12, 6, 26);
    box(c, frost, x + 1, 12, 4, 24);
    for (let y = 14; y < 35; y += 6) for (let j = 0; j < 4; j++) box(c, red, x + 1 + j, y + 2 - (j >> 1), 1, 3);
    box(c, ink, x - 2, 35, 10, 4);
    box(c, ice, x - 1, 35, 8, 2);
  }
  box(c, ink, 3, 7, 51, 8);
  box(c, '#974d37', 4, 8, 49, 5);
  box(c, frost, 2, 6, 53, 3);
  for (let x = 4; x < 54; x += 3) {
    const y = 11 + Math.round(Math.sin(((x - 4) * Math.PI) / 48) * 5);
    box(c, '#184655', x, y, 4, 4);
    box(c, '#32826a', x, y, 3, 2);
    box(c, (x + f) % 4 === 0 ? frost : x % 2 ? gold : red, x, y + 3, 2, 2);
  }
  box(c, red, 22, 12, 13, 6);
  box(c, '#922c47', 26, 13, 5, 8);
  box(c, gold, 27, 13, 3, 4);
}
function makeKit() {
  return {
    snow: strip(16, 16, 8, snow),
    trail: strip(16, 16, 16, (c, i) => terrain(c, i, false)),
    lake: strip(16, 16, 16, (c, i) => terrain(c, i, true)),
    pine: strip(24, 32, 8, fir),
    hut: strip(64, 72, 8, cottage),
    gate: strip(56, 40, 4, arch),
    ripple: strip(16, 16, 8, (c, f) => {
      const x = 4 + Math.round(2 * Math.sin((f * Math.PI) / 4));
      box(c, '#bcf9fa', x, 7, 5);
      box(c, '#82dee9', 11 - x, 9, 3);
    }),
  };
}
let kit: ReturnType<typeof makeKit> | undefined;
export function meadowKit() {
  return (kit ??= makeKit());
}

export function meadowBase(c: C, kind: Uint8Array, trail: Uint8Array, seed: number) {
  const k = meadowKit(),
    w = c.canvas.width / 16;
  for (let i = 0; i < kind.length; i++) {
    const x = (i % w) * 16,
      y = Math.floor(i / w) * 16;
    const wet = kind[i] === 2;
    if (wet || (!kind[i] && trail[i])) {
      const same = (j: number) => (wet ? kind[j] === 2 : !kind[j] && trail[j]);
      const mask = (same(i - w) ? 0 : 1) | (same(i + 1) ? 0 : 2) | (same(i + w) ? 0 : 4) | (same(i - 1) ? 0 : 8);
      stamp(c, wet ? k.lake : k.trail, mask, x, y);
    } else {
      const v = hash(i ^ seed);
      stamp(c, k.snow, v % 3 === 0 ? v % 8 : [0, 1, 2, 4, 5, 7][(v >>> 8) % 6], x, y);
    }
    if (wet) {
      const distance = Math.min(x, y, c.canvas.width - x - 16, c.canvas.height - y - 16);
      if (distance >= 16 && [i - w, i - 1, i + 1, i + w].every((j) => kind[j] === 2)) {
        for (let dy = 0; dy < 16; dy++)
          for (let dx = 0; dx < 16; dx++) {
            const shallow = (dx < 8 ? 8 - dx : dx - 7) + (dy < 8 ? 8 - dy : dy - 7);
            const corner = i + (dx < 8 ? -1 : 1) + (dy < 8 ? -w : w);
            if (kind[corner] === 2 || shallow < 12) box(c, '#298eb9', x + dx, y + dy);
          }
      }
    }
    if (kind[i] === 1) box(c, '#98bbd6', x, y, 16, 16);
  }
}
export function meadowProps(
  c: C,
  st: { kind: Uint8Array; seed: number; hx: number; hy: number; explored: Uint8Array },
  q: { y: number; draw: () => void }[],
  cx: number,
  cy: number,
  w: number,
  h: number,
  cols: number,
  t: number,
) {
  const k = meadowKit(),
    frame = Math.floor(t * 4);
  for (let y = Math.max(0, cy >> 4); y <= (cy + h + 24) >> 4; y++) {
    for (let x = Math.max(0, (cx - 4) >> 4); x < cols && x <= (cx + w + 4) >> 4; x++) {
      const i = y * cols + x;
      if (!st.explored[i]) continue;
      const v = hash(i ^ st.seed),
        px = x * 16 - cx,
        py = y * 16 - cy;
      if (st.kind[i] === 2 && v % 3 === 0) stamp(c, k.ripple, frame + v, px, py);
      if (st.kind[i] !== 1) continue;
      q.push({
        y: y * 16 + 8,
        draw: () => {
          const behind = Math.abs(st.hx - x * 16 - 8) < 19 && st.hy < y * 16 + 8 && st.hy > y * 16 - 24;
          if (behind) c.globalAlpha = 0.5;
          stamp(c, k.pine, (v % 5 ? 4 : 0) + ((frame + v) % 4), px - 4, py - 14);
          if (behind) c.globalAlpha = 1;
        },
      });
    }
  }
}
export function meadowSteps(c: C, x: number, y: number) {
  for (let i = 0; i < 5; i++) {
    const left = x - 5 + (i % 2 ? 2 : -2);
    box(c, '#97acc5', left, y + 5 * i, 10, 4);
    box(c, '#cec5bb', left, y + 5 * i, 9, 3);
    box(c, frost, left, y + 5 * i, 6);
  }
}
export function meadowHut(c: C, x: number, y: number, t: number) {
  stamp(c, meadowKit().hut, Math.floor(t * 4), x - 32, y - 70);
}
export function meadowGate(c: C, x: number, y: number, t: number) {
  stamp(c, meadowKit().gate, Math.floor(t * 4), x - 28, y - 31);
}
