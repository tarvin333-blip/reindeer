/**
 * Illustrated impacts (PATCH 238, user: "how does being cut / clawed / burned / smashed / stabbed look? right size for the sprites, animated").
 * Every hit is a hand-timed flipbook: a white silhouette for two frames, the drawn peak held longest, then a hole tears open and
 * the pieces fly out. One art pixel = one hero pixel. Art: hits.webp (hitAtlas.ts) and boss_fx.webp (bossAtlas.ts).
 */
import { sharedImage } from './assetLoader';
import { HITS, type Cel } from './hitAtlas';
import { BOSS_FX } from './bossAtlas';
import { BUFF } from './buffAtlas';
import { arrowSprite, type FxStage } from './classFx';

type C = CanvasRenderingContext2D;
export type Art = keyof typeof HITS | keyof typeof BOSS_FX | keyof typeof BUFF;
export type Draw = (s: FxStage, ms: number) => void;
const hitImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/hits.webp`), bossImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/boss_fx.webp`), buffImg = sharedImage(`${import.meta.env.BASE_URL}assets/vfx/buff_fx.webp`);
export const frames = (n: Art): readonly Cel[] => n in HITS ? HITS[n as keyof typeof HITS] : n in BUFF ? BUFF[n as keyof typeof BUFF] : BOSS_FX[n as keyof typeof BOSS_FX];
export const sheetOf = (n: Art): HTMLImageElement => n in HITS ? hitImg : n in BUFF ? buffImg : bossImg;

/** Screen time of each frame: two short flashes, one long look, then a steady break-up. */
const STEP = [30, 45, 75, 45, 45, 45, 45, 45, 45, 50, 55, 60, 60, 60, 60, 60, 60];
/** Milliseconds from the start of a hit until its peak is on screen: damage and recoil belong here. */
export const PEAK = 40;
export function frameAt(ms: number, n: number): number {
  if (ms < 0) return -1;
  for (let i = 0; i < n; i++) if ((ms -= STEP[Math.min(i, 16)]) < 0) return i;
  return -1;
}
export const lengthOf = (n: Art): number => frames(n).reduce((t, _f, i) => t + STEP[Math.min(i, 16)], 0);

export interface CelOpt { flip?: boolean; flipY?: boolean; a?: number; k?: number; /** draw only this share from the bottom */ up?: number }
/** One frame, its impact point on x / y. `S` = screen pixels per art pixel. */
export function cel(c: C, S: number, n: Art, f: number, x: number, y: number, o: CelOpt = {}): void {
  const list = frames(n), fr = list[((f % list.length) + list.length) % list.length], a = o.a ?? 1;
  if (!fr || !fr[2] || a <= 0) return;
  const [sx, sy, w, h, dx, dy] = fr, k = Math.max(1, Math.round(S * (o.k ?? 1))), show = Math.min(1, o.up ?? 1);
  if (show <= 0) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.globalAlpha *= Math.min(1, a);
  c.translate(Math.round(x), Math.round(y));
  c.scale(o.flip ? -1 : 1, o.flipY ? -1 : 1);
  c.drawImage(sheetOf(n), sx, sy, w, h * show, dx * k, dy * k + Math.round((1 - show) * h * k), w * k, Math.round(h * show * k));
  c.restore();
}
/** Plays a hit at its own pace; false when it is over. */
export function play(c: C, s: FxStage, n: Art, ms: number, x: number, y: number, o: CelOpt = {}): boolean {
  const f = frameAt(ms, frames(n).length);
  if (f < 0) return false;
  cel(c, s.half * 2, n, f, x, y, o);
  return true;
}
/** Loops an animation (`every` ms per frame). */
export function loop(c: C, s: FxStage, n: Art, ms: number, every: number, x: number, y: number, o: CelOpt = {}): void {
  cel(c, s.half * 2, n, Math.floor(ms / every), x, y, o);
}

export const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const easeIn = (v: number): number => clamp(v) ** 3;
export const easeOut = (v: number): number => 1 - (1 - clamp(v)) ** 3;
export const smooth = (v: number): number => { const t = clamp(v); return t * t * (3 - 2 * t); };

