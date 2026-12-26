import { fixEvolved } from '../data/evolution';
import { cleanGear } from '../graphics/gearLook';
import { CLASSES } from '../data/racesAndClasses';
import { HAIR_COLORS, TRIM_COLORS } from '../data/palette';
import { dev, persistSave, save } from '../state/saveStore';
import { buildLocalPlayerProfile, calcEloDelta, computePowerScore, type PvpHeroProfile } from './pvpTypes';

const LOCAL_HOF_KEY = 'xmas_merge_rpg_pvp_hof_v1';
const CUSTOM_CFG_KEY = 'xmas_merge_rpg_supabase_cfg_v1';
const CUSTOM_FB_KEY = 'xmas_merge_rpg_firebase_cfg_v1';
const CACHE_TTL_MS = 90_000; // Refresh at most once every 90s unless a match/update happens
const MANUAL_COOLDOWN_MS = 5_000;

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface FirebaseConfig {
  dbUrl: string; // e.g. https://my-project-default-rtdb.asia-southeast1.firebasedatabase.app
}

export interface PvpSyncState {
  mode: 'firebase' | 'supabase' | 'local';
  profiles: PvpHeroProfile[];
  lastSyncedAt: number;
  lastError: string | null;
  isSyncing: boolean;
}

export const pvpState: PvpSyncState = {
  mode: 'local',
  profiles: [],
  lastSyncedAt: 0,
  lastError: null,
  isSyncing: false
};

let lastManualRefreshAt = 0;

/**
 * 8 charming Server Rival Heroes across all 4 classes so the PvP Arena & Hall of Fame
 * always have varied, balanced opponents at every rating tier!
 */
const SEED_RIVALS: PvpHeroProfile[] = [
  makeBot('BOT-01', 'Cookie Rain', 'striker', 'reindeer_m', HAIR_COLORS[1], 0, TRIM_COLORS[0], 2,
    { head: 'head_beanie', outfit: 'outfit_striker', weapon: 'wpn_sword' },
    { maxHp: 195, atk: 34, def: 12, mag: 14, crit: 26, spd: 16 }, 140, 940, 4, 5, 6,
    ['ginger_scout', 'stag_knight', 'candy_rogue', 'elf_barista', 'polar_guardian'], 2),
  makeBot('BOT-02', 'Snow Mint', 'cleric', 'reindeer_f', HAIR_COLORS[3], 1, TRIM_COLORS[2], 3,
    { head: 'head_hood', outfit: 'outfit_cleric', weapon: 'wpn_bellwand' },
    { maxHp: 245, atk: 24, def: 19, mag: 34, crit: 18, spd: 14 }, 165, 995, 7, 4, 10,
    ['elf_barista', 'cocoa_slime', 'bell_fairy', 'polar_guardian', 'snow_princess'], 2),
  makeBot('BOT-03', 'Icessa', 'frost', 'reindeer_f', HAIR_COLORS[4], 0, TRIM_COLORS[1], 5,
    { head: 'head_wizard', outfit: 'outfit_frost', weapon: 'wpn_icestaff' },
    { maxHp: 235, atk: 32, def: 16, mag: 48, crit: 28, spd: 16 }, 210, 1065, 11, 5, 16,
    ['snow_princess', 'penguin_mage', 'winter_owl', 'ice_fox', 'snowman_king'], 3),
  makeBot('BOT-04', 'Bruno Goldshield', 'vanguard', 'reindeer_m', HAIR_COLORS[0], 2, TRIM_COLORS[3], 6,
    { head: 'head_helm', outfit: 'outfit_vanguard', weapon: 'wpn_shield' },
    { maxHp: 350, atk: 38, def: 34, mag: 15, crit: 16, spd: 13 }, 235, 1135, 15, 7, 21,
    ['polar_guardian', 'yeti_cub', 'pine_spirit', 'crystal_golem', 'nutcracker'], 4),
  makeBot('BOT-05', 'Cinnamon', 'striker', 'reindeer_m', HAIR_COLORS[2], 1, TRIM_COLORS[0], 8,
    { head: 'head_antler', outfit: 'outfit_apron', weapon: 'wpn_candygs' },
    { maxHp: 375, atk: 62, def: 24, mag: 26, crit: 42, spd: 21 }, 290, 1240, 22, 8, 28,
    ['stag_knight', 'candy_rogue', 'krampus_imp', 'nutcracker', 'santa_brawler'], 5),
  makeBot('BOT-06', 'Snowbell', 'cleric', 'reindeer_f', HAIR_COLORS[5], 3, TRIM_COLORS[4], 10,
    { head: 'head_crown', outfit: 'outfit_apron', weapon: 'wpn_bellwand' },
    { maxHp: 455, atk: 44, def: 36, mag: 54, crit: 28, spd: 19 }, 340, 1345, 29, 9, 34,
    ['mrs_claus', 'bell_fairy', 'star_angel', 'pine_spirit', 'crystal_golem'], 6),
  makeBot('BOT-07', 'Glacier', 'frost', 'reindeer_f', HAIR_COLORS[4], 2, TRIM_COLORS[1], 12,
    { head: 'head_crown', outfit: 'outfit_yukata', weapon: 'wpn_icestaff' },
    { maxHp: 460, atk: 58, def: 34, mag: 72, crit: 44, spd: 22 }, 395, 1480, 38, 10, 40,
    ['ice_fox', 'snow_princess', 'snowman_king', 'crystal_golem', 'star_angel'], 7),
  makeBot('BOT-08', 'Warlord Noel★', 'vanguard', 'reindeer_m', HAIR_COLORS[1], 3, TRIM_COLORS[3], 15,
    { head: 'head_crown', outfit: 'outfit_yukata', weapon: 'wpn_krampaxe' },
    { maxHp: 620, atk: 78, def: 52, mag: 42, crit: 42, spd: 21 }, 465, 1640, 52, 8, 45,
    ['santa_brawler', 'crystal_golem', 'krampus_imp', 'star_angel', 'mrs_claus'], 8)
];

