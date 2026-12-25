/**
 * The air over the farm (PATCH 285): every season has its own things that drift, and all of them ride the same wind, which comes in
 * gusts. Everything is a function of the clock, nothing is stored. Three depths: far = small and slow, near = big and quick.
 */
import type { Season } from '../data/farm';

type C = CanvasRenderingContext2D;
/** Way the wind has blown until `t`: a breeze with a gust every eleven seconds or so. */
const blown = (t: number): number => t * 7 - Math.cos(t * 0.57) * 13 - Math.cos(t * 1.31 + 1) * 4;
export const gust = (t: number): number => 0.5 + 0.5 * Math.sin(t * 0.57);
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const bits = (c: C, x: number, y: number, rows: string[], ink: Record<string, string>, flip = false): void => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const q = ink[r[i]]; if (q) { c.fillStyle = q; c.fillRect(x + (flip ? r.length - 1 - i : i), y + j, 1, 1); } } });

const PETAL = [['.aa', 'aab', 'ab.'], ['aab', '.ab'], ['a', 'b'], ['baa', 'ba.']]; // four moments of one turn
const LEAF = [['..ab', '.aab', 'aab.', 'cb..'], ['aaab', 'cbb.'], ['.a', 'ab', 'b.', 'c.'], ['baa.', '.baa', '..bc']];
const FLAKE = ['..a..', '.a.a.', 'a.b.a', '.a.a.', '..a..'];
const WING = [['aa.aa', 'aabaa', '.aba.', 'ab.ba'], ['.a.a.', '.aba.', '.aba.', '..b..'], ['..a..', '..b..', '..b..', '..b..']];
const PUFF = ['aab', 'aab', '.b.'], BALL = ['.aa.', 'aaab', 'aaab', '.bb.'], SNOW = { a: '#ffffff', b: '#9dbde8' };
const PINK = [{ a: '#fff0f6', b: '#f9b4d0' }, { a: '#ffd0e2', b: '#ec86b2' }, { a: '#ffffff', b: '#ffcfe0' }], RED = [{ a: '#f0a63a', b: '#d06a24', c: '#7c3a18' }, { a: '#e4643a', b: '#b8361f', c: '#6a2014' }, { a: '#f6cf58', b: '#d99a2c', c: '#8a5a1c' }];
const SEED = [['a.a.a', '.aba.', '..b..', '..c..'], ['.a.a', 'aba.', '.b..', 'c...'], ['a.a.a', '.aba.', '..b..', '..c..'], ['a.a.', '.aba', '..b.', '...c']];
const DART = [['..aa.aa.', '...aaa..', 'cbcbbbbc', '...aaa..'], ['........', '..aaaaa.', 'cbcbbbbc', '..aaaaa.']];
const MOTH = [{ a: '#ffd24a', b: '#7a4a20' }, { a: '#8fd0ff', b: '#2f5a9a' }, { a: '#ffb0d4', b: '#a03c74' }];

