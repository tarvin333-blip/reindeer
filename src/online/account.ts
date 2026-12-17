/**
 * Google account (PATCH 90, user: "sign in with Google and bind the ID; old characters can be bound;
 * whoever doesn't bind stays a guest").
 *
 * - Guests: nothing changes, the save lives on this device only (+ the optional recovery code).
 * - Signed in: the hero is stored at Firebase RTDB /accounts/{uid} = { v, ts, name, level, classId, data }
 *   (data = the whole save as a JSON string). Rules must allow only the owner:
 *   "accounts": { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } }
 * - Binding an old hero: signing in on a device that already has a hero uploads it when the account is empty.
 *   When both exist and are different heroes (different pvpId) the player chooses which one to keep; the
 *   replaced copy is kept as a backup (cloud: `prev`, device: BACKUP_KEY).
 * - Same hero on both sides: the newer copy (save.savedAt) wins.
 * - The Firebase SDK is loaded lazily (dynamic import): guests never download it.
 */
import { persistSave, save, SAVE_KEY } from '../state/saveStore';
import { FIREBASE_WEB_CONFIG } from './firebaseConfig';
import type { Auth, User } from 'firebase/auth';

const DB = FIREBASE_WEB_CONFIG.databaseURL;
const LINK_KEY = 'xmas_account_uid_v1';       // uid this device's hero is linked to (also: "load the SDK at boot")
const PENDING_KEY = 'xmas_account_redirect_v1'; // a redirect sign-in is in flight
const BACKUP_KEY = 'xmas_merge_rpg_device_backup_v1';
const UPLOAD_EVERY = 45_000;

export interface CloudHero { v: number; ts: number; name: string; level: number; classId: string; data: string; prev?: string }
export interface AccountInfo { uid: string; name: string; email: string }

type AuthMod = typeof import('firebase/auth');
let mod: AuthMod | null = null;
let auth: Auth | null = null;
let loading: Promise<Auth> | null = null;
let fbUser: User | null = null;
let token = '';
let lastUpTs = 0;
let timer = 0;
let busy = false;
let handledUid = '';
let conflict: { cloud: CloudHero; local: string } | null = null;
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
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void uploadIfNewer(true); });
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
  token = '';
  conflict = null;
  try { localStorage.removeItem(LINK_KEY); } catch { /* ignore */ }
  window.clearInterval(timer);
  changed();
}

async function idToken(): Promise<string> {
  if (!fbUser) return '';
  try { token = await fbUser.getIdToken(); } catch { /* keep the old one */ }
  return token;
}

async function readCloud(uid: string): Promise<CloudHero | null> {
  const t = await idToken();
  const res = await fetch(`${DB}/accounts/${uid}.json?auth=${encodeURIComponent(t)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Account read failed (${res.status})`);
  const j = await res.json();
  return j && typeof j.data === 'string' ? (j as CloudHero) : null;
}

function heroOf(raw: string): { name: string; level: number; classId: string; pvpId?: string; savedAt?: number; hasSave?: boolean } | null {
  try { return JSON.parse(raw); } catch { return null; }
}

async function writeCloud(prev?: string, keepalive = false): Promise<void> {
  if (!fbUser || !save.hasSave) return;
  const t = keepalive ? token : await idToken();
  if (!t) return;
  const body: CloudHero = {
    v: 1, ts: save.savedAt || Date.now(), name: save.name, level: save.level, classId: save.classId, data: JSON.stringify(save)
  };
  if (prev) body.prev = prev;
  const res = await fetch(`${DB}/accounts/${fbUser.uid}.json?auth=${encodeURIComponent(t)}`, {
    method: prev ? 'PUT' : 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive
  });
  if (!res.ok) throw new Error(`Account save failed (${res.status})`);
  lastUpTs = body.ts;
}

async function uploadIfNewer(keepalive: boolean): Promise<void> {
  if (!fbUser || conflict || !save.hasSave) return;
  if (!keepalive) persistSave();
  if ((save.savedAt || 0) <= lastUpTs) return;
  await writeCloud(undefined, keepalive).catch(() => undefined);
}

/** Replace this device's save with the account's and reload (the old device save is kept as a backup). */
function applyCloud(c: CloudHero): void {
  try {
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_KEY, cur);
    localStorage.setItem(SAVE_KEY, c.data);
  } catch { /* ignore */ }
  location.reload();
}

function startAutoUpload(): void {
  window.clearInterval(timer);
  timer = window.setInterval(() => { void uploadIfNewer(false); }, UPLOAD_EVERY);
}

const onTitle = (): boolean => !!document.getElementById('titleScreen')?.classList.contains('active');

async function onSignedIn(u: User, fresh: boolean): Promise<void> {
  fbUser = u;
  handledUid = u.uid;
  try { localStorage.setItem(LINK_KEY, u.uid); } catch { /* ignore */ }
  changed();
  let cloud: CloudHero | null;
  try { cloud = await readCloud(u.uid); } catch { startAutoUpload(); return; }
  const local = save.hasSave ? JSON.stringify(save) : '';
  if (!cloud) {                                    // empty account: bind this device's hero (if any)
    if (save.hasSave) await writeCloud().catch(() => undefined);
    startAutoUpload();
    changed();
    return;
  }
  lastUpTs = cloud.ts;
  const ch = heroOf(cloud.data);
  if (!save.hasSave) { applyCloud(cloud); return; } // nothing here: play the account hero
  if (ch && ch.pvpId && ch.pvpId === save.pvpId) {   // same hero: newer copy wins
    if (cloud.ts > (save.savedAt || 0) + 2000) {
      if (fresh || onTitle()) { applyCloud(cloud); return; }
    } else await writeCloud().catch(() => undefined);
    startAutoUpload();
    return;
  }
  conflict = { cloud, local };                     // two different heroes: the player chooses
  changed();
  window.dispatchEvent(new CustomEvent('account-conflict'));
}

export function accountConflict(): { account: CloudHero; device: { name: string; level: number; classId: string } } | null {
  if (!conflict) return null;
  return { account: conflict.cloud, device: { name: save.name, level: save.level, classId: save.classId } };
}

/** Conflict answer: 'account' = play the account hero here, 'device' = link this device's hero (account hero kept as `prev`). */
export async function resolveConflict(keep: 'account' | 'device'): Promise<string | null> {
  if (!conflict) return null;
  const c = conflict;
  if (keep === 'account') { conflict = null; applyCloud(c.cloud); return null; }
  try {
    persistSave();
    await writeCloud(c.cloud.data);
    conflict = null;
    startAutoUpload();
    changed();
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** Cancel the choice: sign out, the device hero stays a guest. */
export async function cancelConflict(): Promise<void> {
  conflict = null;
  await signOutAccount();
}