function makeBot(
  id: string,
  name: string,
  classId: PvpHeroProfile['classId'],
  raceId: PvpHeroProfile['raceId'],
  hairColor: string,
  hairStyle: number,
  trimColor: string,
  level: number,
  equipped: PvpHeroProfile['equipped'],
  stats: PvpHeroProfile['stats'],
  deckPower: number,
  rating: number,
  wins: number,
  losses: number,
  starsTotal: number,
  deck: string[],
  unitLv: number
): PvpHeroProfile {
  const deckLevels: Record<string, number> = {};
  for (const uid of deck) deckLevels[uid] = unitLv;
  return {
    id,
    name,
    classId,
    raceId,
    hairColor,
    hairStyle,
    trimColor,
    level,
    equipped,
    stats,
    deck,
    deckLevels,
    deckPower,
    powerScore: computePowerScore(stats, deckPower, level),
    rating,
    wins,
    losses,
    starsTotal,
    isBot: true,
    updatedAt: '2026-12-01T00:00:00.000Z'
  };
}

const DEFAULT_FIREBASE_DB_URL = 'https://reindeer-7a802-default-rtdb.asia-southeast1.firebasedatabase.app';

export function getFirebaseConfig(): FirebaseConfig | null {
  const envUrl = (import.meta.env.VITE_FIREBASE_DB_URL as string | undefined)?.trim();
  if (envUrl && envUrl.startsWith('https://')) {
    return { dbUrl: envUrl.replace(/\/+$/, '') };
  }
  try {
    const raw = localStorage.getItem(CUSTOM_FB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FirebaseConfig;
      if (parsed.dbUrl?.startsWith('https://')) {
        return { dbUrl: parsed.dbUrl.replace(/\/+$/, '') };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { dbUrl: DEFAULT_FIREBASE_DB_URL };
}

export function saveFirebaseConfig(dbUrl: string): boolean {
  const clean = dbUrl.trim().replace(/\/+$/, '');
  if (!clean) {
    try {
      localStorage.removeItem(CUSTOM_FB_KEY);
    } catch {
      // ignore
    }
    pvpState.lastSyncedAt = 0;
    return true;
  }
  if (!clean.startsWith('https://') || (!clean.includes('firebaseio.com') && !clean.includes('firebasedatabase.app'))) {
    return false;
  }
  try {
    localStorage.setItem(CUSTOM_FB_KEY, JSON.stringify({ dbUrl: clean }));
  } catch {
    return false;
  }
  pvpState.lastSyncedAt = 0;
  return true;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) return { url: envUrl.replace(/\/+$/, ''), anonKey: envKey };

  try {
    const raw = localStorage.getItem(CUSTOM_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SupabaseConfig;
      if (parsed.url?.startsWith('https://') && parsed.anonKey?.length > 16) {
        return { url: parsed.url.replace(/\/+$/, ''), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveSupabaseConfig(url: string, anonKey: string): boolean {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  if (!cleanUrl && !cleanKey) {
    try {
      localStorage.removeItem(CUSTOM_CFG_KEY);
    } catch {
      // ignore
    }
    pvpState.mode = 'local';
    pvpState.lastSyncedAt = 0;
    return true;
  }
  if (!cleanUrl.startsWith('https://') || cleanKey.length < 16) return false;
  try {
    localStorage.setItem(CUSTOM_CFG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
  } catch {
    return false;
  }
  pvpState.lastSyncedAt = 0;
  return true;
}

/** Names come from other players and end up in HTML: keep them plain and short. */
export function cleanName(n: string): string {
  return String(n).replace(/[<>&"'`\\]/g, '').trim().slice(0, 14) || 'Hero';
}
/** A profile written by somebody else's device: nothing in it may be anything but plain data. */
export function cleanProfile(p: PvpHeroProfile, id: string): PvpHeroProfile | null {
  if (!p || typeof p !== 'object' || !p.name || !/^[\w-]{3,40}$/.test(id) || !p.stats) return null;
  const n = (v: unknown): number => (typeof v === 'number' && isFinite(v) ? v : 0), s = p.stats;
  const first = CLASSES[p.classId]?.starter, q = p.look ?? { head: p.equipped?.head ?? first?.head, weapon: p.equipped?.weapon ?? first?.weapon, plus: 0 }; // heroes saved before PATCH 261 have no look
  const look = cleanGear(q.head, q.weapon, q.plus);
  look.weapon ||= first?.weapon; // nobody walks about with empty hands
  return { ...p, id, look, name: cleanName(p.name), level: Math.max(1, n(p.level)), rating: n(p.rating), wins: n(p.wins), losses: n(p.losses), starsTotal: n(p.starsTotal), powerScore: n(p.powerScore), deckPower: n(p.deckPower),
    stats: { maxHp: n(s.maxHp), atk: n(s.atk), def: n(s.def), mag: n(s.mag), crit: n(s.crit), spd: n(s.spd) },
    deckLevels: Object.fromEntries(Object.entries(p.deckLevels || {}).map(([k, v]) => [k, n(v)])), evo: fixEvolved(p.evo), isBot: false };
}
/** One hero's card, read when somebody taps them (the village no longer downloads everyone's). */
export async function fetchProfile(id: string): Promise<PvpHeroProfile | null> {
  const old = pvpState.profiles.find(p => p.id === id) || null, fb = getFirebaseConfig();
  if (!fb) return old;
  try {
    const res = await fetch(`${fb.dbUrl}/pvp_profiles/${encodeURIComponent(id)}.json`);
    const p = res.ok ? cleanProfile(await res.json(), id) : null;
    if (p) pvpState.profiles = [...pvpState.profiles.filter(x => x.id !== id), p];
    return p || old;
  } catch { return old; }
}

/**
 * Hero cards for the avatars that walk the Wilds (PATCH 266): the newest 60 heroes, read once every ten minutes. Offline, or with
 * nobody new, whoever this device already knows.
 */
let roamers: { t: number; list: PvpHeroProfile[] } | null = null;
export async function fetchRoamers(): Promise<PvpHeroProfile[]> {
  if (roamers && Date.now() - roamers.t < 600_000) return roamers.list;
  const fb = getFirebaseConfig(), known = pvpState.profiles.length > 1 ? pvpState.profiles : loadLocalProfiles();
  let all: PvpHeroProfile[] | null = Date.now() - pvpState.lastSyncedAt < 600_000 && pvpState.profiles.length > 1 ? pvpState.profiles : null;
  try {
    const res = !all && fb ? await fetch(`${fb.dbUrl}/pvp_profiles.json?orderBy=${encodeURIComponent('"$key"')}&limitToLast=60`) : null;
    const data = res?.ok ? await res.json() as Record<string, PvpHeroProfile> | null : null;
    if (data) all = Object.entries(data).map(([k, v]) => cleanProfile(v, k)).filter((p): p is PvpHeroProfile => !!p);
  } catch { /* no network: the known ones walk */ }
  const friends = new Set(save.friends || []);
  const list = (all ?? known).filter(p => p.id && p.classId in CLASSES && p.stats?.maxHp > 0 && !p.id.startsWith('BOT-') && (friends.has(p.id) || !isStaleProfile(p)));
  if (all) roamers = { t: Date.now(), list };
  return list;
}

function loadLocalProfiles(): PvpHeroProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_HOF_KEY);
    if (raw) {
      const list = JSON.parse(raw) as PvpHeroProfile[];
      if (Array.isArray(list)) return list.map(p => cleanProfile(p, String(p?.id))).filter((p): p is PvpHeroProfile => !!p);
    }
  } catch {
    // ignore
  }
  return [];
}

function persistLocalProfiles(list: PvpHeroProfile[]): void {
  try {
    localStorage.setItem(LOCAL_HOF_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

const STALE_MS = 30 * 24 * 3600 * 1000;
function isStaleProfile(p: PvpHeroProfile): boolean {
  const t = Date.parse(p.updatedAt || '');
  return Number.isFinite(t) ? Date.now() - t > STALE_MS : false;
}

function mergeAndSortHallOfFame(remoteOrLocal: PvpHeroProfile[], me: PvpHeroProfile): PvpHeroProfile[] {
  const map = new Map<string, PvpHeroProfile>();
  // PATCH 78 (user): no mock-up AI rivals any more — only real players' heroes are listed.
  const friends = new Set(save.friends || []);
  for (const p of remoteOrLocal) {
    if (!p || !p.id || !p.name) continue;
    if (p.isBot || p.id.startsWith('BOT-')) continue;
    // PATCH 68: avatars whose owner has not played for 30+ days are hidden (village, Hall of Fame,
    // matchmaking). Friends always stay. The data stays in Firebase; it comes back once they play.
    if (!p.isBot && !friends.has(p.id) && isStaleProfile(p)) continue;
    map.set(p.id, p);
  }
  map.set(me.id, me);
  return Array.from(map.values()).sort((a, b) => b.rating - a.rating || b.powerScore - a.powerScore);
}

/**
 * Fetches Hall of Fame ONLY when needed (on-change, stale > 90s, or forced manual refresh).
 * Zero continuous polling — saves quota & server bandwidth!
 */
export async function syncHallOfFame(force = false, isManual = false): Promise<PvpHeroProfile[]> {
  const now = Date.now();
  if (isManual && now - lastManualRefreshAt < MANUAL_COOLDOWN_MS) {
    return pvpState.profiles;
  }
  if (!force && pvpState.profiles.length > 0 && now - pvpState.lastSyncedAt < CACHE_TTL_MS) {
    // Always keep local player's own card fresh in memory without hitting network
    const me = buildLocalPlayerProfile();
    pvpState.profiles = mergeAndSortHallOfFame(pvpState.profiles, me);
    return pvpState.profiles;
  }

  if (isManual) lastManualRefreshAt = now;
  pvpState.isSyncing = true;
  pvpState.lastError = null;
  const me = buildLocalPlayerProfile();
  const fb = getFirebaseConfig();

  if (fb) {
    try {
      const res = await fetch(`${fb.dbUrl}/pvp_profiles.json`);
      if (!res.ok) throw new Error(`Firebase HTTP ${res.status}`);
      const data = (await res.json()) as Record<string, PvpHeroProfile> | null;
      const remoteProfiles: PvpHeroProfile[] = data
        ? Object.entries(data)
            .map(([k, v]) => cleanProfile(v, k))
            .filter((p): p is PvpHeroProfile => !!p)
        : [];
      pvpState.mode = 'firebase';
      pvpState.profiles = mergeAndSortHallOfFame(remoteProfiles, me);
      pvpState.lastSyncedAt = Date.now();
      pvpState.isSyncing = false;
      persistLocalProfiles(pvpState.profiles);
      return pvpState.profiles;
    } catch (err) {
      pvpState.lastError = err instanceof Error ? err.message : 'Could not connect to Firebase';
    }
  }

  const cfg = getSupabaseConfig();
  if (cfg) {
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/pvp_profiles?select=*&order=rating.desc,power_score.desc&limit=50`,
        {
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${cfg.anonKey}`
          }
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = (await res.json()) as Array<{
        id: string;
        name: string;
        rating: number;
        power_score: number;
        wins: number;
        losses: number;
        stars_total: number;
        profile_json: PvpHeroProfile;
        updated_at: string;
      }>;
      const remoteProfiles: PvpHeroProfile[] = rows
        .filter(r => r.profile_json && r.id)
        .map(r => ({
          ...r.profile_json,
          id: r.id,
          name: r.name || r.profile_json.name,
          rating: r.rating ?? r.profile_json.rating,
          powerScore: r.power_score ?? r.profile_json.powerScore,
          wins: r.wins ?? r.profile_json.wins,
          losses: r.losses ?? r.profile_json.losses,
          starsTotal: r.stars_total ?? r.profile_json.starsTotal,
          isBot: false,
          updatedAt: r.updated_at || r.profile_json.updatedAt
        }));
      pvpState.mode = 'supabase';
      pvpState.profiles = mergeAndSortHallOfFame(remoteProfiles, me);
      pvpState.lastSyncedAt = Date.now();
      pvpState.isSyncing = false;
      persistLocalProfiles(pvpState.profiles);
      return pvpState.profiles;
    } catch (err) {
      pvpState.mode = 'local';
      pvpState.lastError = err instanceof Error ? err.message : 'Could not connect to the server';
    }
  }

  // Fallback to local Hall of Fame + Server Rivals
  const local = loadLocalProfiles();
  pvpState.mode = 'local';
  pvpState.profiles = mergeAndSortHallOfFame(local, me);
  pvpState.lastSyncedAt = Date.now();
  pvpState.isSyncing = false;
  persistLocalProfiles(pvpState.profiles);
  return pvpState.profiles;
}

/**
 * Uploads the player's latest Hero Defense Snapshot to Firebase or Supabase (if connected)
 * and updates the cached Hall of Fame immediately.
 */
let lastAutoPublish = 0;
/**
 * Village presence (PATCH 47): players used to appear in other players' villages only after
 * pressing UPLOAD on the PvP page. Now the hero's card is published automatically while in the village
 * (at most every 5 min). Who walks around is online/world.ts (PATCH 212: real players only).
 */
export function autoVillagePresence(): void {
  if (dev.sandbox) return;
  const now = Date.now();
  if (now - lastAutoPublish > 5 * 60_000) {
    lastAutoPublish = now;
    void publishMyDefenseProfile();
  }
}

export async function publishMyDefenseProfile(): Promise<{ ok: boolean; online: boolean; error?: string }> {
  const me = buildLocalPlayerProfile();
  const fb = getFirebaseConfig();
  const cfg = getSupabaseConfig();
  let onlineOk = false;
  let errMsg: string | undefined;

  if (fb) {
    try {
      const res = await fetch(`${fb.dbUrl}/pvp_profiles/${encodeURIComponent(me.id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(me)
      });
      if (!res.ok) throw new Error(`Firebase HTTP ${res.status}`);
      onlineOk = true;
      pvpState.mode = 'firebase';
    } catch (err) {
      errMsg = err instanceof Error ? err.message : 'Firebase upload failed';
      pvpState.lastError = errMsg;
    }
  } else if (cfg) {
    try {
      const res = await fetch(`${cfg.url}/rest/v1/pvp_profiles`, {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          id: me.id,
          name: me.name,
          rating: me.rating,
          power_score: me.powerScore,
          wins: me.wins,
          losses: me.losses,
          stars_total: me.starsTotal,
          profile_json: me,
          updated_at: me.updatedAt
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onlineOk = true;
      pvpState.mode = 'supabase';
    } catch (err) {
      errMsg = err instanceof Error ? err.message : 'Upload failed';
      pvpState.lastError = errMsg;
    }
  }

  pvpState.profiles = mergeAndSortHallOfFame(pvpState.profiles.length ? pvpState.profiles : loadLocalProfiles(), me);
  pvpState.lastSyncedAt = Date.now();
  persistLocalProfiles(pvpState.profiles);
  return { ok: true, online: onlineOk, error: errMsg };
}

/**
 * Records PvP match outcome, updates ELO rating & win/loss stats, and pushes on-change update to server!
 */
export function recordPvpMatchResult(
  opponent: PvpHeroProfile,
  didWin: boolean
): { oldRating: number; newRating: number; delta: number; streak: number } {
  const oldRating = typeof save.pvpRating === 'number' ? save.pvpRating : 1000;
  const delta = calcEloDelta(oldRating, opponent.rating, didWin);
  const newRating = Math.max(800, oldRating + delta);

  save.pvpRating = newRating;
  if (didWin) {
    save.pvpWins = (save.pvpWins || 0) + 1;
    save.pvpStreak = (save.pvpStreak || 0) + 1;
  } else {
    save.pvpLosses = (save.pvpLosses || 0) + 1;
    save.pvpStreak = 0;
  }
  persistSave();

  // Fire-and-forget on-change upload to server + refresh local Hall of Fame!
  void publishMyDefenseProfile().then(() => syncHallOfFame(true));

  return { oldRating, newRating, delta, streak: save.pvpStreak || 0 };
}

/**
 * Picks up to 3 balanced opponents around the player's current ELO rating (Easy / Fair / Rival).
 */
export function pickMatchmakingOpponents(list: PvpHeroProfile[], myId: string, myRating: number): PvpHeroProfile[] {
  const others = list.filter(p => p.id !== myId);
  if (others.length <= 3) return others;

  const sortedByDiff = [...others].sort((a, b) => Math.abs(a.rating - myRating) - Math.abs(b.rating - myRating));
  const lower = others.filter(p => p.rating <= myRating).sort((a, b) => b.rating - a.rating);
  const higher = others.filter(p => p.rating > myRating).sort((a, b) => a.rating - b.rating);

  const picks: PvpHeroProfile[] = [];
  const add = (p?: PvpHeroProfile) => {
    if (p && !picks.some(x => x.id === p.id)) picks.push(p);
  };

  add(lower[0]); // Slightly easier / equal
  add(higher[0]); // Fair challenger
  add(higher[Math.min(2, higher.length - 1)] || sortedByDiff[2]); // Strong rival

  for (const p of sortedByDiff) {
    if (picks.length >= 3) break;
    add(p);
  }
  return picks.sort((a, b) => a.rating - b.rating);
}

/**
 * Remove a deleted hero's online avatar (PATCH 95). Needs the /pvp_profiles write rule to allow deletes
 * (".write": true); with the older "newData.exists()" rule this fails quietly and the avatar ages out
 * after 30 days (mergeAndSortHallOfFame). Also drops it from the local cache.
 */
export async function deleteMyOnlineAvatar(pvpId: string): Promise<void> {
  const fb = getFirebaseConfig();
  if (fb) {
    try { await fetch(`${fb.dbUrl}/pvp_profiles/${encodeURIComponent(pvpId)}.json`, { method: 'DELETE' }); } catch { /* offline */ }
  }
}
