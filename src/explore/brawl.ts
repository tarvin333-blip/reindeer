/**
 * An avatar and a monster roll about in a cloud of dust (PATCH 292). Rules in data/avatarPicks.ts, art `maps/brawl.webp`:
 * row 0 = eight boiling frames in a loop, row 1 = the cloud bursts. The fighters pop out of it in turns.
 */
import { BRAWL, brawlHurt, brawlTime, brawlWon } from '../data/avatarPicks';
import { sharedImage } from '../graphics/assetLoader';
import type { Avatar } from './avatars';

export interface Foe { x: number; y: number; elite: boolean; dead: boolean; chasing: boolean; boss?: boolean; warden?: boolean; guardOf?: number; onWin?: () => void; brawl?: Brawl }
export interface Brawl { by: Avatar; t: number; until: number; joined: boolean }
export interface Settled { a: Avatar; m: Foe; won: boolean }

export const brawlArt = (): string => `${import.meta.env.BASE_URL}assets/maps/brawl.webp`;
let art: HTMLImageElement | undefined;
const sheet = (): HTMLImageElement | null => { art ??= sharedImage(brawlArt()); return art.complete && art.naturalWidth ? art : null; };

let bursts: { x: number; y: number; t: number }[] = [];
export const clearBrawls = (): void => { bursts = []; };

/** A monster an avatar may take on: never a guardian, a guard of a place, or one that is after the player. */
const fair = (m: Foe): boolean => !m.dead && !m.brawl && !m.boss && !m.warden && m.guardOf == null && !m.onWin && !m.chasing;
export function findFoe(a: Avatar, foes: Foe[], hx: number, hy: number, see = BRAWL.see): Foe | undefined {
  if (a.tired > 0 || foes.filter(m => m.brawl).length >= BRAWL.most) return undefined;
  let best: Foe | undefined, d = see;
  for (const m of foes) {
    const at = Math.hypot(m.x - a.sx, m.y - a.sy);
    if (at < d && fair(m) && Math.hypot(m.x - hx, m.y - hy) > BRAWL.shy) { d = at; best = m; }
  }
  return best;
}
export function startBrawl(a: Avatar, m: Foe): void {
  m.brawl = { by: a, t: 0, until: brawlTime(Math.random), joined: false };
  a.busy = true; a.walking = false; a.path = [];
  a.sx = m.x; a.sy = m.y;
}
/** The dust settles. */
export function endBrawl(m: Foe, won: boolean): void {
  const b = m.brawl;
  if (!b) return;
  m.brawl = undefined;
  b.by.busy = false;
  b.by.tired = won ? BRAWL.restWin : BRAWL.restLose;
  b.by.rest = 1.6;
  bursts.push({ x: m.x, y: m.y, t: 0 });
}
export const hurtBy = (m: Foe): number => (m.brawl ? brawlHurt(m.elite, m.brawl.t) : 0);

/** Time goes on in every cloud. Returns the ones that ended by themselves. */
export function tickBrawls(foes: Foe[], dt: number): Settled[] {
  const out: Settled[] = [];
  for (const b of bursts) b.t += dt;
  bursts = bursts.filter(b => b.t < 0.6);
  for (const m of foes) {
    const b = m.brawl;
    if (!b || b.joined || (b.t += dt) < b.until) continue;
    const won = brawlWon(m.elite, Math.random);
    endBrawl(m, won);
    out.push({ a: b.by, m, won });
  }
  return out;
}

const BOIL = [0, 1, 2, 1, 4, 5, 6, 7]; // frame 3 is darker and would flicker
type C = CanvasRenderingContext2D;
/** `peek` draws one of the two fighters at an offset: they are flung out of the cloud in turns and fall back into it. */
export function drawBrawl(c: C, m: Foe, x: number, y: number, peek: (who: 'hero' | 'foe', dx: number, dy: number) => void): void {
  const b = m.brawl!, t = b.t, BEAT = 0.62, n = Math.floor(t / BEAT), p = (t % BEAT) / BEAT, out = Math.sin(Math.min(1, p * 1.25) * Math.PI), side = n % 2 ? 1 : -1;
  const jolt = p < 0.12 ? side : 0; // the cloud jumps with every blow
  peek(n % 2 ? 'hero' : 'foe', side * Math.round(8 + out * 13), -Math.round(6 + out * 13));
  const img = sheet();
  if (img) {
    const grow = Math.min(1, t * 5), w = Math.round(64 * (0.5 + grow * 0.5));
    c.save();
    c.translate(x + jolt, 0);
    if (n % 2) c.scale(-1, 1); // it rolls over with every blow
    c.drawImage(img, BOIL[Math.floor(t * 13) % BOIL.length] * 64, 0, 64, 64, -Math.round(w / 2), y - w + 8, w, w);
    c.restore();
  }
}
export function drawBursts(c: C, camX: number, camY: number, q: { y: number; draw: () => void }[]): void {
  const img = sheet();
  if (!img) return;
  for (const b of bursts) q.push({ y: b.y + 2, draw: () => { c.drawImage(img, Math.min(7, Math.floor(b.t / 0.075)) * 64, 64, 64, 64, Math.round(b.x - camX) - 32, Math.round(b.y - camY) - 50, 64, 64); } });
}
