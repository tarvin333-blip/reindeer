import type { PvpHeroProfile } from '../online/pvpTypes';

/** Avatars on one map (PATCH 266: 4; PATCH 292, user: "7 or 8 people, so it is not lonely"). */
export const AVATARS = 8;
/**
 * BRAWLS (PATCH 292, user: "a cloud of dust when they attack a monster; they may take ours, or we can go and help"). Px and seconds.
 * An avatar never costs the player anything: what it beats comes back somewhere else at once, and an elite is too strong for it alone.
 */
export const BRAWL = { see: 78, meet: 15, shy: 56, most: 3, min: 13, more: 7, restWin: 14, restLose: 22 };
export const brawlTime = (rnd: () => number): number => BRAWL.min + rnd() * BRAWL.more;
/** Who stands when the dust settles and nobody came to help. */
export const brawlWon = (elite: boolean, rnd: () => number): boolean => !elite && rnd() < 0.75;
/** How much of the monster's HP the avatar has already taken when the player joins in. */
export const brawlHurt = (elite: boolean, seconds: number): number => Math.min(elite ? 0.2 : 0.35, 0.1 + seconds * 0.018);
/** Coins the avatar gives for the help. */
export const thanks = (zone: number, elite: boolean): number => (12 + zone * 6) * (elite ? 2 : 1);
/** Who walks this map: friends first, then the closest levels. The same trip always gets the same heroes. */
export function pickAvatars(all: PvpHeroProfile[], mine: string[], friends: string[], level: number, beaten: string[], rnd: () => number): PvpHeroProfile[] {
  return all.filter(p => !mine.includes(p.id) && !beaten.includes(p.id))
    .map(p => ({ p, d: Math.abs(p.level - level) + rnd() * 6 - (friends.includes(p.id) ? 1000 : 0) }))
    .sort((a, b) => a.d - b.d).slice(0, AVATARS).map(x => x.p);
}
export const APART = 130;
/** Starting places: the first two are close enough to be met soon, all of them well apart. `far` = steps from the village gate. */
export function placeAvatars(tiles: { x: number; y: number; far: number }[], n: number, rnd: () => number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const near = tiles.filter(t => t.far > 9 && (i || t.far < 24) && (i !== 1 || t.far < 40) && !out.some(o => Math.hypot(o.x - t.x, o.y - t.y) < APART));
    if (!near.length) continue;
    out.push(near[Math.floor(rnd() * near.length)]);
  }
  return out;
}
