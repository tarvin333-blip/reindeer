/**
 * Google account (PATCH 90, user: "sign in with Google and bind the ID; old characters can be bound;
 * whoever doesn't bind stays a guest").
 *
 * - Guests: nothing changes, the save lives on this device only (+ the optional recovery code).
 * - Signed in: the ROSTER (up to 4 heroes, PATCH 95) is stored at Firebase RTDB /accounts/{uid} =
 *   { v: 2, ts, active, slots: [SlotHero|null x4], deleted: [pvpId], prev? } (SlotHero.data = a whole save as JSON). Rules must allow only the owner:
 *   "accounts": { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } }
 * - Binding an old hero: signing in on a device that already has a hero uploads it when the account is empty.
 *   When both exist and are different heroes (different pvpId) the player chooses which one to keep; the
 *   replaced copy is kept as a backup (cloud: `prev`, device: BACKUP_KEY).
 * - Same hero on both sides: whoever changed since the last agreement wins (data/syncMerge.ts, PATCH 342).
 * - The Firebase SDK is loaded lazily (dynamic import): guests never download it.
 */
import { booted, DEFAULT_SAVE, dev, persistSave, setSave } from '../state/saveStore';
import { heroSig, takeCloud } from '../data/syncMerge';
import { liveTab } from '../state/liveTab';
import { AUTOPLAY_KEY, getRoster, heroKey, MAX_HEROES, replaceRoster, writeRoster, type Roster, type SlotHero } from '../state/roster';
import { backupChanges, backupHero, cloudBackups, takeCloudBackups } from '../state/heroBackup';
import { FIREBASE_WEB_CONFIG } from './firebaseConfig';
import type { Auth, User } from 'firebase/auth';

const DB = FIREBASE_WEB_CONFIG.databaseURL;
const LINK_KEY = 'xmas_account_uid_v1';       // uid this device's hero is linked to (also: "load the SDK at boot")
const PENDING_KEY = 'xmas_account_redirect_v1'; // a redirect sign-in is in flight
const BACKUP_KEY = 'xmas_merge_rpg_device_backup_v1';
const UPLOAD_EVERY = 45_000;
const BASE_KEY = 'xmas_sync_base_v1';          // what this device last agreed on with the account
let seenTs = 0, checkedAt = 0, everSynced = false;

type Base = { uid: string; heroes: Record<string, string> };
function readBase(uid: string): Record<string, string> {
  try { const b = JSON.parse(localStorage.getItem(BASE_KEY) || 'null') as Base | null; return b?.uid === uid ? b.heroes : {}; } catch { return {}; }
}
function writeBase(uid: string, r: Roster): void {
  const heroes = Object.fromEntries(r.slots.flatMap(h => (h ? [[heroKey(h), heroSig(h.data)]] : [])));
  try { localStorage.setItem(BASE_KEY, JSON.stringify({ uid, heroes })); } catch { /* ignore */ }
}

export interface AccountInfo { uid: string; name: string; email: string }

type AuthMod = typeof import('firebase/auth');
let mod: AuthMod | null = null;
let auth: Auth | null = null;
let loading: Promise<Auth> | null = null;
let fbUser: User | null = null;
let token = '';
let lastSig = '', vaultSig = '';
let timer = 0;
let busy = false;
let handledUid = '';
let synced = false; // the account was read and merged: only then may this device write over it
let conflict: { roster: Roster; extra: SlotHero[] } | null = null;
const listeners = new Set<() => void>();

export function accountEnabled(): boolean {
  return !!FIREBASE_WEB_CONFIG.apiKey;
}
export function currentAccount(): AccountInfo | null {
  if (!fbUser) return null;
  return { uid: fbUser.uid, name: fbUser.displayName || 'Player', email: fbUser.email || '' };
}
export function accountReady(): boolean {
  return !!auth;
}
/** UI hook: called whenever sign-in state / conflict state changes. */
export function onAccountChange(fn: () => void): void {
  listeners.add(fn);
}
function changed(): void {
  listeners.forEach(fn => { try { fn(); } catch { /* ignore */ } });
}

