/**
 * Aurora Vault (PATCH 253). The northern lights come and go. While they stand in the sky every lake is a mirror of
 * ice: glide across it, monsters stop at the shore. When the lights fade the ice breaks up again, so a chest on an
 * island needs timing. Whoever is still on the ice gets wet.
 */
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const T = 16;

export interface Pool { x: number; y: number; w: number; h: number; art?: HTMLCanvasElement; crack?: HTMLCanvasElement }
export interface Mirror { on: Uint8Array; pools: Pool[]; islands: Point[]; /** seconds since the trip began */ clock: number; frozen: boolean; /** glide speed */ vx: number; vy: number; shore: Point; ride: number; splash?: Point & { t: number } }

export const LIGHTS = 16, DARK = 11, FADE = 3.4, GROW = 1.3;
export const GLIDE = 1.55, WET = 0.05;
const CYCLE = LIGHTS + DARK;

/** Turns the land round tile x, y into a lake with an island for a chest. */
export function carveLake(kind: Uint8Array, cols: number, x: number, y: number, rx: number, ry: number): void {
  for (let v = Math.floor(y - ry); v <= y + ry; v++) for (let u = Math.floor(x - rx); u <= x + rx; u++) if (((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1) kind[v * cols + u] = 2;
  for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, -1], [-1, -1], [1, -1]]) kind[(y + dy) * cols + x + dx] = 0;
}
export function makeMirror(kind: Uint8Array, cols: number, keep: Point[], isles: Point[]): Mirror {
  const rows = kind.length / cols, islands = isles.map(s => ({ x: s.x * T + 8, y: s.y * T + 4 }));
  // ── every open lake of the land takes part (springs belong to their landmark)
  const on = new Uint8Array(kind.length), pools: Pool[] = [];
  for (let i = 27 * cols; i < kind.length; i++) if (kind[i] === 2 && !keep.some(p => Math.abs(p.x / T - i % cols) < 5 && Math.abs(p.y / T - Math.floor(i / cols) - 1) < 5)) on[i] = 1;
  const seen = new Uint8Array(kind.length);
  for (let s = 0; s < on.length; s++) {
    if (!on[s] || seen[s]) continue;
    const q = [s]; seen[s] = 1;
    let x0 = cols, y0 = rows, x1 = 0, y1 = 0;
    for (const i of q) {
      const x = i % cols, y = Math.floor(i / cols);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [1, -1, cols, -cols]) if (on[i + j] && !seen[i + j]) { seen[i + j] = 1; q.push(i + j); }
    }
    pools.push({ x: (x0 - 1) * T, y: (y0 - 1) * T, w: (x1 - x0 + 3) * T, h: (y1 - y0 + 3) * T });
  }
  return { on, pools, islands, clock: 0, frozen: false, vx: 0, vy: 0, shore: { x: 0, y: 0 }, ride: 0 };
}

/** Where in the cycle we are: `sky` 0..1 = how strong the lights are, `left` = seconds until they fade. */
export function skyAt(clock: number): { lit: boolean; sky: number; left: number; since: number } {
  const p = clock % CYCLE, lit = p < LIGHTS;
  const up = Math.min(1, p / 1.6), down = Math.min(1, Math.max(0, (LIGHTS + 0.8 - p) / FADE));
  return { lit, sky: p > LIGHTS + 0.8 ? 0 : Math.min(up, down), left: LIGHTS - p, since: p };
}
/** Ice can be walked on from the moment it has grown over until it breaks. */
export const holds = (clock: number): boolean => { const p = clock % CYCLE; return p > 0.5 && p < LIGHTS; };
export function setIce(kind: Uint8Array, m: Mirror, frozen: boolean): void {
  if (m.frozen === frozen) return;
  m.frozen = frozen;
  for (let i = 0; i < m.on.length; i++) if (m.on[i]) kind[i] = frozen ? 0 : 2;
}

/** Inertia on the ice: `want` = the speed the player asks for. Taps steer tightly, the stick drifts. */
export function glide(m: Mirror, wantX: number, wantY: number, dt: number, tight: boolean): void {
  const k = 1 - Math.exp(-dt / (tight ? 0.12 : wantX || wantY ? 0.34 : 0.5));
  m.vx += (wantX - m.vx) * k; m.vy += (wantY - m.vy) * k;
  if (Math.hypot(m.vx, m.vy) < 3 && !wantX && !wantY) m.vx = m.vy = 0;
}