/** `x0, y0` = the corner of the view on the land; W, H = its size. */
export function seasonAir(c: C, s: Season, t: number, x0: number, y0: number, W: number, H: number): void {
  const go = blown(t), g = gust(t), n = W * H > 45000 ? 1.35 : 1;
  const each = (count: number, seed: number, fall: number, drift: number, draw: (x: number, y: number, i: number) => void): void => {
    for (let i = 0; i < count * n; i++) {
      const v = 0.75 + ((i * 7 + seed) % 5) / 8;
      const y = wrap(((i * 0.618 + seed * 0.17) % 1) * (H + 24) + t * fall * v, H + 24) - 12, x = wrap(((i * 0.7549 + seed * 0.31) % 1) * (W + 24) + go * drift * v + Math.sin(t * 1.1 + i * 2.1) * 7, W + 24) - 12;
      draw(x0 + Math.round(x), y0 + Math.round(y), i);
    }
  };
  if (s === 'spring') {
    shafts(c, t, x0, y0, W, H);
    // pollen hangs in the sun, petals sail, butterflies go about their business
    each(20, 3, -3, 0.35, (x, y, i) => { const k = Math.sin(t * 1.7 + i * 1.9); if (k > -0.2) { c.fillStyle = k > 0.6 ? '#fffbd0' : '#ffe98a'; c.fillRect(x, y, 1, 1); if (k > 0.8) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); } } });
    each(30, 1, 9, 1.1, (x, y, i) => bits(c, x, y, PETAL[Math.floor(t * (2 + g * 2.5) + i * 1.3) % 4], PINK[i % 3], i % 2 > 0));
    for (let i = 0; i < 4; i++) {
      const a = t * 0.33 + i * 2.1, x = x0 + Math.round(W * (0.5 + 0.42 * Math.sin(a * 1.3 + i))), y = y0 + Math.round(H * (0.5 + 0.34 * Math.sin(a * 1.9 + i * 2)) + Math.sin(t * 5 + i) * 3);
      bits(c, x, y, WING[[0, 1, 2, 1][Math.floor(t * 9 + i) % 4]], MOTH[i % 3]);
    }
  } else if (s === 'summer') {
    shafts(c, t, x0, y0, W, H);
    // dandelion seeds sail on the wind, dragonflies dart and hover, fireflies wake in the shade
    each(22, 7, 3, 0.8, (x, y, i) => bits(c, x, y + Math.round(Math.sin(t * 0.9 + i) * 4), SEED[Math.floor(t * 1.4 + i * 1.3) % 4], { a: '#ffffff', b: '#e6efc8', c: '#8a7440' }));
    each(12, 9, -2, 0.12, (x, y, i) => { const k = Math.sin(t * 1.9 + i * 2.3); if (k < 0.1) return; c.fillStyle = k > 0.7 ? '#fffcc4' : '#e8f06a'; c.fillRect(x, y, 2, 2); if (k > 0.75) { c.fillStyle = 'rgba(240,250,130,.35)'; c.fillRect(x - 1, y, 4, 2); c.fillRect(x, y - 1, 2, 4); } });
    for (let i = 0; i < 3; i++) {
      // from one resting place to the next in a quick dash, then it stands in the air
      const T = t * 0.42 + i * 0.37, m = Math.floor(T), k = T - m, e = k > 0.35 ? 1 : 1 - (1 - k / 0.35) ** 3;
      const at = (q: number): [number, number] => [W * (0.12 + (((q * 37 + i * 29) % 76) / 100)), H * (0.14 + (((q * 53 + i * 41) % 70) / 100))], [ax, ay] = at(m), [bx, by] = at(m + 1);
      bits(c, x0 + Math.round(ax + (bx - ax) * e), y0 + Math.round(ay + (by - ay) * e + Math.sin(t * 4 + i) * 2), DART[Math.floor(t * 24) % 2], [{ a: '#e6f8ff', b: '#28a8c8', c: '#17607c' }, { a: '#fff0f0', b: '#e85a48', c: '#8e2a2c' }][i % 2], bx < ax);
    }
  } else if (s === 'autumn') {
    // low mist, leaves that swing down, and little whirls of leaves that run over the ground in a gust
    c.fillStyle = 'rgba(255,238,206,.2)';
    for (let i = 0; i < 4; i++) { const y = y0 + Math.round(H * (0.2 + i * 0.22) + Math.sin(t * 0.3 + i) * 5), x = x0 + Math.round(wrap(go * 0.6 + i * 97, W + 140) - 140); for (let j = 0; j < 9; j++) { const w = 140 - Math.abs(j - 4) * 22; c.fillRect(x + (140 - w) / 2, y + j, w, 1); } }
    each(32, 2, 11, 1.25, (x, y, i) => bits(c, x + Math.round(Math.sin(t * 1.6 + i) * 5), y, LEAF[Math.floor(t * (1.6 + g * 3) + i * 1.7) % 4], RED[i % 3], i % 2 > 0));
    for (let w = 0; w < 2; w++) {
      const age = wrap(t + w * 5.5, 11), k = age / 3.6;
      if (k >= 1) continue;
      const at = Math.floor((t + w * 5.5) / 11), cx = x0 + Math.round(W * (0.1 + ((at * 37 + w * 41) % 50) / 100) + k * W * 0.42), cy = y0 + Math.round(H * (0.35 + ((at * 23 + w * 17) % 50) / 100)), size = Math.sin(k * Math.PI);
      for (let i = 0; i < 9; i++) { const h = i / 9, a = t * 6 + i * 2.2; bits(c, cx + Math.round(Math.cos(a) * (4 + h * 13) * size), cy - Math.round(h * 34 * size) + Math.round(Math.sin(a) * 3), LEAF[(i + Math.floor(t * 8)) % 4], RED[(i + w) % 3]); }
    }
  } else {
    // three depths of snow, and frost that glitters in the still moments
    each(26, 5, 7, 0.5, (x, y) => { c.fillStyle = '#9dbde8'; c.fillRect(x, y + 1, 1, 1); c.fillStyle = '#fff'; c.fillRect(x, y, 1, 1); });
    // loose snow streams over the ground when the wind picks up
    if (g > 0.35) for (let i = 0; i < 7; i++) {
      const X = wrap(go * 5 + i * 71, W + 90) - 60, Y = H * ((i * 0.618 + 0.1) % 1), n = Math.round(26 + g * 26);
      for (let k = 0; k < n; k++) { const q = k / n; if (q < 0.35 && k % 2 || q < 0.15 && k % 4) continue; c.fillStyle = k % 5 === 0 ? '#ffffff' : '#a9c6ee'; c.fillRect(x0 + Math.round(X + k), y0 + Math.round(Y + Math.sin(k * 0.13 + t * 2 + i) * 4 * q), 1, 1); }
    }
    each(26, 4, 13, 0.9, (x, y, i) => bits(c, x, y, i % 3 ? PUFF : BALL, SNOW));
    each(10, 6, 17, 1.3, (x, y, i) => bits(c, x + Math.round(Math.sin(t * 1.3 + i * 2) * 6), y, FLAKE, { a: i % 2 ? '#8db4ea' : '#ffffff', b: '#5f8fd0' }));
    for (let i = 0; i < 7; i++) {
      const k = wrap(t * 0.55 + i * 0.43, 3); if (k > 0.55) continue;
      const m = Math.floor(t * 0.55 / 3 + i), x = x0 + (m * 71 + i * 83) % W, y = y0 + (m * 43 + i * 59) % H, r = Math.round(Math.sin(k / 0.55 * Math.PI) * 3);
      c.fillStyle = '#ffffff'; c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1); c.fillStyle = '#a8d4ff'; if (r > 1) for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) c.fillRect(x + a, y + b, 1, 1);
    }
  }
}
/** Slanted light between the trees, brighter and dimmer as clouds pass; stepped rows, so it stays pixel art. */
function shafts(c: C, t: number, x0: number, y0: number, W: number, H: number): void {
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + 0.5 * Math.sin(t * 0.4 + i * 1.7), w = 12 + i * 5, x = W * (0.08 + i * 0.3) + Math.sin(t * 0.12 + i) * 9;
    if (a < 0.1) continue;
    c.fillStyle = `rgba(255,248,196,${(a * 0.17).toFixed(2)})`;
    for (let y = 0; y < H; y += 4) c.fillRect(x0 + Math.round(x + y * 0.42), y0 + y, w, 4);
  }
}
