/**
 * PLAYER STALLS online (PATCH 281): /market/{key}, one node per listing. Selling and buying need the Google sign-in; the database
 * rules (docs/firebase-rules.md) let only ONE signed-in player write `b` (buyer) and only the seller remove a listing.
 *  - buy      = write my uid into `b`. Refused when somebody was faster, so nothing is ever sold twice.
 *  - withdraw = the seller writes his own uid into `b` first, then removes the node, so it cannot be bought in between.
 *  - every step is written into the save before the request, so a lost connection never eats goods or coins.
 * Until the rules are published the server answers 401 and the STALLS tab stays hidden.
 */
import { FIREBASE_WEB_CONFIG } from './firebaseConfig';
import { authToken, currentAccount } from './account';
import { ensurePlayerPvpId } from './pvpTypes';
import { plain } from '../data/news';
import { buyBlock, cashIn, putOut, readListing, receive, slotsOf, takeBack, type Listing, type Slot } from '../data/market';
import { bumpQuest } from '../state/questState';
import { dev, persistSave, save } from '../state/saveStore';

const OPEN_KEY = 'reindeer_market_open_v1', DB = `${FIREBASE_WEB_CONFIG.databaseURL}/market`;
export const marketState = { list: [] as Listing[], at: 0, busy: false, open: false };
try { marketState.open = localStorage.getItem(OPEN_KEY) === '1'; } catch { /* private mode */ }
let onChange: (msg?: string, coins?: number) => void = () => undefined;
export const onMarket = (fn: typeof onChange): void => { onChange = fn; };
const off = (): boolean => dev.sandbox || dev.training || !save.hasSave;
const uid = (): string => currentAccount()?.uid || '';