/** One hit in a combination: `dx` / `dy` in art pixels from the middle of the body. */
export interface Shot extends CelOpt { n: Art; at?: number; dx?: number; dy?: number; ground?: boolean }
export function shots(target: 'hero' | 'boss', list: readonly Shot[]): { ms: number; draw: Draw } {
  return {
    ms: Math.max(...list.map(l => (l.at ?? 0) + lengthOf(l.n))),
    draw: (s, ms) => {
      const b = target === 'hero' ? s.hb : s.bb, u = s.half * 2, away = target === 'hero' ? -1 : 1;
      for (const l of list) play(s.front, s, l.n, ms - (l.at ?? 0), b.cx + (l.dx ?? 0) * u * away, l.ground ? s.ground : b.cy + (l.dy ?? 0) * u, { ...l, flip: (target === 'hero') !== !!l.flip });
    }
  };
}

// ───────── many cuts, one swing ─────────
/** Gap between two crescents, and the silent beat before the wounds open. */
export const CUT_GAP = 75, CUT_BEAT = 130;
export const cutsHit = (n: number): number => (n - 1) * CUT_GAP + (n > 1 ? CUT_BEAT : 55);
/** n crescents flash across the enemy from different sides ("ching ching ching"), then every wound opens at once at `cutsHit(n)`. */
export function cuts(n: number, violet: boolean, crit: boolean): { ms: number; draw: Draw } {
  const v = (k: 'A' | 'B' | 'C' | 'D'): Art => `slash${k}${violet ? 'V' : ''}` as Art;
  const path: Shot[] = [
    { n: v('A'), dx: -2, dy: -2 }, { n: v('B'), dx: 3, dy: 2, flip: true, flipY: true },
    { n: v('B'), dx: -4, dy: 4 }, { n: v('A'), dx: 4, dy: -3, flip: true }, { n: v('A'), dx: -1, dy: 3, flipY: true }
  ];
  const list: Shot[] = Array.from({ length: n }, (_, i) => ({ ...path[i % path.length], at: i * CUT_GAP })), hit = cutsHit(n);
  if (n > 1) list.push({ n: v('D'), at: hit - 30 }, { n: v('D'), at: hit - 30, flip: true });
  list.push(crit ? { n: violet ? 'smashV' : 'smashBig', at: hit } : { n: violet ? 'smashV' : 'smash', at: hit, dx: 2 });
  return shots('boss', list);
}

/** The Archer's plain shot: the arrow crosses the stage in `fly` ms and the wound opens on arrival. */
export function arrowShot(fly: number, crit: boolean): { ms: number; draw: Draw } {
  const b = shots('boss', [{ n: 'stabBig', dx: -4, at: fly }, { n: 'needleBig', at: fly + 40 }, ...(crit ? [{ n: 'smashBig' as Art, at: fly + 20 }] : [])]);
  return { ms: b.ms, draw: (s, ms) => {
    if (ms < fly) {
      const x0 = s.hb.cx + s.hb.w * 0.5, q = ms / fly;
      for (const [lag, a] of [[0.2, 0.3], [0.1, 0.55], [0, 1]]) if (q >= lag) arrowSprite(s, x0 + (s.bb.cx - s.bb.w * 0.2 - x0) * (q - lag), s.hb.cy + (s.bb.cy - s.hb.cy) * (q - lag) - Math.sin((q - lag) * Math.PI) * 4 * s.half, false, a);
    }
    b.draw(s, ms);
  } };
}

/** Hand-drawn replacement for the plain combat hits; null = that effect draws itself. */
export function kit(target: 'hero' | 'boss', type: string): { ms: number; draw: Draw } | null {
  switch (type) {
    case 'slash': return shots(target, [{ n: 'slashA' }, { n: 'slashC', at: 70, dx: 3 }]);
    case 'reap_hit': return shots(target, [{ n: 'slashAV' }, { n: 'slashCV', at: 70, dx: 3 }]);
    case 'skill_slash': return shots(target, [{ n: 'slashA' }, { n: 'slashB', at: 75, flip: true, flipY: true }, { n: 'smash', at: 170 }]);
    case 'skill_scythe': return shots(target, [{ n: 'slashAV' }, { n: 'smashV', at: 90 }]);
    case 'pierce': return shots(target, [{ n: 'stabBig', dx: -3 }]);
    case 'arrow_hit': return shots(target, [{ n: 'stabBig', dx: -4 }, { n: 'needleBig', at: 45 }]);
    case 'smash': return shots(target, [{ n: 'smashBig' }]);
    case 'bash_hit': return shots(target, [{ n: 'smashFan', dx: -6 }]);
    case 'boss_hit': return shots(target, [{ n: 'claw' }]);
    case 'magic': return shots(target, [{ n: 'darkBig' }]);
  }
  return null;
}
