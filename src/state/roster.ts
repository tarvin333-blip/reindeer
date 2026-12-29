/**
 * Hero roster (PATCH 95, user: "one ID can create 4 characters, a select screen first, and a delete button").
 *
 * The ACTIVE hero keeps living in SAVE_KEY (`save`), exactly as before, so the rest of the game is untouched.
 * The other heroes are parked in ROSTER_KEY as save snapshots. Whenever the roster is read, the active slot is
 * refreshed from the live `save`. Switching hero = park the live save, write the chosen snapshot to SAVE_KEY
 * and reload (fresh caches), then the boot auto-continues into the village (AUTOPLAY_KEY).
 * Guests get 4 slots on the device; signed-in players sync the whole roster to their account (account.ts).
 * Deleted heroes leave a tombstone (`deleted` pvpIds) so a cloud merge never brings them back.
 */
import { DEFAULT_SAVE, persistSave, save, SAVE_KEY, setSave, dev, type SaveState } from './saveStore';
import { liveTab } from './liveTab';

export const MAX_HEROES = 4;
const ROSTER_KEY = 'xmas_merge_roster_v1';
export const AUTOPLAY_KEY = 'xmas_autoplay_v1';
/** boot straight into YOUR HEROES (after leaving the DEV sandbox) */
export const HEROES_KEY = 'xmas_open_heroes_v1';

export interface SlotHero {
  name: string;
  level: number;
  classId: string;
  pvpId?: string;
  savedAt?: number;
  data: string; // the whole save as JSON
}
export interface Roster {
  active: number;
  slots: (SlotHero | null)[];
  deleted: string[];
}

export function heroOfSave(sv: SaveState): SlotHero {
  return { name: sv.name, level: sv.level, classId: sv.classId, pvpId: sv.pvpId, savedAt: sv.savedAt || 0, data: JSON.stringify(sv) };
}

export function heroKey(h: SlotHero): string {
  return h.pvpId || `${h.name}|${h.classId}`;
}

function normSlots(list: unknown): (SlotHero | null)[] {
  const out: (SlotHero | null)[] = [];
  for (let i = 0; i < MAX_HEROES; i++) {
    const h = Array.isArray(list) ? list[i] : (list as Record<string, unknown> | null)?.[i];
    out.push(h && typeof (h as SlotHero).data === 'string' ? (h as SlotHero) : null);
  }
  return out;
}

function readRaw(): Roster | null {
  try {
    const j = JSON.parse(localStorage.getItem(ROSTER_KEY) || 'null');
    if (!j) return null;
    return { active: Math.max(0, Math.min(MAX_HEROES - 1, j.active | 0)), slots: normSlots(j.slots), deleted: Array.isArray(j.deleted) ? j.deleted : [] };
  } catch {
    return null;
  }
}

export function writeRoster(r: Roster): void {
  if (dev.sandbox || !liveTab()) return;
  try { localStorage.setItem(ROSTER_KEY, JSON.stringify(r)); } catch { /* storage full: the active hero is still in SAVE_KEY */ }
}

/** Current roster with the active slot refreshed from the live save (first call migrates the old single save into slot 1). */
export function getRoster(): Roster {
  const r = readRaw() || { active: 0, slots: [null, null, null, null], deleted: [] };
  // in the DEV sandbox `save` is a made-up hero: the real one is what the device holds (PATCH 315)
  let live: SaveState | null = save.hasSave ? save : null;
  if (dev.sandbox) { try { live = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as SaveState | null; } catch { live = null; } }
  return live?.hasSave ? placeLive(r, heroOfSave(live)) : r;
}

/** Puts the live hero into its slot. If it lives in ANOTHER slot, that one becomes active: never over a different hero. */
export function placeLive(r: Roster, h: SlotHero): Roster {
  const here = r.slots[r.active];
  if (h.pvpId && here?.pvpId && here.pvpId !== h.pvpId) {
    const own = r.slots.findIndex(s => s?.pvpId === h.pvpId);
    if (own >= 0) r.active = own;
  }
  r.slots[r.active] = h;
  return r;
}

export function rosterCount(): number {
  return getRoster().slots.filter(Boolean).length;
}

/** Park the live hero in its slot (call before leaving it). */
export function parkActive(): Roster {
  persistSave();
  const r = getRoster();
  writeRoster(r);
  return r;
}

/** Play hero `i`: same hero = just continue; another = swap the saves and reload into the village. */
export function playSlot(i: number): 'continue' | 'reload' | 'empty' {
  if (dev.sandbox) return 'empty';
  const r = parkActive();
  const h = r.slots[i];
  if (!h) return 'empty';
  if (i === r.active && save.hasSave) return 'continue';
  r.active = i;
  writeRoster(r);
  try {
    localStorage.setItem(SAVE_KEY, h.data);
    sessionStorage.setItem(AUTOPLAY_KEY, '1');
  } catch { /* ignore */ }
  location.reload();
  return 'reload';
}

/** Start creating a hero in empty slot `i`: park the current one and clear the live save (fresh pvpId later). */
export function beginNewInSlot(i: number): boolean {
  if (dev.sandbox) return false;
  const r = parkActive();
  if (r.slots[i]) return false;
  r.active = i;
  writeRoster(r);
  // Players who already have a hero skip the how-to-play tutorials again (class / village / battle)
  let seen: Partial<SaveState> = {};
  const other = save.hasSave ? save : (() => { const h = r.slots.find(Boolean); try { return h ? (JSON.parse(h.data) as SaveState) : null; } catch { return null; } })();
  if (other) seen = { seenTutorial: !!other.seenTutorial, seenClassTut: !!other.seenClassTut, seenCampTut: !!other.seenCampTut };
  const fresh: SaveState = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), { muted: save.muted }, seen);
  setSave(fresh);
  persistSave();
  return true;
}

/** Delete hero `i` (tombstoned). Returns the deleted hero's pvpId (to remove its online avatar). */
export function deleteSlot(i: number): string | undefined {
  if (dev.sandbox) return undefined;
  const r = getRoster();
  const h = r.slots[i];
  if (!h) return undefined;
  r.slots[i] = null;
  if (h.pvpId && !r.deleted.includes(h.pvpId)) r.deleted.push(h.pvpId);
  if (i === r.active) {
    setSave(Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), { muted: save.muted }));
    persistSave();
  }
  writeRoster(r);
  return h.pvpId;
}

/** Replace the whole roster (cloud merge). If the active hero's data changed, it is loaded into SAVE_KEY. */
export function replaceRoster(next: Roster): boolean {
  const cur = getRoster();
  writeRoster(next);
  const a = next.slots[next.active];
  const curA = cur.slots[cur.active];
  const changed = (a?.data || '') !== (curA?.data || '') || next.active !== cur.active;
  if (changed) {
    try {
      if (a) localStorage.setItem(SAVE_KEY, a.data);
      else localStorage.removeItem(SAVE_KEY);
    } catch { /* ignore */ }
  }
  return changed;
}
