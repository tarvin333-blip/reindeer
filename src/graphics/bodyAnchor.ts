// Where a fighter's BODY actually is (not the middle of its image frame).
// Scans the opaque pixels of the fighter's canvas and maps their bounding box into the
// coordinate space of a stage layer canvas. Effects that target a fighter anchor here.
export interface BodyBox { cx: number; cy: number; w: number; h: number; top: number; bottom: number }

const cache = new Map<string, { t: number; box: BodyBox | null }>();

export function bodyBox(fighterCanvasId: string, layer: HTMLCanvasElement): BodyBox | null {
  const now = performance.now();
  const key = fighterCanvasId + '|' + layer.id;
  const hit = cache.get(key);
  if (hit && now - hit.t < 50) return hit.box;
  const src = document.getElementById(fighterCanvasId) as HTMLCanvasElement | null;
  let box: BodyBox | null = null;
  const c = src?.getContext('2d', { willReadFrequently: true });
  if (src && c && src.width) {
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
    const sr = src.getBoundingClientRect();
    const lr = layer.getBoundingClientRect();
    if (x1 >= 0 && sr.width && lr.width) {
      const sx = sr.width / src.width, sy = sr.height / src.height;
      // the layer can be stretched non-uniformly: convert each axis with its own scale
      const k = layer.width / lr.width, ky = layer.height / lr.height;
      const L = (sr.left + x0 * sx - lr.left) * k, R = (sr.left + (x1 + 1) * sx - lr.left) * k;
      const T = (sr.top + y0 * sy - lr.top) * ky, B = (sr.top + (y1 + 1) * sy - lr.top) * ky;
      // centre = pixel centroid (mass of the body), so a thin weapon or staff doesn't pull it sideways
      const cxp = (sr.left + (sumX / n) * sx - lr.left) * k, cyp = (sr.top + (sumY / n) * sy - lr.top) * ky;
      box = { cx: cxp, cy: cyp, w: R - L, h: B - T, top: T, bottom: B };
    }
  }
  cache.set(key, { t: now, box });
  return box;
}
