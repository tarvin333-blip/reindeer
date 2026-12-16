/**
 * LIVE FRIEND DUEL transport (PATCH 65).
 * A room lives at Firebase RTDB `/duels/{CODE}` = { host, guest, created, ev: { pushId: DuelMsg } }.
 * Both players listen with the REST streaming API (EventSource) and POST events into `ev`.
 * Each player runs their OWN board; only damage / status / HP reports travel (tiny packets).
 * No auth / anti-cheat yet (user: later). Needs Firebase rules: "duels": { ".read": true, ".write": true }.
 *
 * Test transport: localStorage `xmas_duel_local_v1` = '1' swaps Firebase for a BroadcastChannel
 * (two tabs of the same browser), so the duel logic can be tested without the network.
 */
import { getFirebaseConfig } from './pvpService';
import type { PvpHeroProfile } from './pvpTypes';

export type DuelRole = 'host' | 'guest';
export interface DuelMsg {
  k: 'hit' | 'st' | 'frz' | 'dead' | 'quit' | 'go';
  from: DuelRole;
  [key: string]: unknown;
}
export interface DuelHandlers {
  onOpponent: (p: PvpHeroProfile) => void;
  onMsg: (m: DuelMsg) => void;
  onError: (msg: string) => void;
}
export interface DuelLink {
  code: string;
  role: DuelRole;
  send: (m: Omit<DuelMsg, 'from'>) => void;
  close: (removeRoom?: boolean) => void;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 15 * 60 * 1000;

export function newRoomCode(): string {
  let s = QUEUE_KEY;
  while (s === QUEUE_KEY) {
    s = '';
    for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return s;
}

/* ---------------- Random matchmaking (PATCH 75) ----------------
 * One queue slot at /duels/QUEU (4 chars, so the existing /duels/$code rule covers it):
 * { code, id, at }. A searcher joins the waiting room if it is fresh, else hosts a room and posts it there.
 * The host refreshes `at` while it waits; a slot older than QUEUE_STALE_MS is ignored. */
const QUEUE_KEY = 'QUEU';
const QUEUE_STALE_MS = 40 * 1000;
interface QueueSlot { code: string; id: string; at: number }

async function readQueue(): Promise<QueueSlot | null> {
  if (useLocalTransport()) {
    try { return JSON.parse(localStorage.getItem('xmas_duel_queue') || 'null'); } catch { return null; }
  }
  const base = dbBase();
  if (!base) return null;
  const res = await fetch(`${base}/duels/${QUEUE_KEY}.json`);
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Firebase rules block /duels.' : `Server error ${res.status}`);
  return (await res.json()) as QueueSlot | null;
}
async function writeQueue(slot: QueueSlot | null): Promise<void> {
  if (useLocalTransport()) {
    if (slot) localStorage.setItem('xmas_duel_queue', JSON.stringify(slot));
    else localStorage.removeItem('xmas_duel_queue');
    return;
  }
  const base = dbBase();
  if (!base) return;
  await fetch(`${base}/duels/${QUEUE_KEY}.json`, slot
    ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(slot) }
    : { method: 'DELETE' }).catch(() => undefined);
}

/** Post my room in the queue (also used to refresh it while waiting). */
export async function postToQueue(code: string, myId: string): Promise<void> {
  await writeQueue({ code, id: myId, at: Date.now() });
}
/** Remove the queue slot if it still points at my room. */
export async function clearQueueIfMine(code: string): Promise<void> {
  try {
    const q = await readQueue();
    if (q && q.code === code) await writeQueue(null);
  } catch { /* ignore */ }
}

/** Find a random opponent: join a waiting room, or host one and wait in the queue. */
export async function findRandomDuel(me: PvpHeroProfile, h: DuelHandlers): Promise<{ link: DuelLink; hosting: boolean }> {
  const q = await readQueue();
  if (q && q.id !== me.id && Date.now() - q.at < QUEUE_STALE_MS) {
    try {
      const link = await joinDuelRoom(q.code, me, h);
      await writeQueue(null); // the slot is taken
      return { link, hosting: false };
    } catch { /* room vanished or full: host instead */ }
  }
  const link = await createDuelRoom(me, h);
  await postToQueue(link.code, me.id);
  return { link, hosting: true };
}
export function cleanRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
}

function useLocalTransport(): boolean {
  try { return localStorage.getItem('xmas_duel_local_v1') === '1'; } catch { return false; }
}

/* ---------------- Local (BroadcastChannel) transport, for tests ---------------- */
function openLocal(role: DuelRole, code: string, me: PvpHeroProfile, h: DuelHandlers): DuelLink {
  const ch = new BroadcastChannel('xmas_duel_' + code);
  let gotOpp = false;
  ch.onmessage = e => {
    const d = e.data as { t: string; p?: PvpHeroProfile; m?: DuelMsg };
    if (d.t === 'join' && role === 'host' && d.p && !gotOpp) {
      gotOpp = true;
      ch.postMessage({ t: 'host', p: me });
      h.onOpponent(d.p);
    } else if (d.t === 'host' && role === 'guest' && d.p && !gotOpp) {
      gotOpp = true;
      h.onOpponent(d.p);
    } else if (d.t === 'ev' && d.m && d.m.from !== role) {
      h.onMsg(d.m);
    }
  };
  if (role === 'guest') ch.postMessage({ t: 'join', p: me });
  return {
    code, role,
    send: m => ch.postMessage({ t: 'ev', m: { ...m, from: role } }),
    close: () => ch.close()
  };
}

