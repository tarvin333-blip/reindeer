import type { PvpHeroProfile } from '../online/pvpTypes';

/** Avatars on one map (PATCH 266). */
export const AVATARS = 4;
/** Who walks this map: friends first, then the closest levels. The same trip always gets the same heroes. */
export function pickAvatars(all: PvpHeroProfile[], mine: string[], friends: string[], level: number, beaten: string[], rnd: () => number): PvpHeroProfile[] {
  return all.filter(p => !mine.includes(p.id) && !beaten.includes(p.id))
    .map(p => ({ p, d: Math.abs(p.level - level) + rnd() * 6 - (friends.includes(p.id) ? 1000 : 0) }))
    .sort((a, b) => a.d - b.d).slice(0, AVATARS).map(x => x.p);
}
/** Starting places: the first one is close enough to be met soon, all of them well apart. `far` = steps from the village gate. */
export function placeAvatars(tiles: { x: number; y: number; far: number }[], n: number, rnd: () => number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const near = tiles.filter(t => t.far > 9 && (i || t.far < 24) && !out.some(o => Math.hypot(o.x - t.x, o.y - t.y) < 170));
    if (!near.length) continue;
    out.push(near[Math.floor(rnd() * near.length)]);
  }
  return out;
}
