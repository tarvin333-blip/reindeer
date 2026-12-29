/**
 * REAL PLAYERS, LIVE (PATCH 212). Everyone in the same place sees each other walk: the village is one place,
 * every Wilds zone is one place (heroes meet when they explore the same map = same seed and difficulty).
 * Each place is a node /duels/{AREA} = { heroId: Rec } (4-character keys that duel codes can never have, so the
 * rule that already allows /duels covers it).
 *
 * Data diet (user rule): nobody streams positions. A hero sends a tiny note only when they start, stop or turn,
 * and only while somebody else is there to see it; the others keep them walking in that direction. A heartbeat every BEAT_MS
 * says "still here"; silent for GONE_MS = gone. Leaving, hiding the tab or closing it removes the hero.
 */
import { dev } from '../state/saveStore';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { cleanName, getFirebaseConfig } from './pvpService';
import { cleanGear, gearKey, type GearLook } from '../graphics/gearLook';

export interface Me {
  id: string; name: string; classId: ClassId; level: number;
  x: number; y: number; walking: boolean;
  /** Which map this is (0 = the village). */
  seed: number; mode: string;
  pk: boolean; busy: boolean;
  /** hat, weapon and its enhance level, so the others see them (PATCH 261) */
  gear?: GearLook;
}
export interface Walker extends Omit<Me, 'walking'> {
  vx: number; vy: number; movedAt: number; seen: number;
  /** eased screen position */
  sx: number; sy: number; face: number; walking: boolean;
  met?: boolean;
}
/** `raid` = a friendly invitation to a boss raid (village), otherwise a PK attack (Wilds). */
export interface Challenge { from: string; name: string; code: string; raid?: boolean }

type Rec = { n: string; c: string; l: number; x: number; y: number; vx?: number; vy?: number; s?: number; m?: string; pk?: number; b?: number; h?: string; w?: string; e?: number; at?: number | object; ch?: { f: string; n: string; c: string; t: number; r?: number } };

export const VILLAGE = 'VI00';
export const wildsArea = (zone: number): string => 'WI' + String(zone).padStart(2, '0');

const BEAT_MS = 25_000, GONE_MS = 62_000, SWEEP_MS = 5 * 60_000;
const KEY = 'xmas_show_online_v1';
const others = new Map<string, Walker>();
let area = '', wanted = '', me: Me | null = null, placedAt = 0;
let es: EventSource | null = null, clock = 0, joining = false, retryAt = 0, revision = 0;
let sent = { x: 0, y: 0, vx: 0, vy: 0, at: 0, flags: '' }, beatAt = 0, hadAudience = false;
let last = { x: 0, y: 0, t: 0 }, vel = { x: 0, y: 0 };
let onChallenge: ((c: Challenge) => void) | null = null;

/** Off in the DEV sandbox: a made-up hero never meets real players, and neither does the bot. */
export function onlineOn(): boolean { if (dev.sandbox || dev.bot) return false; try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } }
export function setOnline(on: boolean): void {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ }
  if (!on) leaveWorld();
}
export function registerChallenge(fn: (c: Challenge) => void): void { onChallenge = fn; }
let onInvite: ((c: Challenge) => void) | null = null;
export function registerInvite(fn: (c: Challenge) => void): void { onInvite = fn; }
/** Is this hero standing in the same place as I am right now? */
export const isHere = (id: string): boolean => isLive() && others.has(id);
/** Connected to the place we stand in? */
export const isLive = (): boolean => !!es && area === wanted;

const root = (): string | null => { const b = getFirebaseConfig()?.dbUrl; return b ? b.replace(/\/+$/, '') + '/duels/' : null; };
const serverNow = (): number => Date.now() + clock;
const num = (v: unknown, d = 0): number => (typeof v === 'number' && isFinite(v) ? v : d);
const okId = (id: string): boolean => /^[\w-]{3,40}$/.test(id);
const flags = (m: Me): string => `${m.seed}|${m.mode}|${m.pk ? 1 : 0}|${m.busy ? 1 : 0}|${gearKey(m.gear ?? null)}|${m.gear?.plus || 0}`;
const worn = (m: Me): Partial<Rec> => ({ h: m.gear?.head || '', w: m.gear?.weapon || '', e: m.gear?.plus || 0 });

