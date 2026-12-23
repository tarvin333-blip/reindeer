/**
 * Illustrated effect sprites on the hero's own pixel size (PATCH 218, user: "coarser pixels, and more fluid").
 * One art pixel = one hero pixel (2 x FxStage.half). Sprites MOVE in single screen pixels and grow out of the floor the
 * same way: the pixels are chunky, the motion between them is not.
 */
import { sharedImage } from './assetLoader';

type C = CanvasRenderingContext2D;
export type Spr = readonly [number, number, number, number];
export interface Put { up?: number; flip?: boolean; glow?: number; a?: number; air?: boolean }
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

export interface Atlas<N extends string> {
  img: HTMLImageElement;
  ready(): boolean;
  /** One frame; `i` wraps. */
  spr(n: N, i?: number): Spr;
  /** Animation frame at progress 0..1. */
  at(n: N, q: number, from?: number, to?: number): Spr;
  /** `x` = centre, `y` = the floor (or the centre with `air`). `u` = half a hero pixel. `up` = how far it is out of the ground. */
  put(c: C, u: number, s: Spr, x: number, y: number, o?: Put): void;
}
export function makeAtlas<N extends string>(path: string, boxes: Record<N, readonly Spr[]>, glowSheet?: () => CanvasImageSource): Atlas<N> {
  const img = sharedImage(path);
  const spr = (n: N, i = 0): Spr => { const l = boxes[n]; return l[((i % l.length) + l.length) % l.length]; };
  return {
    img, spr,
    ready: () => img.complete && img.naturalWidth > 0,
    at: (n, q, from = 0, to = boxes[n].length - 1) => spr(n, Math.min(to, from + Math.floor(clamp(q) * (to - from + 1)))),
    put(c, u, [sx, sy, w, h], x, y, o = {}) {
      const S = u * 2, up = o.up ?? 1, al = o.a ?? 1, tall = o.air ? h * S : Math.round(h * S * up), show = Math.min(h * S, tall);
      if (show <= 0 || al <= 0) return;
      const left = Math.round(x - (w * S) / 2), top = Math.round(o.air ? y - (h * S) / 2 : y - tall);
      c.save();
      c.imageSmoothingEnabled = false;
      c.globalAlpha *= Math.min(1, al);
      if (o.flip) { c.translate(left * 2 + w * S, 0); c.scale(-1, 1); }
      c.drawImage(img, sx, sy, w, show / S, left, top, w * S, show);
      if (o.glow && o.glow > 0 && glowSheet) { c.globalAlpha *= clamp(o.glow); c.drawImage(glowSheet(), sx, sy, w, show / S, left, top, w * S, show); }
      c.restore();
    }
  };
}
