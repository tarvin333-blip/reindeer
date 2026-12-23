/**
 * MAILBOX (PATCH 233). Two senders:
 *  - Official: public/news.json (see data/news.ts). Gifts are whatever the file says, once per hero.
 *  - Players: short letters, one node per letter at /duels/MAIL/{heroId}/{key} (rooms never use a code with an I, and
 *    the existing /duels rule covers it). The reader moves letters into the save, then deletes them online.
 * There is no server that checks the sender, so a letter is never worth more than the fixed friend gift, and only
 * GIFT_DAY gifts can be opened a day. Letters are not private: the game says so where you write them.
 */
import { cleanName, getFirebaseConfig } from './pvpService';
import { ensurePlayerPvpId } from './pvpTypes';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { GIFT_SKINS, parseNews, plain, running, type Banner, type Gift, type News, type OfficialMail } from '../data/news';
import { LOOT_BY_ID } from '../data/exploreData';
import { SHOP_CONSUMABLES } from '../data/campFacilities';
import { BAG_STACK } from '../data/shop';
import { dev, persistSave, save } from '../state/saveStore';

export const TEXT_MAX = 120, BOX_MAX = 40, GIFT_DAY = 5, SEND_DAY = 20;
export const FRIEND_GIFT: Gift = { coins: 60, loot: { enh_stone: 1 } };
/** A letter as it lies in the save (text is already plain). */
export interface Letter { k: string; f: string; n: string; c: ClassId; t: string; g?: 1; at: number; r?: 1; got?: 1 }

let news: News = { banners: [], mail: [] };
let onChange: ((fresh: number) => void) | null = null;
export const onMail = (fn: (fresh: number) => void): void => { onChange = fn; };

const today = (): string => new Date().toISOString().slice(0, 10);
const okId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{3,40}$/.test(id);
const box = (id: string): string | null => { const b = getFirebaseConfig()?.dbUrl; return b ? `${b.replace(/\/+$/, '')}/duels/MAIL/${id}` : null; };

/* ---------------- News ---------------- */
let newsAt = 0;
export async function loadNews(): Promise<News> {
  if (Date.now() - newsAt < 10 * 60_000) return news;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}news.json?t=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store' });
    if (r.ok) { news = parseNews(await r.json()); newsAt = Date.now(); onChange?.(0); }
  } catch { /* offline: no news */ }
  return news;
}
export const banners = (): Banner[] => running(news.banners);
export const official = (): OfficialMail[] => running(news.mail).filter(m => !save.newsGone?.includes(m.id));

/* ---------------- Letters ---------------- */
export function readLetter(k: string, raw: unknown): Letter | null {
  const m = raw as Record<string, unknown> | null;
  if (!m || typeof m !== 'object' || !okId(m.f) || !/^[\w-]{1,60}$/.test(k)) return null;
  const c = String(m.c), at = Number(m.at);
  const t = plain(m.t, TEXT_MAX);
  if (!t && !m.g) return null;
  return { k, f: m.f, n: cleanName(String(m.n ?? '')), c: (Object.prototype.hasOwnProperty.call(CLASSES, c) ? c : 'striker') as ClassId, t, at: isFinite(at) && at > 0 ? Math.min(at, Date.now()) : Date.now(), ...(m.g ? { g: 1 as const } : {}) };
}
export const letters = (): Letter[] => (Array.isArray(save.mail) ? save.mail : (save.mail = []));

let busy = false, lastFetch = 0;
/** The village calls this often; it asks the server at most every 90 s. */
export async function fetchLetters(force = false): Promise<void> {
  if (busy || dev.sandbox || dev.training || !save.hasSave || (!force && Date.now() - lastFetch < 90_000)) return;
  const hero = save, url = box(ensurePlayerPvpId());
  if (!url) return;
  busy = true; lastFetch = Date.now();
  try {
    const r = await fetch(`${url}.json?orderBy="$key"&limitToLast=${BOX_MAX}`);
    const got = r.ok ? await r.json() as Record<string, unknown> | null : null;
    if (!got || typeof got !== 'object' || save !== hero) return;
    const mine = letters(), have = new Set(mine.map(l => l.k)), blocked = new Set(save.mailBlock || []);
    let fresh = 0;
    for (const [k, v] of Object.entries(got)) {
      const l = readLetter(k, v);
      if (!l || have.has(k) || blocked.has(l.f)) continue;
      mine.unshift(l); fresh++;
    }
    mine.sort((a, b) => b.at - a.at);
    // full box: the oldest letters without an unopened gift go first
    while (mine.length > BOX_MAX) {
      let i = mine.length - 1;
      while (i > 0 && mine[i].g && !mine[i].got) i--;
      mine.splice(i || mine.length - 1, 1);
    }
    if (fresh) persistSave();
    // safe in the save now: clear them online in one request
    const gone = Object.fromEntries(Object.keys(got).filter(k => /^[\w-]{1,60}$/.test(k)).map(k => [k, null]));
    void fetch(`${url}.json?print=silent`, { method: 'PATCH', body: JSON.stringify(gone) }).catch(() => undefined);
    if (fresh) onChange?.(fresh);
  } catch { /* offline: next time */ } finally { busy = false; }
}