function send(method: string, path: string, body?: unknown, quiet = true): Promise<Response | null> {
  const r = root();
  if (!r) return Promise.resolve(null);
  return fetch(`${r}${path}.json${quiet ? '?print=silent' : ''}`, { method, keepalive: true, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
}
function record(m: Me): Rec {
  return { n: m.name, c: m.classId, l: m.level, x: Math.round(m.x), y: Math.round(m.y), vx: Math.round(vel.x), vy: Math.round(vel.y), s: m.seed, m: m.mode, pk: m.pk ? 1 : 0, b: m.busy ? 1 : 0, ...worn(m), at: { '.sv': 'timestamp' } };
}
function noteSent(m: Me): void { sent = { x: m.x, y: m.y, vx: vel.x, vy: vel.y, at: performance.now(), flags: flags(m) }; }

function take(id: string, r: Partial<Rec> | null, fromSnapshot = false): void {
  if (!okId(id) || id === me?.id) return;
  if (!r) { others.delete(id); return; }
  const now = performance.now();
  let w = others.get(id);
  if (!w) {
    if (typeof r.n !== 'string' || typeof r.c !== 'string' || !(r.c in CLASSES)) return;
    w = { id, name: cleanName(r.n), classId: r.c as ClassId, level: 1, x: num(r.x), y: num(r.y), vx: 0, vy: 0, movedAt: now, seen: now, sx: num(r.x), sy: num(r.y), face: 1, walking: false, seed: 0, mode: '', pk: false, busy: false };
    others.set(id, w);
  }
  if (typeof r.n === 'string') w.name = cleanName(r.n);
  if (typeof r.c === 'string' && r.c in CLASSES) w.classId = r.c as ClassId;
  if (r.l !== undefined) w.level = Math.max(1, Math.min(999, Math.round(num(r.l, 1))));
  if (r.s !== undefined) w.seed = num(r.s);
  if (r.m !== undefined) w.mode = String(r.m);
  if (r.pk !== undefined) w.pk = !!r.pk;
  if (r.b !== undefined) w.busy = !!r.b;
  if (r.h !== undefined || r.w !== undefined || r.e !== undefined) w.gear = cleanGear(r.h ?? w.gear?.head, r.w ?? w.gear?.weapon, r.e ?? w.gear?.plus);
  if (r.x !== undefined || r.y !== undefined) {
    w.x = num(r.x, w.x); w.y = num(r.y, w.y);
    w.vx = Math.max(-120, Math.min(120, num(r.vx))); w.vy = Math.max(-120, Math.min(120, num(r.vy)));
    w.movedAt = now;
    if (Math.hypot(w.x - w.sx, w.y - w.sy) > 90) { w.sx = w.x; w.sy = w.y; } // warped
  }
  w.seen = fromSnapshot && typeof r.at === 'number' ? now - Math.max(0, serverNow() - r.at) : now;
  if (fromSnapshot && typeof r.at === 'number' && serverNow() - r.at > SWEEP_MS) void send('DELETE', `${area}/${id}`); // someone whose phone died
}

function heard(e: MessageEvent, patch: boolean): void {
  let p: { path: string; data: unknown };
  try { p = JSON.parse(e.data); } catch { return; }
  const [id, field] = p.path.split('/').filter(Boolean);
  if (!id) {
    const all = (p.data || {}) as Record<string, Rec | null>;
    if (!patch) others.clear();
    for (const [k, r] of Object.entries(all)) take(k, r, true);
    return;
  }
  if (id === me?.id) {
    const ch = (field === 'ch' ? p.data : (p.data as Rec | null)?.ch) as Rec['ch'] | undefined;
    if (ch && okId(String(ch.f)) && /^[A-Z0-9]{4}$/.test(String(ch.c))) (ch.r === 1 ? onInvite : onChallenge)?.({ from: ch.f, name: cleanName(String(ch.n)), code: ch.c, raid: ch.r === 1 });
    return;
  }
  take(id, field ? { [field]: p.data } as Partial<Rec> : p.data as Partial<Rec> | null);
}

async function join(): Promise<void> {
  const r = root();
  if (!r || !me || joining || performance.now() < retryAt) return;
  joining = true;
  const to = wanted, rev = ++revision;
  noteSent(me); beatAt = performance.now();
  const res = await send('PUT', `${to}/${me.id}`, record(me), false);
  const back = res?.ok ? await res.json().catch(() => null) as Rec | null : null;
  joining = false;
  if (rev !== revision || to !== wanted) { if (back) void send('DELETE', `${to}/${me.id}`); return; }
  if (!back) { retryAt = performance.now() + 30_000; return; }
  if (typeof back.at === 'number') clock = back.at - Date.now();
  area = to;
  es = new EventSource(`${r}${to}.json`);
  es.addEventListener('put', e => heard(e as MessageEvent, false));
  es.addEventListener('patch', e => heard(e as MessageEvent, true));
  es.addEventListener('cancel', () => { leaveWorld(); retryAt = performance.now() + 60_000; });
}

export function leaveWorld(): void {
  revision++;
  es?.close();
  es = null;
  if (area && me) void send('DELETE', `${area}/${me.id}`);
  area = wanted = '';
  others.clear();
  hadAudience = false;
}

/** The scene on screen calls this every frame with where the hero stands. */
export function placeMe(where: string, m: Me): void {
  if (!onlineOn() || document.hidden) return;
  const now = performance.now(), dt = (now - last.t) / 1000;
  if (me && where === wanted && dt > 0.01 && dt < 0.5) {
    const raw = { x: (m.x - last.x) / dt, y: (m.y - last.y) / dt }, k = Math.min(1, dt * 12);
    vel = m.walking ? { x: vel.x + (raw.x - vel.x) * k, y: vel.y + (raw.y - vel.y) * k } : { x: 0, y: 0 };
  } else vel = { x: 0, y: 0 };
  last = { x: m.x, y: m.y, t: now };
  if (where !== wanted || (me && me.id !== m.id)) { leaveWorld(); wanted = where; retryAt = 0; }
  me = m;
  placedAt = now;
  if (!es) { void join(); return; }
  tell(now);
}

function tell(now: number): void {
  if (!me || !es) return;
  const seen = company().length > 0, gap = now - sent.at;
  if (now - beatAt > BEAT_MS) { beatAt = now; noteSent(me); void send('PUT', `${area}/${me.id}`, record(me)); }
  else if (flags(me) !== sent.flags) { noteSent(me); void send('PATCH', `${area}/${me.id}`, { x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(vel.x), vy: Math.round(vel.y), s: me.seed, m: me.mode, pk: me.pk ? 1 : 0, b: me.busy ? 1 : 0, ...worn(me) }); }
  else if (seen && gap > 350) {
    const sp = Math.hypot(vel.x, vel.y), was = Math.hypot(sent.vx, sent.vy);
    const turned = sp > 8 && was > 8 && (vel.x * sent.vx + vel.y * sent.vy) / (sp * was) < 0.92;
    const ex = sent.x + sent.vx * gap / 1000, ey = sent.y + sent.vy * gap / 1000;
    const off = Math.hypot(me.x - ex, me.y - ey); // how wrong the others' picture of us is by now
    if (!hadAudience || (sp > 8) !== (was > 8) || (turned && off > 3) || off > 14 || (sp > 8 && gap > 1900)) {
      noteSent(me);
      void send('PATCH', `${area}/${me.id}`, { x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(vel.x), vy: Math.round(vel.y) });
    }
  }
  hadAudience = seen;
}

/** Everyone on the same map as me, alive on the wire. */
export function company(): Walker[] {
  const now = performance.now(), out: Walker[] = [];
  if (area !== wanted) return out;
  for (const w of others.values()) {
    if (now - w.seen > GONE_MS) { others.delete(w.id); continue; }
    if (me && w.seed === me.seed && w.mode === me.mode) out.push(w);
  }
  return out;
}
/** Heroes in this zone who are exploring a different map. */
export function elsewhere(): number { const here = company().length; return others.size - here; }

/** Walk everyone on: they keep going the way they last said for up to 2 s, eased so corrections never jump. */
export function walkOthers(dt: number): Walker[] {
  const now = performance.now(), list = company();
  for (const w of list) {
    const t = Math.min(2, (now - w.movedAt) / 1000), tx = w.x + w.vx * t, ty = w.y + w.vy * t;
    const dx = tx - w.sx, dy = ty - w.sy, k = 1 - Math.exp(-dt * 7);
    w.sx += dx * k; w.sy += dy * k;
    w.walking = (Math.hypot(w.vx, w.vy) > 6 && t < 2) || Math.hypot(dx, dy) > 3;
    const fx = Math.abs(w.vx) > 6 ? w.vx : Math.abs(dx) > 2 ? dx : 0;
    if (fx) w.face = fx < 0 ? -1 : 1;
  }
  return list;
}

/** Knock on a hero's door with a room code: PK in the Wilds, or an invitation to a raid. */
export async function challenge(id: string, code: string, raid = false): Promise<boolean> {
  if (!me || !es) return false;
  const res = await send('PATCH', `${area}/${id}`, { ch: { f: me.id, n: me.name, c: code, t: Date.now(), ...(raid ? { r: 1 } : {}) } });
  return !!res?.ok;
}

/** Who is out in a zone right now (read once, cached 10 s): for the World Map and for joining their map. */
export interface Visit { name: string; seed: number; mode: string }
const peeked = new Map<string, { t: number; list: Visit[] }>();
export async function peekZone(zone: number, myId: string): Promise<Visit[]> {
  const a = wildsArea(zone), hit = peeked.get(a);
  if (!onlineOn()) return [];
  if (hit && performance.now() - hit.t < 10_000) return hit.list;
  const r = root(), stop = new AbortController(), timer = window.setTimeout(() => stop.abort(), 1500);
  try {
    const res = r ? await fetch(`${r}${a}.json`, { signal: stop.signal }) : null;
    const all = res?.ok ? (await res.json()) as Record<string, Rec> | null : null;
    const list = Object.entries(all || {}).filter(([id, v]) => id !== myId && okId(id) && v && typeof v.n === 'string' && typeof v.at === 'number' && serverNow() - v.at < GONE_MS && num(v.s) > 0)
      .map(([, v]) => ({ name: cleanName(v.n), seed: num(v.s), mode: String(v.m || 'normal') }));
    peeked.set(a, { t: performance.now(), list });
    return list;
  } catch { return []; } finally { window.clearTimeout(timer); }
}

export function initWorld(): void {
  document.addEventListener('visibilitychange', () => { if (document.hidden) leaveWorld(); });
  window.addEventListener('pagehide', leaveWorld);
  window.setInterval(() => {
    const now = performance.now();
    if (!area || !me || now - placedAt < 1500) return;
    // no scene is reporting: a fight or an open drawer keeps your place (shown as busy), any other screen leaves it
    if (['battleScreen', 'loadingScreen', 'lobbyScreen', 'raidScreen', 'exploreScreen'].some(id => { const el = document.getElementById(id); return el && getComputedStyle(el).display !== 'none'; })) {
      vel = { x: 0, y: 0 };
      me = { ...me, busy: true, walking: false };
      tell(now);
    } else leaveWorld();
  }, 1000);
}