/** Answer of one request: ok, refused by the rules, or no connection. */
async function call(path: string, method = 'GET', body?: unknown): Promise<{ s: 'ok' | 'no' | 'net'; v?: unknown }> {
  const t = method === 'GET' ? '' : await authToken();
  if (method !== 'GET' && !t) return { s: 'net' };
  try {
    const r = await fetch(`${DB}${path}${t ? `${path.includes('?') ? '&' : '?'}auth=${encodeURIComponent(t)}` : ''}`, { method, cache: 'no-store', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (r.ok) return { s: 'ok', v: await r.json() };
    return { s: r.status === 400 || r.status === 401 || r.status === 403 ? 'no' : 'net' };
  } catch { return { s: 'net' }; }
}

export async function loadMarket(force = false): Promise<void> {
  if (off() || marketState.busy || (!force && Date.now() - marketState.at < 60_000)) return;
  marketState.busy = true;
  marketState.at = Date.now();
  const r = await call('.json?orderBy="at"&limitToLast=150');
  marketState.busy = false;
  if (r.s === 'net') return;
  marketState.open = r.s === 'ok';
  try { localStorage.setItem(OPEN_KEY, marketState.open ? '1' : '0'); } catch { /* private mode */ }
  if (marketState.open) marketState.list = Object.entries((r.v || {}) as object).map(([k, v]) => readListing(k, v, plain)).filter((l): l is Listing => !!l).sort((a, b) => b.at - a.at);
  onChange();
}
export const isMine = (l: Listing): boolean => l.u === uid() || l.h === ensurePlayerPvpId();

let settling = false, settledAt = 0;
/** My places and a purchase that lost its answer: ask the server what really happened. */
export async function settle(force = false): Promise<void> {
  if (off() || settling || !uid() || (!slotsOf(save).length && !save.buying) || (!force && Date.now() - settledAt < 60_000)) return;
  settling = true;
  settledAt = Date.now();
  const hero = save, me = uid();
  let coins = 0, sold = 0, back = 0, got = '';
  try {
    const b = hero.buying;
    if (b) {
      const r = await call(`/${b.k}.json`);
      if (r.s === 'ok' && save === hero && hero.buying === b) {
        if ((r.v as { b?: string } | null)?.b === me) { finishBuy(b); got = 'Your purchase has arrived!'; }
        else { delete hero.buying; persistSave(); }
      }
    }
    for (const slot of [...slotsOf(hero)]) {
      const r = await call(`/${slot.k}.json`);
      if (save !== hero) return;
      if (r.s !== 'ok') continue;
      const v = r.v as { u?: string; b?: string } | null;
      if (!v) {
        // gone: paid out already, taken back, or it never arrived
        if (slot.sold) { coins += cashIn(hero, slot.k); sold++; }
        else if (slot.up || Date.now() - slot.at > 60_000) { takeBack(hero, slot.k); back++; }
      } else if (v.u !== me) continue;
      else if (v.b === me) { if ((await call(`/${slot.k}.json`, 'DELETE')).s === 'ok') { takeBack(hero, slot.k); back++; } }
      else if (v.b) {
        slot.sold = 1;
        persistSave();
        if ((await call(`/${slot.k}.json`, 'DELETE')).s === 'ok') { coins += cashIn(hero, slot.k); sold++; }
      } else slot.up = 1;
      persistSave();
    }
  } finally { settling = false; }
  if (coins) { bumpQuest('stall_sold', sold); persistSave(); onChange(`🪙 Your stall sold something: +${coins}\u00a0G`, coins); }
  else if (got) onChange(got);
  else if (back) onChange('Unsold goods are back in your bag.');
  else onChange();
}

/** null = it stands on the stall, otherwise the reason. */
export async function sellOnStall(i: string, q: number, p: number): Promise<string | null> {
  if (off()) return 'Stalls are off in DEV mode.';
  if (!uid()) return 'Sign in with Google first.';
  const k = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, hero = save, slot = putOut(hero, k, i, q, p);
  if (!slot) return 'This does not fit on your stall.';
  persistSave();
  const r = await call(`/${k}.json`, 'PUT', { u: uid(), h: ensurePlayerPvpId(), s: stallName(), n: save.name, i, q, l: slot.l, p, at: { '.sv': 'timestamp' } });
  if (save !== hero) return null;
  if (r.s === 'no') { takeBack(hero, k); persistSave(); return 'The market did not accept it.'; }
  if (r.s === 'net') return 'No connection. It goes back to your bag if it did not arrive.';
  slot.up = 1;
  bumpQuest('stall_put');
  persistSave();
  marketState.at = 0;
  return null;
}
export async function withdraw(k: string): Promise<string | null> {
  const hero = save, r = await call(`/${k}/b.json`, 'PUT', uid());
  if (r.s === 'net') return 'No connection. Try again later.';
  if (r.s === 'no') { await settle(true); return slotsOf(save).some((s: Slot) => s.k === k) ? 'It cannot be taken back right now.' : null; }
  if (save !== hero) return null;
  if ((await call(`/${k}.json`, 'DELETE')).s !== 'ok') return 'Almost done: it comes back when the connection is better.';
  takeBack(hero, k);
  persistSave();
  marketState.list = marketState.list.filter(l => l.k !== k);
  return null;
}
function finishBuy(l: Listing): void {
  save.coins = Math.max(0, save.coins - l.p);
  receive(save, l.i, l.q, l.l);
  delete save.buying;
  bumpQuest('stall_buy');
  persistSave();
}
export async function buyFromStall(l: Listing, zoneOpen: (z: number) => boolean): Promise<string | null> {
  if (off()) return 'Stalls are off in DEV mode.';
  if (!uid()) return 'Sign in with Google first.';
  if (isMine(l)) return 'This is your own stall.';
  if (save.buying) { await settle(true); if (save.buying) return 'Your last purchase is still on its way.'; }
  const no = buyBlock(save, l, zoneOpen);
  if (no) return no;
  const hero = save;
  hero.buying = l;
  persistSave();
  const r = await call(`/${l.k}/b.json`, 'PUT', uid());
  if (save !== hero) return null;
  if (r.s === 'net') return 'No connection. If it worked, your goods arrive later.';
  marketState.list = marketState.list.filter(x => x.k !== l.k);
  if (r.s === 'no') { delete hero.buying; persistSave(); return 'Too late, somebody was faster!'; }
  finishBuy(l);
  return null;
}
/** Raw text: whoever shows it must make it plain first. */
export const stallName = (): string => save.stall?.name?.trim() || `Stall of ${save.name}`.slice(0, 18);
