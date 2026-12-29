/** Hero backups on this device (PATCH 317). Rules: data/backupRules.ts. The account keeps the newest copy of each hero too. */
import { addBackup, mergeBackups, newestOfEach, readBackups, restoreInto, trim, type Backup, type Why } from '../data/backupRules';
import { getRoster, HEROES_KEY, writeRoster, type SlotHero } from './roster';
import { dev, SAVE_KEY, setSave, type SaveState } from './saveStore';

const KEY = 'reindeer_hero_backups_v1';
let nextLook = 0;

export function backups(): Backup[] { try { return trim(readBackups(JSON.parse(localStorage.getItem(KEY) || '[]'))); } catch { return []; } }
function store(list: Backup[]): boolean {
  for (let l = list; l.length; l = l.slice(0, -1)) { // a full device: fewer copies rather than none
    try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { /* drop the oldest */ }
  }
  return false;
}
export function backupHero(h: SlotHero | null | undefined, why: Why): void {
  if (!h || dev.sandbox || dev.training) return;
  const next = addBackup(backups(), h, why, Date.now());
  if (next) store(next);
}
/** Once a day, for every hero. Cheap to call often. */
export function dailyBackups(): void {
  if (Date.now() < nextLook || dev.sandbox || dev.training) return;
  nextLook = Date.now() + 5 * 60_000; // a hero may reach LV.2 later in the day
  getRoster().slots.forEach(h => backupHero(h, 'day'));
}
/** Before a whole roster is swapped (account merge): what would be lost or replaced by an older game? */
export function backupChanges(before: (SlotHero | null)[], after: (SlotHero | null)[]): void {
  for (const h of before) if (h && !after.some(a => a?.data === h.data)) backupHero(h, 'replace');
}
export const cloudBackups = (): Backup[] => newestOfEach(backups());
export function takeCloudBackups(raw: unknown): void {
  const list = readBackups(raw);
  if (list.length && !dev.sandbox) store(mergeBackups(backups(), list));
}

/** 'full' = four heroes already. On success the page reloads into YOUR HEROES. */
export function restoreBackup(b: Backup): 'ok' | 'full' | 'no' {
  if (dev.sandbox || dev.training) return 'no';
  const cur = getRoster(), now = Date.now();
  let res: ReturnType<typeof restoreInto>;
  try { res = restoreInto(cur, b, `RD-${now.toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, now); } catch { return 'no'; }
  if (!res) return 'full';
  backupHero(cur.slots[res.slot], 'replace'); // so going back can itself be undone
  const h = res.roster.slots[res.slot]!;
  if (res.slot === res.roster.active) {
    try { localStorage.setItem(SAVE_KEY, h.data); } catch { return 'no'; }
    setSave(JSON.parse(h.data) as SaveState);
  }
  writeRoster(res.roster);
  try { sessionStorage.setItem(HEROES_KEY, '1'); } catch { /* title screen instead */ }
  location.reload();
  return 'ok';
}
