/** How the small emblems of an evolved unit's burst fly (PATCH 287). Pure, no DOM. */
import type { Boom } from '../data/evolution';

export const out = (p: number): number => 1 - (1 - p) ** 3, hash = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
/** Where small emblem `i` of `n` is at `p` (0-1), in cells from the block; undefined = not on its way yet. */
export function fly(boom: Boom, i: number, n: number, p: number): [number, number] | undefined {
  const a = (i / n) * Math.PI * 2, h = hash(i + n), k = (i + 0.5) / n - 0.5;
  switch (boom) {
    case 'spin': { const r = out(p) * 2.1; return [Math.cos(a + p * 3.6) * r, Math.sin(a + p * 3.6) * r]; }
    case 'ring': { const r = out(p) * 2.2; return [Math.cos(a) * r, Math.sin(a) * r * 0.8]; }
    case 'rise': return [k * 3.4 + Math.sin(p * 6 + i * 2) * 0.22, 0.9 - out(p) * (1.7 + h * 1.5)];
    case 'fall': return [k * 3.6 + Math.sin(p * 7 + i * 1.7) * 0.35, -1.9 + p * (1.9 + h * 1.4)];
    case 'dash': { const q = Math.min(1, p * 2 - h); if (q <= 0) return undefined; return [-3 + out(q) * 6 * (0.75 + h * 0.3), k * 2.4 - q * 0.35 + (h - 0.5) * 0.8]; }
    case 'rain': { const q = Math.min(1, p * 2 - h); if (q <= 0) return undefined; return [k * 3.2 - 1.3 * (1 - q * q), -3.2 + q * q * (3.2 + hash(i * 3 + 1))]; }
    case 'slam': return [k * 4.2 * out(p), -(1.4 + h * 3.2) * p + 3.8 * p * p];
    default: return [k * 3.6 * p, -(3.2 + h * 1.6) * p + 4.4 * p * p];
  }
}