/* ---------------- Firebase REST streaming transport ---------------- */
function dbBase(): string | null {
  const cfg = getFirebaseConfig();
  return cfg ? cfg.dbUrl.replace(/\/+$/, '') : null;
}

function openFirebase(role: DuelRole, code: string, me: PvpHeroProfile, h: DuelHandlers, joinedAt: number): DuelLink {
  const base = dbBase()!;
  const roomUrl = `${base}/duels/${code}`;
  const seen = new Set<string>();
  let gotOpp = false;
  let closed = false;
  const oppKey = role === 'host' ? 'guest' : 'host';

  const handleEv = (id: string, m: DuelMsg | null) => {
    if (!m || seen.has(id)) return;
    seen.add(id);
    if (m.from === role) return;
    if (typeof m.at === 'number' && m.at < joinedAt - 5000) return; // stale event from an older match in this room
    h.onMsg(m);
  };
  const handleOpp = (p: PvpHeroProfile | null | undefined) => {
    if (!p || gotOpp) return;
    gotOpp = true;
    h.onOpponent(p);
  };

  const es = new EventSource(`${roomUrl}.json`);
  const onData = (e: MessageEvent) => {
    let payload: { path: string; data: unknown };
    try { payload = JSON.parse(e.data); } catch { return; }
    const { path, data } = payload;
    if (path === '/') {
      const room = data as { host?: PvpHeroProfile; guest?: PvpHeroProfile; ev?: Record<string, DuelMsg> } | null;
      if (!room) return;
      handleOpp(room[oppKey]);
      if (room.ev) for (const [id, m] of Object.entries(room.ev)) handleEv(id, m);
    } else if (path === '/' + oppKey) {
      handleOpp(data as PvpHeroProfile);
    } else if (path === '/ev') {
      const evs = data as Record<string, DuelMsg> | null;
      if (evs) for (const [id, m] of Object.entries(evs)) handleEv(id, m);
    } else if (path.startsWith('/ev/')) {
      handleEv(path.slice(4), data as DuelMsg);
    }
  };
  es.addEventListener('put', onData as EventListener);
  es.addEventListener('patch', onData as EventListener);
  es.addEventListener('cancel', () => h.onError('The server refused the duel room (check Firebase rules for /duels).'));
  es.onerror = () => { if (!closed && es.readyState === EventSource.CLOSED) h.onError('Lost connection to the duel server.'); };

  return {
    code, role,
    send: m => {
      if (closed) return;
      void fetch(`${roomUrl}/ev.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...m, from: role, at: Date.now() })
      }).catch(() => undefined);
    },
    close: (removeRoom = false) => {
      closed = true;
      es.close();
      if (removeRoom) void fetch(`${roomUrl}.json`, { method: 'DELETE' }).catch(() => undefined);
    }
  };
}

/** Host: reserve a free code, write the room, and wait for a guest. */
export async function createDuelRoom(me: PvpHeroProfile, h: DuelHandlers): Promise<DuelLink> {
  if (useLocalTransport()) return openLocal('host', newRoomCode(), me, h);
  const base = dbBase();
  if (!base) throw new Error('Online server is not configured.');
  for (let tries = 0; tries < 5; tries++) {
    const code = newRoomCode();
    const res = await fetch(`${base}/duels/${code}.json`);
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Firebase rules block /duels.' : `Server error ${res.status}`);
    const cur = (await res.json()) as { created?: number } | null;
    if (cur && typeof cur.created === 'number' && Date.now() - cur.created < ROOM_TTL_MS) continue;
    const put = await fetch(`${base}/duels/${code}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host: me, created: Date.now() })
    });
    if (!put.ok) throw new Error(put.status === 401 || put.status === 403 ? 'Firebase rules block /duels.' : `Server error ${put.status}`);
    return openFirebase('host', code, me, h, Date.now());
  }
  throw new Error('Could not find a free room code, try again.');
}

/** Guest: join an open room by its 4-letter code. */
export async function joinDuelRoom(rawCode: string, me: PvpHeroProfile, h: DuelHandlers): Promise<DuelLink> {
  const code = cleanRoomCode(rawCode);
  if (code.length !== 4) throw new Error('Room codes have 4 letters.');
  if (useLocalTransport()) return openLocal('guest', code, me, h);
  const base = dbBase();
  if (!base) throw new Error('Online server is not configured.');
  const res = await fetch(`${base}/duels/${code}.json`);
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'Firebase rules block /duels.' : `Server error ${res.status}`);
  const room = (await res.json()) as { host?: PvpHeroProfile; guest?: PvpHeroProfile; created?: number } | null;
  if (!room || !room.host || (room.created && Date.now() - room.created > ROOM_TTL_MS)) throw new Error('No open room with that code.');
  if (room.host.id === me.id) throw new Error('That is your own room.');
  if (room.guest && room.guest.id !== me.id) throw new Error('That room is already full.');
  const patch = await fetch(`${base}/duels/${code}.json`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ guest: me })
  });
  if (!patch.ok) throw new Error(`Server error ${patch.status}`);
  return openFirebase('guest', code, me, h, Date.now());
}