function sentLog(): { d: string; n: number; g: string[]; o: number } {
  if (!save.mailDay || save.mailDay.d !== today()) save.mailDay = { d: today(), n: 0, g: [], o: 0 };
  return save.mailDay;
}
export const giftSentTo = (id: string): boolean => sentLog().g.includes(id);
export const giftsLeft = (): number => Math.max(0, GIFT_DAY - sentLog().o);
export const lettersLeft = (): number => Math.max(0, SEND_DAY - sentLog().n);

/** null = sent, otherwise the reason. */
export async function sendLetter(to: string, text: string, gift: boolean): Promise<string | null> {
  const log = sentLog(), t = text.replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX), url = box(to);
  if (dev.sandbox) return 'Letters are off in the DEV sandbox.';
  if (!url || !okId(to) || to === ensurePlayerPvpId()) return 'This hero cannot get mail.';
  if (gift && giftSentTo(to)) return 'You already sent this friend a gift today.';
  if (!t && !gift) return 'Write a few words first.';
  if (log.n >= SEND_DAY) return `The owl is tired: ${SEND_DAY} letters a day.`;
  try {
    const r = await fetch(`${url}.json`, { method: 'POST', body: JSON.stringify({ f: ensurePlayerPvpId(), n: save.name, c: save.classId, t, ...(gift ? { g: 1 } : {}), at: { '.sv': 'timestamp' } }) });
    if (!r.ok) return 'The owl could not deliver it. Try again later.';
  } catch { return 'No connection. Try again later.'; }
  log.n++;
  if (gift) log.g.push(to);
  persistSave();
  return null;
}

/* ---------------- Gifts ---------------- */
export function giftText(g: Gift): string {
  const out: string[] = [];
  if (g.skin) out.push(`🖼️ Board skin: ${GIFT_SKINS[g.skin]}`);
  if (g.coins) out.push(`🪙 ${g.coins}\u00a0G`);
  if (g.gems) out.push(`💎 ${g.gems}`);
  for (const [id, n] of Object.entries(g.loot || {})) out.push(`${LOOT_BY_ID[id].icon} ${LOOT_BY_ID[id].name} x${n}`);
  for (const [id, n] of Object.entries(g.bag || {})) out.push(`${SHOP_CONSUMABLES.find(s => s.id === id)?.name} x${n}`);
  return out.join(', ');
}
/** null = given, otherwise the reason (nothing is lost). */
function give(g: Gift): string | null {
  const bag = (save.bag ??= {}), loot = (save.loot ??= {});
  for (const [id, n] of Object.entries(g.bag || {})) if ((bag[id] || 0) + n > BAG_STACK) return `Your bag cannot hold more ${SHOP_CONSUMABLES.find(s => s.id === id)?.name}. Use some first.`;
  save.coins += g.coins || 0;
  save.gems += g.gems || 0;
  const mine = Array.isArray(save.ownedBoards) ? save.ownedBoards : (save.ownedBoards = []);
  if (g.skin && !mine.includes(g.skin)) mine.push(g.skin);
  for (const [id, n] of Object.entries(g.loot || {})) loot[id] = (loot[id] || 0) + n;
  for (const [id, n] of Object.entries(g.bag || {})) bag[id] = (bag[id] || 0) + n;
  return null;
}
export const claimed = (id: string): boolean => !!save.newsGot?.includes(id);
export function claimOfficial(id: string): string | null {
  const m = official().find(x => x.id === id);
  if (!m?.gift || claimed(id)) return 'Already opened.';
  const no = give(m.gift);
  if (no) return no;
  (save.newsGot ??= []).push(id);
  persistSave();
  return null;
}
export function claimLetter(k: string): string | null {
  const l = letters().find(x => x.k === k);
  if (!l?.g || l.got) return 'Already opened.';
  if (!giftsLeft()) return `You can open ${GIFT_DAY} friend gifts a day. This one waits for you.`;
  give(FRIEND_GIFT);
  l.got = 1;
  sentLog().o++;
  persistSave();
  return null;
}
export function deleteMail(id: string): void {
  const mine = letters(), i = mine.findIndex(l => l.k === id);
  if (i >= 0) mine.splice(i, 1);
  else if (news.mail.some(m => m.id === id)) (save.newsGone ??= []).push(id);
  persistSave();
}
export function blockSender(id: string): void {
  (save.mailBlock ??= []).push(id);
  save.mail = letters().filter(l => l.f !== id);
  persistSave();
}
/** Unread letters and unopened gifts, for the badge. */
export const unread = (): number =>
  letters().filter(l => !l.r || (l.g && !l.got)).length + official().filter(m => !save.newsRead?.includes(m.id) || (m.gift && !claimed(m.id))).length;
