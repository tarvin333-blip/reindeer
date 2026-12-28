/**
 * Quests arrive a few at a time (PATCH 307, user: a wall of quests gets skipped unread).
 * At most OPEN quests are in play: what the hero just took plus what villagers offer.
 * One left running for STALE won fights stops counting, so a long goal never blocks the next.
 */
export const OPEN = 2;
export const STALE = 6;

export interface Waiting { id: string; chain: string; done: number }

const FIRST = ['elder', 'wilds', 'forge', 'tavern', 'shop', 'gear_sets'];
const rank = (c: string): number => { const i = FIRST.indexOf(c); return i < 0 ? FIRST.length : i; };

/** Is a running quest still fresh? `taken` = fights won when it was accepted (missing on older saves). */
export const holdsSlot = (taken: number | undefined, wins: number): boolean => taken !== undefined && wins - taken < STALE;

/** The quests villagers offer now: areas the hero has done least come first, so they take turns. */
export function pickOffers(waiting: Waiting[], busy: number): string[] {
  return [...waiting]
    .sort((a, b) => a.done - b.done || rank(a.chain) - rank(b.chain))
    .slice(0, Math.max(0, OPEN - busy))
    .map(w => w.id);
}