// ───────────────────────── drawing ─────────────────────────
const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
const rgb = (h: string): number => { const n = parseInt(h.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
export const FRAMES = 6;
/** Ice in the exact shape of the water that was just painted: wherever the ground shows a pool colour. */
export function bakeIce(base: C, m: Mirror, pool: string[]): void {
  const wet = new Set(pool.map(rgb)), shade = ['#5f9fd6', '#86c4ea', '#a9dff5', '#c9f2fb'].map(rgb), glow = ['#7ff0c8', '#a7ffd9', '#c9a6ff', '#ffb8ec'].map(rgb), white = rgb('#f6ffff'), rim = rgb('#3f78b8');
  for (const p of m.pools) {
    const src = new Uint32Array(base.getImageData(p.x, p.y, p.w, p.h).data.buffer), is = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && wet.has(src[y * p.w + x]);
    p.art = canvas(p.w * FRAMES, p.h);
    const c = p.art.getContext('2d')!, img = c.createImageData(p.w * FRAMES, p.h), out = new Uint32Array(img.data.buffer);
    p.crack = canvas(p.w, p.h);
    const cc = p.crack.getContext('2d')!;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      if (!is(x, y)) continue;
      const X = x + p.x, Y = y + p.y, d = bayer[(x & 3) | (y & 3) << 2];
      const lip = !is(x, y - 1) || !is(x, y - 2), low = !is(x, y + 1), side = !is(x - 1, y) || !is(x + 1, y);
      const vein = Math.abs(Math.sin(X * 0.071 + Math.sin(Y * 0.09) * 1.7) + Math.cos(Y * 0.083 - X * 0.031)) < 0.035;
      const tone = 1.5 + Math.sin(X * 0.045 + Y * 0.06) * 0.8 + Math.sin(X * 0.019 - Y * 0.043) * 0.7 + d * 0.9 - 0.45;
      for (let f = 0; f < FRAMES; f++) {
        const a = f / FRAMES * Math.PI * 2; // the lights mirrored in the ice, folding over themselves
        const curtain = Math.sin(X * 0.052 + Math.sin(Y * 0.047 + a) * 1.5 + Math.sin(a) * 0.5), band = curtain * 0.5 + 0.5 + (d - 0.5) * 0.5;
        const hue = Math.sin(X * 0.017 + Y * 0.029 + a) + d * 0.6;
        out[y * p.w * FRAMES + f * p.w + x] = lip ? white : low || side ? rim : band > 0.9 ? glow[hue > 0.9 ? 3 : hue > 0.25 ? 2 : hue > -0.5 ? 1 : 0] : vein ? white : shade[Math.max(0, Math.min(3, Math.floor(tone)))];
      }
      // cracks for the last seconds: a net of dark lines with a bright edge
      const net = Math.min(Math.abs(Math.sin(X * 0.13 + Math.sin(Y * 0.21) * 1.3)), Math.abs(Math.sin(Y * 0.15 - X * 0.06 + Math.sin(X * 0.17) * 1.1)));
      if (!lip && net < 0.075) { cc.fillStyle = net < 0.035 ? '#1d4f8c' : '#f6ffff'; cc.fillRect(x, y, 1, 1); }
    }
    c.putImageData(img, 0, 0);
  }
}
const CELL = 128, STAGES = 9;
let floes: HTMLCanvasElement | undefined;
/** Ice floes in 9 sizes, from nothing to a closed sheet: a cell pattern that repeats every 128 px. */
function floeMask(): HTMLCanvasElement {
  if (floes) return floes;
  floes = canvas(CELL * STAGES, CELL);
  const c = floes.getContext('2d')!, img = c.createImageData(CELL * STAGES, CELL), out = new Uint32Array(img.data.buffer);
  const seeds = Array.from({ length: 34 }, (_, i) => ({ x: (i * 79.3 + (i * i * 17) % 23) % CELL, y: (i * 47.9 + (i * i * 31) % 19) % CELL }));
  const wrap = (d: number): number => { const a = Math.abs(d) % CELL; return Math.min(a, CELL - a); };
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    let a = 1e9, b = 1e9;
    for (const s of seeds) { const d = Math.hypot(wrap(x - s.x), wrap(y - s.y) * 1.35); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const inner = (b - a) / 2; // distance to the seam between two floes
    for (let k = 1; k < STAGES; k++) if (k === STAGES - 1 || inner > (STAGES - 1 - k) * 1.15) out[y * CELL * STAGES + k * CELL + x] = 0xffffffff;
  }
  c.putImageData(img, 0, 0);
  return floes;
}
let sheet: HTMLCanvasElement | undefined;
export function drawIce(c: C, m: Mirror, cx: number, cy: number, w: number, h: number, t: number): void {
  const s = skyAt(m.clock), gone = m.clock % CYCLE - LIGHTS;
  if (!s.lit && gone > 1.1) return;
  const f = Math.floor(t * 2.6) % FRAMES;
  for (const p of m.pools) {
    const X = p.x - cx, Y = p.y - cy;
    if (!p.art || X > w || Y > h || X + p.w < 0 || Y + p.h < 0) continue;
    // only the part on the screen
    const x0 = Math.max(0, -X), y0 = Math.max(0, -Y), W = Math.min(p.w, w + 1 - X) - x0, H = Math.min(p.h, h + 1 - Y) - y0;
    if (W < 1 || H < 1) continue;
    if (s.lit && s.since > GROW + 0.6) {
      c.drawImage(p.art, f * p.w + x0, y0, W, H, X + x0, Y + y0, W, H);
      if (s.left < FADE && p.crack && (s.left < 1.2 || Math.floor(t * 5) % 3)) c.drawImage(p.crack, x0, y0, W, H, X + x0, Y + y0, W, H);
      continue;
    }
    // floes grow in from the shore until they meet, or shrink and sink
    sheet ??= canvas(w + 2, h + 2);
    if (sheet.width < w + 2 || sheet.height < h + 2) { sheet.width = w + 2; sheet.height = h + 2; }
    const g = sheet.getContext('2d')!, mask = floeMask();
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    const n = Math.max(0, Math.min(STAGES - 1, Math.round((s.lit ? Math.sin(Math.min(1, s.since / GROW) * Math.PI / 2) : 1 - gone / 0.95) * (STAGES - 1))));
    const wx = p.x + x0, wy = p.y + y0; // the pattern hangs on the map, not on the screen
    if (n) for (let y = -(wy % CELL); y < H; y += CELL) for (let x = -(wx % CELL); x < W; x += CELL) g.drawImage(mask, n * CELL, 0, CELL, CELL, x, y, CELL, CELL);
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.globalCompositeOperation = 'source-in';
    g.drawImage(p.art, f * p.w + x0, y0, W, H, 0, 0, W, H);
    g.restore();
    c.drawImage(sheet, 0, 0, W, H, X + x0, Y + y0, W, H);
  }
}
let veil: HTMLCanvasElement | undefined;
const VEIL = 256;
/** Curtains of light over the land. One picture that wraps round, drawn twice with different speeds. */
function curtain(): HTMLCanvasElement {
  if (veil) return veil;
  veil = canvas(VEIL, 96);
  const c = veil.getContext('2d')!, col = ['#2ee6a0', '#46f0c4', '#59c8ff', '#b07cff', '#ff8fe0'];
  for (let x = 0; x < VEIL; x++) {
    const a = x / VEIL * Math.PI * 2, fold = Math.sin(a * 3 + Math.sin(a * 2) * 1.2) * 0.5 + 0.5, top = 14 + Math.sin(a * 2) * 9 + Math.sin(a * 5) * 4, len = 38 + fold * 34;
    for (let y = 0; y < 96; y++) {
      const v = (y - top) / len;
      if (v < 0 || v > 1) continue;
      const e = (1 - v) * (0.35 + fold * 0.65) + (bayer[(x & 3) | (y & 3) << 2] - 0.5) * 0.22;
      if (e < 0.12) continue;
      c.globalAlpha = e > 0.7 ? 0.42 : e > 0.42 ? 0.28 : 0.15;
      c.fillStyle = col[Math.min(4, Math.max(0, Math.floor(v * 4.2 + fold * 0.8)))];
      c.fillRect(x, y, 1, 1);
    }
  }
  return veil;
}
export function drawLightsInSky(c: C, m: Mirror, cx: number, cy: number, w: number, h: number, t: number): void {
  const s = skyAt(m.clock);
  if (s.sky <= 0) return;
  const img = curtain(), step = Math.round(s.sky * 6) / 6;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [par, y0, v, a] of [[0.5, 0.06, 7, 0.75], [0.7, 0.42, -5, 0.55], [0.6, 0.74, 6, 0.6]] as const) {
    c.globalAlpha = step * a;
    const x = -((((cx * par + t * v) % VEIL) + VEIL) % VEIL), y = Math.round(h * y0 - (cy * 0.12) % 40);
    for (let k = Math.round(x); k < w; k += VEIL) c.drawImage(img, k, y);
  }
  c.restore();
}
export function warmMirror(): void { curtain(); floeMask(); }
