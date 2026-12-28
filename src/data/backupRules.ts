/**
 * Hero backups (PATCH 317): pure rules. Every hero keeps one copy a day plus a copy from before anything that could cost
 * it (deleted, replaced, played by the bot). Oldest copies go first, but the newest copy of a hero goes last of all.
 */
import type { Roster, SlotHero } from '../state/roster';

export type Why = 'day' | 'delete' | 'replace' | 'bot';
export interface Backup { at: number; day: string; why: Why; hero: SlotHero }
export const PER_HERO = 5, HEROES = 8, MAX_CHARS = 1_200_000;

export const keyOf = (h: SlotHero): string => h.pvpId || `${h.name}|${h.classId}`;
export const dayOf = (t: number): string => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const good = (b: unknown): b is Backup => {
  const x = b as Backup | null;
  return !!x && typeof x.at === 'number' && typeof x.hero?.data === 'string' && typeof x.hero.level === 'number' && typeof x.hero.name === 'string';
};
export const readBackups = (raw: unknown): Backup[] => (Array.isArray(raw) ? raw : []).filter(good);

/** newest first, never more than fits */
export function trim(list: Backup[], room = MAX_CHARS): Backup[] {
  const all = [...list].sort((a, b) => b.at - a.at), count = new Map<string, number>(), out: Backup[] = [];
  for (const b of all) {
    const k = keyOf(b.hero), n = count.get(k) || 0;
    if (n >= PER_HERO || (!n && count.size >= HEROES)) continue;
    count.set(k, n + 1); out.push(b);
  }
  const size = (): number => out.reduce((s, b) => s + b.hero.data.length + 200, 0);
  while (out.length > 1 && size() > room) {
    let i = out.length - 1; // the oldest copy of a hero who has a newer one; when all have only one, the oldest
    while (i > 0 && !out.slice(0, i).some(b => keyOf(b.hero) === keyOf(out[i].hero))) i--;
    out.splice(i > 0 ? i : out.length - 1, 1);
  }
  return out;
}

/** null = nothing new to keep */
export function addBackup(list: Backup[], hero: SlotHero, why: Why, now: number): Backup[] | null {
  if (why === 'day' && hero.level < 2) return null;
  const day = dayOf(now), k = keyOf(hero), own = list.filter(b => keyOf(b.hero) === k);
  if (own.some(b => b.hero.data === hero.data || (!!hero.savedAt && b.hero.savedAt === hero.savedAt))) return null;
  if (why === 'day' && own.some(b => b.why === 'day' && b.day === day)) return null;
  // the same event twice a day: the later copy is the better one (a day copy still holds the morning)
  return trim([{ at: now, day, why, hero }, ...list.filter(b => !(why !== 'day' && keyOf(b.hero) === k && b.why === why && b.day === day))]);
}

/** the copies in the account and on the device, without doubles */
export function mergeBackups(a: Backup[], b: Backup[]): Backup[] {
  const seen = new Set<string>();
  return trim([...a, ...b].filter(x => { const k = `${keyOf(x.hero)}@${x.hero.savedAt || x.at}`; return seen.has(k) ? false : !!seen.add(k); }));
}
/** for the account: the newest copy of each hero */
export function newestOfEach(list: Backup[]): Backup[] {
  const seen = new Set<string>();
  return trim(list).filter(b => { const k = keyOf(b.hero); return seen.has(k) ? false : !!seen.add(k); });
}

/**
 * Puts a copy back. A hero who is still there goes back in time in its own slot; one who is gone takes an empty slot.
 * A deleted hero gets a new id: its old one stays dead in the account, so no other device can delete it again.
 */
export function restoreInto(r: Roster, b: Backup, newId: string, now: number): { roster: Roster; slot: number } | null {
  const k = keyOf(b.hero);
  let slot = r.slots.findIndex(h => h && keyOf(h) === k);
  if (slot < 0) slot = r.slots.findIndex(h => !h);
  if (slot < 0) return null;
  const sv = JSON.parse(b.hero.data) as Record<string, unknown>;
  const id = !b.hero.pvpId || r.deleted.includes(b.hero.pvpId) ? newId : b.hero.pvpId;
  sv.pvpId = id; sv.savedAt = now; sv.hasSave = true;
  const slots = r.slots.slice();
  slots[slot] = { ...b.hero, pvpId: id, savedAt: now, data: JSON.stringify(sv) };
  return { roster: { ...r, slots }, slot };
}
