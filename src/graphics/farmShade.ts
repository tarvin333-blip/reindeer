/**
 * Real shadows on the farm (PATCH 290). One sun, low on the left. Every thing that stands has a simple body: a house (footprint, walls,
 * ridge), a box, or something round. From the body follows where its shadow lies on the ground AND how high it reaches there, so a
 * shadow that meets a bush, a wall, a pumpkin or a hero climbs up on it. Everything is worked out once, when the land changes.
 */
export type Body = 'round' | 'house' | 'box' | 'flat';
/** A tile of a sheet; `x` = its middle, `foot` = the line it stands on, `up` = rows of the tile above that line. */
export interface Thing { flipped?: boolean; key: string; img: HTMLImageElement; sx: number; sy: number; size: number; x: number; foot: number; up: number; body: Body }
/** One step up = this far over the ground. */
export const SUN_X = 0.78, SUN_Y = 0.27;

const alphas = new Map<string, { w: number; a: Uint8Array }>();
function alphaOf(img: HTMLImageElement): { w: number; a: Uint8Array } {
  let q = alphas.get(img.src);
  if (!q) {
    const c = document.createElement('canvas'), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight, x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 127 ? 1 : 0;
    alphas.set(img.src, q = { w, a });
  }
  return q;
}
interface Shape { front: number; pts: Int16Array } // pts = dx, dy, height the shadow reaches there, does it lie on the ground
const shapes = new Map<string, Shape>();
const BX = 48, BY = 56, BW = 150, BH = 96;
/** The shadow of one tile, seen from the middle of its foot line. */
function shapeOf(q: Thing): Shape {
  const key = `${q.img.src}|${q.sx}|${q.sy}|${q.body}|${!!q.flipped}`, had = shapes.get(key);
  if (had) return had;
  const { w, a } = alphaOf(q.img), n = q.size, half = n / 2, on = (x: number, y: number): boolean => a[(q.sy + y) * w + q.sx + (q.flipped?q.size-1-x:x)] === 1;
  const high = new Uint8Array(BW * BH), low = new Uint8Array(BW * BH);
  const dot = (x: number, y: number, h: number, ground: boolean): void => {
    const X = Math.round(x) + BX, Y = Math.round(y) + BY;
    if (X < 0 || Y < 0 || X >= BW || Y >= BH) return;
    const i = Y * BW + X;
    if (h > high[i]) high[i] = h;
    if (ground) low[i] = 1;
  };
  const rows: [number, number][][] = [];
  let l = n, r = 0, front = half, deep = 0;
  for (let y = 0; y < n; y++) {
    const runs: [number, number][] = [];
    for (let x = 0, s = -1; x <= n; x++) { const v = x < n && on(x, y); if (v && s < 0) s = x; if (!v && s >= 0) { runs.push([s, x]); l = Math.min(l, s); r = Math.max(r, x); s = -1; } }
    if (runs.length) { deep = y; const [p, e] = runs.reduce((m, k) => k[1] - k[0] > m[1] - m[0] ? k : m); front = (p + e) / 2; }
    rows.push(runs);
  }
  const wide = (y: number): number => rows[y].reduce((m, k) => Math.max(m, k[1] - k[0]), 0);
  /** Round things: every row of the picture is a disc at its height. */
  const disc = (y: number, cy: number): void => {
    const z = cy - (y - q.up);
    for (const [s, e] of rows[y]) {
      const R = (e - s) / 2, cx = (s + e) / 2 - half, dp = Math.max(1, R * 0.42), step = R > 6 ? 3 : 1;
      if (step > 1 && y % 2) continue; // big discs overlap: every other row is enough
      for (let k = 0; k <= z; k += k < z - step ? step : 1) for (let v = -Math.floor(dp); v <= dp; v++) {
        const u = R * Math.sqrt(1 - (v / (dp + 0.5)) ** 2);
        for (let x = -u; x <= u; x++) dot(cx + x + k * SUN_X, cy + v + k * SUN_Y, Math.max(1, z - k), k >= z - 1);
      }
    }
  };
  if (q.body === 'round') for (let y = 0; y <= deep; y++) disc(y, deep - q.up - 2);
  else if (q.body !== 'flat') {
    // corners on the ground: left, front, right (two steps aside = one step back)
    const F = [front - half, deep - q.up], L = [l + 4 - half, 0], R = [r - 4 - half, 0];
    L[1] = F[1] - (F[0] - L[0]) * 0.52; R[1] = F[1] - (R[0] - F[0]) * 0.52;
    const house = q.body === 'house';
    let top = 0; while (top < deep && wide(top) < (house ? 9 : (r - l) * 0.62)) top++;
    const back = house ? (F[1] + L[1]) / 2 + R[1] - F[1] : L[1] + R[1] - F[1], tall = Math.max(8, back - (top - q.up));
    for (let i = 0; i <= 44; i++) for (let j = 0; j <= 60; j++) {
      const u = i / 44, v = j / 60, h = Math.round(house ? tall * (0.55 + 0.45 * (1 - Math.abs(2 * u - 1))) : tall);
      const x = F[0] + (L[0] - F[0]) * u + (R[0] - F[0]) * v, y = F[1] + (L[1] - F[1]) * u + (R[1] - F[1]) * v;
      for (let k = 0; k <= h; k++) dot(x + k * SUN_X, y + k * SUN_Y, h - k, true);
    }
    if (!house) for (let y = 0; y < top; y++) disc(y, (L[1] + R[1]) / 2);
  }
  const pts: number[] = [];
  for (let i = 0; i < high.length; i++) if (high[i] || low[i]) pts.push(i % BW - BX, Math.floor(i / BW) - BY, high[i], low[i]);
  const shape = { front: Math.round(front), pts: Int16Array.from(pts) };
  shapes.set(key, shape);
  return shape;
}

