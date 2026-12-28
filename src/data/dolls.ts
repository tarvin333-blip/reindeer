/**
 * Helper dolls (PATCH 318, owner: "sold for coins at first; players who do not pay find them in the game; each one helps
 * a little"). Pure data. One doll flies at a time, its help is small and never counts against other players.
 */
export interface DollHelp { xp: number; coins: number; hp: number; shield: number; heal: number; ult: number }
export interface DollDef { id: string; name: string; price: number; about: string; does: string; help: Partial<DollHelp>; dust: readonly [string, string, string] }

/** dust = deep, middle, light: saturated, or it vanishes on the snow */
export const DOLLS: readonly DollDef[] = [
  { id: 'pip', name: 'Pip', price: 5000, about: 'A tiny reindeer who knows every path. Almost every path.', does: '+5% XP', help: { xp: 5 }, dust: ['#2f9e44', '#f2a51c', '#ffe27a'] },
  { id: 'crumb', name: 'Crumb', price: 6000, about: 'A gingerbread bear who shares every cookie. Most of it.', does: 'Heals 3% HP after a win', help: { heal: 3 }, dust: ['#c9702a', '#f2a24a', '#ffe0a0'] },
  { id: 'flurry', name: 'Flurry', price: 7000, about: 'A calm penguin who counts everyone before the trip.', does: '+3% max HP', help: { hp: 3 }, dust: ['#2b7fd0', '#35b8e8', '#a8ecff'] },
  { id: 'parcel', name: 'Parcel', price: 8000, about: 'A cat in a present. The surprise is always the cat.', does: '+6% coins from fights', help: { coins: 6 }, dust: ['#d9303e', '#f0a81e', '#ffe27a'] },
  { id: 'bonbon', name: 'Bonbon', price: 9500, about: 'A shy peppermint bunny, first to hear a candy wrapper.', does: 'Start with a 4% HP shield', help: { shield: 4 }, dust: ['#e0314b', '#ff7f9c', '#ffd0dc'] },
  { id: 'vesper', name: 'Vesper', price: 12000, about: 'A star owl with a new story for every night.', does: '+8 ULT gauge at the start', help: { ult: 8 }, dust: ['#7a3fd0', '#b77af2', '#ffd84a'] }
];
export interface DollStore { dolls?: string[]; doll?: string; dollWait?: number; coins: number }
/** guardians carry one now and then: about every twentieth, the twenty-fifth at the latest */
export const DOLL_ODDS = 0.05, DOLL_WAIT = 24;

export const ownsDoll = (s: DollStore, id: string): boolean => Array.isArray(s.dolls) && s.dolls.includes(id);
export const wornDoll = (s: DollStore): DollDef | undefined => DOLLS.find(d => d.id === s.doll && ownsDoll(s, d.id));
export const dollHelp = (s: DollStore): DollHelp => ({ xp: 0, coins: 0, hp: 0, shield: 0, heal: 0, ult: 0, ...wornDoll(s)?.help });
export function buyDoll(s: DollStore, id: string): boolean {
  const d = DOLLS.find(q => q.id === id);
  if (!d || ownsDoll(s, id) || s.coins < d.price) return false;
  s.coins -= d.price;
  s.dolls = [...(Array.isArray(s.dolls) ? s.dolls : []), id];
  s.doll = id;
  return true;
}
/** after a win over a guardian: a doll the hero does not have yet, or null */
export function rollDoll(s: DollStore, boss: boolean, rnd: () => number = Math.random): DollDef | null {
  const left = DOLLS.filter(d => !ownsDoll(s, d.id));
  if (!boss || !left.length) return null;
  if (rnd() >= DOLL_ODDS && (s.dollWait || 0) < DOLL_WAIT) { s.dollWait = (s.dollWait || 0) + 1; return null; }
  s.dollWait = 0;
  const d = left[Math.min(left.length - 1, Math.floor(rnd() * left.length))];
  s.dolls = [...(Array.isArray(s.dolls) ? s.dolls : []), d.id];
  s.doll ??= d.id;
  return d;
}
