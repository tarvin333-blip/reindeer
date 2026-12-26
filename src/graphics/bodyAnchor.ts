import { camera } from './stageClock';
// Where a fighter's BODY actually is (not the middle of its image frame).
// Scans the opaque pixels of the fighter's canvas and maps their bounding box into the
// coordinate space of a stage layer canvas. Effects that target a fighter anchor here.
//
// Performance (PATCH 46): the pixel scan is done ONCE per fighter (not per layer) at most every
// 150 ms on a CPU-backed canvas (willReadFrequently), and element rects are cached for the
// same window, so several effect layers asking every frame cost almost nothing.
export interface BodyBox { cx: number; cy: number; w: number; h: number; top: number; bottom: number }

interface Scan { t: number; x0: number; y0: number; x1: number; y1: number; mx: number; my: number; W: number; H: number; ok: boolean }
const scans = new Map<string, Scan>();
const rects = new Map<HTMLElement, { t: number; r: DOMRect }>();
const SCAN_MS = 150;

/** getBoundingClientRect cached for 150 ms (calling it every frame forced a layout each frame). */
const RECT_MS = 400;
window.addEventListener('resize', () => rects.clear());
export function rectOf(el: HTMLElement, now = performance.now()): DOMRect {
  const hit = rects.get(el);
  if (hit && (now - hit.t < RECT_MS || now < camera.until)) return hit.r; // the camera push-in scales figures and layers alike: keep the measures from before it
  const r = el.getBoundingClientRect();
  rects.set(el, { t: now, r });
  return r;
}

function scan(id: string, src: HTMLCanvasElement, now: number): Scan {
  const hit = scans.get(id);
  if (hit && now - hit.t < SCAN_MS && hit.W === src.width) return hit;
  const s: Scan = { t: now, x0: 0, y0: 0, x1: -1, y1: -1, mx: 0, my: 0, W: src.width, H: src.height, ok: false };
  const c = src.getContext('2d', { willReadFrequently: true });
  if (c && src.width) {
    const d = c.getImageData(0, 0, src.width, src.height).data;
    let x0 = src.width, y0 = src.height, x1 = -1, y1 = -1, sumX = 0, sumY = 0, n = 0;
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        if (d[(y * src.width + x) * 4 + 3] > 100) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          sumX += x + 0.5; sumY += y + 0.5; n++;
        }
      }
    }
    if (n) Object.assign(s, { x0, y0, x1, y1, mx: sumX / n, my: sumY / n, ok: true });
  }
  scans.set(id, s);
  return s;
}

export function bodyBox(fighterCanvasId: string, layer: HTMLCanvasElement): BodyBox | null {
  const now = performance.now();
  const src = document.getElementById(fighterCanvasId) as HTMLCanvasElement | null;
  if (!src || !src.width) return null;
  const s = scan(fighterCanvasId, src, now);
  if (!s.ok) return null;
  const sr = rectOf(src, now);
  const lr = rectOf(layer, now);
  if (!sr.width || !lr.width) return null;
  const sx = sr.width / src.width, sy = sr.height / src.height;
  // the layer can be stretched non-uniformly: convert each axis with its own scale
  const k = layer.width / lr.width, ky = layer.height / lr.height;
  const L = (sr.left + s.x0 * sx - lr.left) * k, R = (sr.left + (s.x1 + 1) * sx - lr.left) * k;
  const T = (sr.top + s.y0 * sy - lr.top) * ky, B = (sr.top + (s.y1 + 1) * sy - lr.top) * ky;
  // centre = pixel centroid (mass of the body), so a thin weapon or staff doesn't pull it sideways
  return { cx: (sr.left + s.mx * sx - lr.left) * k, cy: (sr.top + s.my * sy - lr.top) * ky, w: R - L, h: B - T, top: T, bottom: B };
}

/** Screen rectangle of the fighter's visible pixels (sprite frames have empty room around the body). */
export function bodyRect(el: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect();
  if (!(el instanceof HTMLCanvasElement) || !el.width) return r;
  const s = scan(el.id, el, performance.now());
  if (!s.ok) return r;
  const kx = r.width / el.width, ky = r.height / el.height;
  return new DOMRect(r.left + s.x0 * kx, r.top + s.y0 * ky, (s.x1 + 1 - s.x0) * kx, (s.y1 + 1 - s.y0) * ky);
}

const heads = new Map<string, { x: number; y: number }>();
/** Middle and top of a fighter's head as fractions of `layer`, taken while it stands still: numbers do not follow a lunge or a raised weapon. */
export function headSpot(id: string, layer: HTMLElement, fresh = false): { x: number; y: number } | null {
  const src = document.getElementById(id) as HTMLCanvasElement | null, old = heads.get(id);
  if (!src?.width) return old ?? null;
  if (old && !fresh && (/windup|strike|return|recoil|crumbled/.test(`${src.parentElement?.className} ${src.className}`) || src.parentElement?.style.transform)) return old;
  const s = scan(id, src, performance.now()), c = src.getContext('2d', { willReadFrequently: true });
  if (!s.ok || !c) return old ?? null;
  // the column that halves the upper body's pixels: a staff or a horn at the side does not pull it away
  const w = src.width, h = Math.max(1, Math.round((s.y1 + 1 - s.y0) * 0.4)), d = c.getImageData(0, s.y0, w, h).data, cols = new Array<number>(w).fill(0);
  let all = 0, sum = 0, x = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 100) { cols[(i >> 2) % w]++; all++; }
  while (x < w - 1 && (sum += cols[x]) < all / 2) x++;
  const r = src.getBoundingClientRect(), l = layer.getBoundingClientRect();
  if (!r.width || !l.width) return old ?? null;
  const spot = { x: (r.left + (x + 0.5) / w * r.width - l.left) / l.width, y: (r.top + s.y0 / src.height * r.height - l.top) / l.height };
  heads.set(id, spot);
  return spot;
}