let W = 0, H = 0, h1 = new Uint8Array(0), h2 = h1, who = new Int16Array(0);
export const groundShade = document.createElement('canvas');
const worn = document.createElement('canvas');
const cells = new Map<string, number>();
let last = '', rest: (() => void) | undefined; // the second half of the work waits for the next picture, so nothing stutters
const hex = (rgb: string): number => { const [r, g, b] = rgb.split(',').map(Number); return (255 << 24 | b << 16 | g << 8 | r) >>> 0; };
/** How high the shadow stands at this spot, without the thing's own. */
const at = (x: number, y: number, me: number): number => { if (x < 0 || y < 0 || x >= W || y >= H) return 0; const i = y * W + x; return who[i] === me ? h2[i] : h1[i]; };

/** Works everything out again, but only when `sign` says that something has changed. */
export function bakeShade(sign: string, w: number, h: number, rgb: string, things: () => Thing[]): void {
  if (rest) { const go = rest; rest = undefined; go(); return; }
  if (sign === last) return;
  const first = !last;
  last = sign;
  if (W !== w || H !== h) { W = groundShade.width = w; H = groundShade.height = h; h1 = new Uint8Array(w * h); h2 = new Uint8Array(w * h); who = new Int16Array(w * h); }
  h1.fill(0); h2.fill(0); who.fill(-1);
  const all = things(), colour = hex(rgb), g = groundShade.getContext('2d')!, pic = g.createImageData(w, h), px = new Uint32Array(pic.data.buffer);
  all.forEach((q, me) => {
    if (q.body === 'flat') return;
    const { pts } = shapeOf(q);
    for (let k = 0; k < pts.length; k += 4) {
      const x = q.x + pts[k], y = q.foot + pts[k + 1], v = pts[k + 2];
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      if (pts[k + 3]) px[i] = colour;
      if (v > h1[i]) { if (who[i] !== me) h2[i] = h1[i]; h1[i] = v; who[i] = me; } else if (v > h2[i] && who[i] !== me) h2[i] = v;
    }
  });
  g.putImageData(pic, 0, 0);
  rest = () => wear(all, colour);
  if (first) { rest(); rest = undefined; }
}
/** What falls on the things themselves: one tile for each that is touched. */
function wear(all: Thing[], colour: number): void {
  cells.clear();
  const rows = Math.ceil(all.length / 16) || 1;
  if (worn.width !== 1024 || worn.height < rows * 64) { worn.width = 1024; worn.height = rows * 64; }
  const c = worn.getContext('2d')!, sheet = c.createImageData(1024, worn.height), out = new Uint32Array(sheet.data.buffer);
  let n = 0;
  all.forEach((q, me) => {
    const { w: sw, a } = alphaOf(q.img), solid = q.body === 'house' || q.body === 'box', front = solid ? shapeOf(q).front : 0, ox = (n % 16) * 64, oy = (n >> 4) * 64;
    let hit = false;
    for (let x = 0; x < q.size; x++) {
      const X = q.x - q.size / 2 + x, base = q.foot - (solid ? 1 + Math.round(Math.abs(x - front) * 0.52) : 3), reach = q.body === 'flat' ? 0 : at(X, base, me);
      if (!reach && q.body !== 'flat') continue;
      for (let y = 0; y < q.size; y++) {
        const Y = q.foot - q.up + y;
        if (!a[(q.sy + y) * sw + q.sx + (q.flipped?q.size-1-x:x)] || (q.body === 'flat' ? !at(X, Y, me) : base - Y > reach)) continue;
        out[(oy + y) * 1024 + ox + x] = colour; hit = true;
      }
    }
    if (hit) cells.set(q.key, n++);
  });
  c.putImageData(sheet, 0, 0);
}
/** Lays the shadow of its neighbours over a thing that was just drawn; same place, same size. */
export function shadeOver(c: CanvasRenderingContext2D, key: string, dark: number, x: number, y: number, w: number, h: number, size = 64, from = 0, rows = size): void {
  const n = cells.get(key);
  if (n === undefined) return;
  const was = c.globalAlpha;
  c.globalAlpha = was * dark;
  c.drawImage(worn, (n % 16) * 64, (n >> 4) * 64 + from, size, rows, x, y, w, h);
  c.globalAlpha = was;
}
const lap = document.createElement('canvas');
lap.width = lap.height = 64;
/** Somebody who walks: drawn as always, and if there is shade where they stand, it lies on them too. */
export function shadeWalker(c: CanvasRenderingContext2D, x: number, foot: number, rgb: string, dark: number, draw: (c: CanvasRenderingContext2D) => void): void {
  draw(c);
  const X = Math.round(x) - 32, Y = Math.round(foot) - 52;
  let any = false;
  for (let k = 20; k < 44 && !any; k += 4) any = at(X + k, Y + 50, -2) > 0;
  if (!any) return;
  const s = lap.getContext('2d')!;
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 64, 64); s.imageSmoothingEnabled = false;
  s.setTransform(1, 0, 0, 1, -X, -Y); draw(s);
  s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = `rgb(${rgb})`; s.fillRect(0, 0, 64, 64);
  const was = c.globalAlpha;
  c.globalAlpha = was * dark;
  for (let k = 0; k < 64; k++) { const h = Math.min(50, at(X + k, Y + 50, -2)); if (h) c.drawImage(lap, k, 52 - h, 1, h, X + k, Y + 52 - h, 1, h); }
  c.globalAlpha = was;
}