/** Start loading the SDK early (e.g. when Settings opens) so the sign-in popup can open straight from the tap. */
export function preloadAccount(): Promise<Auth> | null {
  if (!accountEnabled()) return null;
  if (!loading) {
    loading = (async () => {
      const [{ initializeApp }, m] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
      mod = m;
      const app = initializeApp(FIREBASE_WEB_CONFIG);
      const a = m.getAuth(app);
      await m.setPersistence(a, m.browserLocalPersistence).catch(() => undefined);
      auth = a;
      m.onAuthStateChanged(a, u => {
        fbUser = u;
        changed();
        if (u && !busy && handledUid !== u.uid) void onSignedIn(u, false); // restored session
      });
      changed();
      return a;
    })();
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/** Boot: only devices that were signed in before (or are coming back from a redirect) load Firebase. */
export function initAccount(): void {
  if (!accountEnabled()) return;
  let linked = false, pending = false;
  try { linked = !!localStorage.getItem(LINK_KEY); pending = !!localStorage.getItem(PENDING_KEY); } catch { /* ignore */ }
  if (!linked && !pending) return;
  void preloadAccount()?.then(async a => {
    if (pending) {
      try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
      const r = await mod!.getRedirectResult(a).catch(() => null);
      if (r?.user) await onSignedIn(r.user, true);
    }
  });
  // hidden: hand over what was played · back again: first see what another device did meanwhile
  document.addEventListener('visibilitychange', () => { void uploadIfNewer(document.visibilityState === 'hidden'); });
}

export async function signInWithGoogle(): Promise<string | null> {
  if (!accountEnabled()) return 'Google sign-in is not set up yet.';
  const a = auth ?? (await preloadAccount());
  if (!a || !mod) return 'Could not load the sign-in service.';
  const provider = new mod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  busy = true;
  try {
    const r = await mod.signInWithPopup(a, provider);
    await onSignedIn(r.user, true);
    return null;
  } catch (e) {
    const code = (e as { code?: string }).code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try { localStorage.setItem(PENDING_KEY, '1'); } catch { /* ignore */ }
      persistSave();
      await mod.signInWithRedirect(a, provider);
      return null;
    }
    if (code === 'auth/unauthorized-domain') return 'This website is not allowed yet (Firebase > Authentication > Authorized domains).';
    return `Sign-in failed (${code || (e as Error).message})`;
  } finally {
    busy = false;
  }
}

export async function signOutAccount(): Promise<void> {
  if (!auth || !mod) return;
  await uploadIfNewer(false);
  await mod.signOut(auth);
  fbUser = null;
  handledUid = '';
  synced = false;
  vaultSig = '';
  token = '';
  conflict = null;
  try { localStorage.removeItem(LINK_KEY); } catch { /* ignore */ }
  window.clearInterval(timer);
  changed();
}

/** For other owner-only requests (player stalls). '' = not signed in. */
export const authToken = (): Promise<string> => idToken();
async function idToken(): Promise<string> {
  if (!fbUser) return '';
  try { token = await fbUser.getIdToken(); } catch { /* keep the old one */ }
  return token;
}

/** Cloud doc v2 = the whole roster. v1 (PATCH 90, one hero) is read as slot 1. */
interface CloudDoc { v: number; ts: number; active?: number; slots?: unknown; deleted?: string[]; data?: string | null; prev?: unknown; vault?: unknown }

async function readCloud(uid: string): Promise<Roster | null> {
  const t = await idToken();
  const res = await fetch(`${DB}/accounts/${uid}.json?auth=${encodeURIComponent(t)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Account read failed (${res.status})`);
  const j = (await res.json()) as CloudDoc | null;
  checkedAt = Date.now();
  seenTs = j?.ts || 0;
  if (!j) return null;
  takeCloudBackups(j.vault);
  if (typeof j.data === 'string') {                      // v1: one hero
    let h: SlotHero | null = null;
    try { const sv = JSON.parse(j.data); h = { name: sv.name, level: sv.level, classId: sv.classId, pvpId: sv.pvpId, savedAt: sv.savedAt || j.ts, data: j.data }; } catch { /* ignore */ }
    return { active: 0, slots: [h, null, null, null], deleted: [] };
  }
  const slots: (SlotHero | null)[] = [];
  for (let i = 0; i < MAX_HEROES; i++) {
    const h = Array.isArray(j.slots) ? j.slots[i] : (j.slots as Record<string, unknown> | undefined)?.[i];
    slots.push(h && typeof (h as SlotHero).data === 'string' ? (h as SlotHero) : null);
  }
  return { active: Math.max(0, Math.min(MAX_HEROES - 1, (j.active ?? 0) | 0)), slots, deleted: Array.isArray(j.deleted) ? j.deleted : [] };
}

function signature(r: Roster): string {
  return r.slots.map(h => (h ? `${heroKey(h)}@${heroSig(h.data)}` : '-')).join('|') + '#' + r.deleted.join(',');
}

async function writeCloud(r: Roster, extra?: { prev?: SlotHero[] }, keepalive = false): Promise<void> {
  if (!fbUser) return;
  const t = keepalive ? token : await idToken();
  if (!t) return;
  const body: CloudDoc = { v: 2, ts: Date.now(), active: r.active, slots: r.slots.map(h => h || null), deleted: r.deleted.slice(-50), data: null };
  // the newest copy of each hero goes along when there is a new one (too big for the goodbye request)
  const copies = keepalive ? [] : cloudBackups(), copySig = copies.map(b => b.at).join();
  if (copies.length && copySig !== vaultSig) body.vault = copies;
  if (extra?.prev?.length) body.prev = extra.prev;
  const res = await fetch(`${DB}/accounts/${fbUser.uid}.json?auth=${encodeURIComponent(t)}`, {
    method: 'PATCH', // what is not sent (vault, prev) stays
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive
  });
  if (!res.ok) throw new Error(`Account save failed (${res.status})`);
  lastSig = signature(r);
  seenTs = body.ts;
  writeBase(fbUser.uid, r);
  if (body.vault) vaultSig = copySig;
}

/** Only the time of the last write: cheap to ask before writing. */
async function cloudTs(): Promise<number | null> {
  try {
    const res = await fetch(`${DB}/accounts/${fbUser!.uid}/ts.json?auth=${encodeURIComponent(await idToken())}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const ts = Number(await res.json()) || 0;
    checkedAt = Date.now();
    return ts;
  } catch {
    return null;
  }
}

async function uploadIfNewer(keepalive: boolean): Promise<void> {
  if (!fbUser || conflict || dev.sandbox || !liveTab()) return;
  if (!synced) { if (!keepalive && !busy) await onSignedIn(fbUser, false); return; }
  if (keepalive) {
    if (Date.now() - checkedAt > UPLOAD_EVERY * 2) return; // not looked for a while: do not write blind
  } else {
    if (busy) return;
    const ts = await cloudTs();
    if (ts === null) return;                              // offline
    if (ts !== seenTs) { await onSignedIn(fbUser, false); return; } // another device wrote: merge first
    persistSave();
  }
  const r = getRoster();
  if (signature(r) === lastSig) return;
  if (!keepalive) writeRoster(r);
  await writeCloud(r, undefined, keepalive).catch(() => undefined);
}

/** Hero select / delete calls this so the account copy follows at once. */
export function notifyRosterChanged(): void {
  void uploadIfNewer(false);
}

function startAutoUpload(): void {
  window.clearInterval(timer);
  timer = window.setInterval(() => { void uploadIfNewer(false); }, UPLOAD_EVERY);
}

const safeToReload = (): boolean => {
  const id = document.querySelector('.screen.active')?.id || '';
  return id === 'titleScreen' || id === 'heroSelectScreen' || id === 'lobbyScreen';
};

/**
 * Merge this device's heroes with the account's: same hero (pvpId) = newer copy wins, deleted heroes
 * (tombstones from either side) stay deleted, device heroes keep their slots, account-only heroes fill
 * empty slots. More than 4 in total = the player picks which 4 to keep.
 */
function mergeRosters(local: Roster, cloud: Roster, base: Record<string, string>, first: boolean): { roster: Roster; extra: SlotHero[] } {
  const deleted = Array.from(new Set([...local.deleted, ...cloud.deleted]));
  const dead = (h: SlotHero): boolean => !!h.pvpId && deleted.includes(h.pvpId);
  const slots: (SlotHero | null)[] = local.slots.map(h => (h && !dead(h) ? h : null));
  const extra: SlotHero[] = [];
  for (const c of cloud.slots) {
    if (!c || dead(c)) continue;
    const i = slots.findIndex(h => h && heroKey(h) === heroKey(c));
    if (i >= 0) { const k = heroKey(c); if (takeCloud(slots[i]!, c, base[k], first, booted.key === k ? booted.at : undefined)) slots[i] = c; continue; }
    const empty = slots.findIndex(h => !h);
    if (empty >= 0) slots[empty] = c;
    else extra.push(c);
  }
  let active = local.slots[local.active] ? local.active : cloud.active;
  if (!slots[active]) active = Math.max(0, slots.findIndex(Boolean));
  return { roster: { active, slots, deleted }, extra };
}

async function onSignedIn(u: User, fresh: boolean): Promise<void> {
  fbUser = u;
  handledUid = u.uid;
  try { localStorage.setItem(LINK_KEY, u.uid); } catch { /* ignore */ }
  changed();
  synced = false;
  if (!liveTab()) return;                        // an old tab: it reloads when it is looked at
  if (dev.sandbox) { startAutoUpload(); return; } // merged as soon as the real hero is back
  let cloud: Roster | null;
  try { cloud = await readCloud(u.uid); } catch { startAutoUpload(); return; }
  if (dev.sandbox) { startAutoUpload(); return; } // it was switched on while we waited
  persistSave();
  const local = getRoster();
  if (!cloud) {                                    // empty account: link every hero of this device
    writeRoster(local);
    synced = true;
    everSynced = true;
    await writeCloud(local).catch(() => undefined);
    startAutoUpload();
    changed();
    return;
  }
  const { roster, extra } = mergeRosters(local, cloud, readBase(u.uid), !everSynced);
  if (extra.length) {                              // more than 4 heroes in total: the player picks
    conflict = { roster, extra };
    changed();
    window.dispatchEvent(new CustomEvent('account-conflict'));
    return;
  }
  await applyMerged(roster, fresh, undefined, signature(cloud));
}

async function applyMerged(roster: Roster, fresh: boolean, prev?: SlotHero[], cloudSig?: string): Promise<void> {
  const cur = getRoster(), a = roster.slots[roster.active], now = cur.slots[cur.active];
  const activeChanged = roster.active !== cur.active || (a ? heroSig(a.data) : '') !== (now ? heroSig(now.data) : '');
  // never change the hero under a running fight or trip: try again from a calm screen
  if (activeChanged && !fresh && !safeToReload()) { startAutoUpload(); return; }
  backupChanges(cur.slots, roster.slots);
  const lobby = document.querySelector('.screen.active')?.id === 'lobbyScreen';
  replaceRoster(roster);
  // the game in memory follows at once, or the next save would put the old hero back
  if (activeChanged) setSave(a ? JSON.parse(a.data) : JSON.parse(JSON.stringify(DEFAULT_SAVE)));
  synced = true;
  everSynced = true;
  if (cloudSig === signature(roster) && !prev) { lastSig = cloudSig; writeBase(fbUser!.uid, roster); } // nothing new to tell the account
  else await writeCloud(roster, prev ? { prev } : undefined).catch(() => undefined);
  startAutoUpload();
  changed();
  if (activeChanged) {
    if (lobby && a) try { sessionStorage.setItem(AUTOPLAY_KEY, '1'); } catch { /* ignore */ }
    location.reload();
  }
}

/** For the "pick 4" screen: every hero involved, the ones currently kept first. */
export function accountConflict(): { heroes: SlotHero[]; keep: number } | null {
  if (!conflict) return null;
  return { heroes: [...conflict.roster.slots.filter((h): h is SlotHero => !!h), ...conflict.extra], keep: MAX_HEROES };
}

/** Keep the heroes at these indexes of accountConflict().heroes (max 4); the rest are backed up in the cloud (`prev`). */
export async function resolveConflict(keepIdx: number[]): Promise<string | null> {
  const c = accountConflict();
  if (!c || !conflict) return null;
  const keep = keepIdx.slice(0, MAX_HEROES).map(i => c.heroes[i]).filter(Boolean);
  if (!keep.length) return 'Pick at least one hero.';
  const dropped = c.heroes.filter(h => !keep.includes(h));
  const slots: (SlotHero | null)[] = [null, null, null, null];
  keep.forEach((h, i) => { slots[i] = h; });
  const activeHero = conflict.roster.slots[conflict.roster.active];
  const active = Math.max(0, keep.findIndex(h => activeHero && heroKey(h) === heroKey(activeHero)));
  conflict = null;
  try {
    dropped.forEach(h => backupHero(h, 'replace'));
    localStorage.setItem(BACKUP_KEY, JSON.stringify(dropped));
    await applyMerged({ active, slots, deleted: getRoster().deleted }, true, dropped);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** Cancel the choice: sign out, the device heroes stay guests. */
export async function cancelConflict(): Promise<void> {
  conflict = null;
  await signOutAccount();
}

// Owner-only local QA controls. No server privileges or extra database access.
// Pin the Firebase identity, never a device ID, display name, or local account link.
const TESTER_HASH = '64ae0e529c7d6bece0a7132a8ddc4018703e1cdd1d8127b307905c4a7be6403b';
export async function verifyWildsTester(): Promise<boolean> {
  const u = fbUser;
  if (!u || u !== auth?.currentUser || u.isAnonymous) return false;
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u.uid));
    if (Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('') !== TESTER_HASH) return false;
    const tokenInfo = await u.getIdTokenResult(true);
    return u === fbUser && u === auth?.currentUser && tokenInfo.signInProvider === 'google.com'
      && tokenInfo.claims.sub === u.uid && tokenInfo.claims.email_verified === true;
  } catch { return false; }
}
