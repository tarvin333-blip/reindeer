/**
 * PLAYER STALLS (PATCH 281), pure rules (tests/market.test.ts). Every hero has one stall with a name and three places.
 * The game checks everything again on the buyer's phone, because a listing is written by somebody else's device:
 * unknown items, wrong amounts and prices outside the frame simply do not show up.
 */
import { LOOT_BY_ID } from './exploreData';
import { ITEMS, itemRarity, type Rarity } from './itemsAndStages';

export const STALL_SLOTS = 3, STACK_MAX = 20, PLUS_SELL = 10, TAX = 0.05, NAME_MAX = 18, DAYS = 7;
/** What a normal price is made of; the frame is half to three times as much. */
const GEAR_BASE: Record<Rarity, number> = { common: 120, rare: 400, epic: 1000, legendary: 2200 };
export const isGear = (id: string): boolean => Object.prototype.hasOwnProperty.call(ITEMS, id);
export function canTrade(id: string): boolean {
  if (isGear(id)) return !!ITEMS[id].dropZone && !ITEMS[id].quest && !ITEMS[id].summit;
  return Object.prototype.hasOwnProperty.call(LOOT_BY_ID, id) && LOOT_BY_ID[id].price > 0;
}
export function fairPrice(id: string, q = 1, plus = 0): number {
  if (!isGear(id)) return Math.max(1, LOOT_BY_ID[id].price * q);
  return Math.round(GEAR_BASE[itemRarity(id)] * (1 + 0.1 * Math.max(0, (ITEMS[id].dropZone || 1) - 5)) * (1 + 0.12 * plus));
}
export function priceFrame(id: string, q = 1, plus = 0): [number, number] {
  const f = fairPrice(id, q, plus);
  return [Math.max(1, Math.ceil(f / 2)), f * 3];
}
/** What the seller gets after the 5% market fee (at least 1 coin). */
export const payout = (p: number): number => p - Math.max(1, Math.round(p * TAX));

export interface Listing { k: string; u: string; h: string; s: string; n: string; i: string; q: number; l: number; p: number; at: number }
/** A place on my own stall. `up` = the server has it; `sold` = bought, the money is on its way. */
export interface Slot { k: string; i: string; q: number; l: number; p: number; at: number; up?: 1; sold?: 1 }
export interface StallSave { name?: string; slots: Slot[] }

const int = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) ? v : NaN);
/** null = not a listing a buyer may see. `clean` makes other players' names safe. */
export function readListing(k: string, raw: unknown, clean: (v: unknown, max: number) => string, now = Date.now()): Listing | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.b || !/^[\w-]{4,40}$/.test(k)) return null;
  if (typeof r.u !== 'string' || typeof r.h !== 'string' || typeof r.i !== 'string' || !canTrade(r.i)) return null;
  const q = int(r.q), l = int(r.l ?? 0), p = int(r.p), at = Number(r.at), gear = isGear(r.i);
  if (!(q >= 1 && q <= (gear ? 1 : STACK_MAX)) || !(l >= 0 && l <= (gear ? PLUS_SELL : 0)) || !(at > now - DAYS * 864e5)) return null;
  const [lo, hi] = priceFrame(r.i, q, l);
  if (!(p >= lo && p <= hi)) return null;
  const n = clean(r.n, 14) || 'Hero';
  return { k, u: r.u, h: r.h, s: clean(r.s, NAME_MAX) || `Stall of ${n}`, n, i: r.i, q, l, p, at };
}

export interface Goods { coins: number; inventory: string[]; equipped: Record<string, string | null | undefined>; loot?: Record<string, number>; gearPlus?: Record<string, number>; gearPity?: Record<string, number>; stall?: StallSave }
export const slotsOf = (s: Goods): Slot[] => (s.stall ||= { slots: [] }).slots;
/** Everything the hero could put on the stall now: gear that is not worn, then materials. */
export const sellable = (s: Goods): string[] => {
  const worn = Object.values(s.equipped);
  return [...s.inventory.filter(i => canTrade(i) && !worn.includes(i) && (s.gearPlus?.[i] || 0) <= PLUS_SELL), ...Object.keys(s.loot || {}).filter(i => canTrade(i) && (s.loot![i] || 0) > 0)];
};
/** Take the goods out of the bag and put them on the stall. */
export function putOut(s: Goods, k: string, i: string, q: number, p: number, now = Date.now()): Slot | undefined {
  const gear = isGear(i), l = gear ? s.gearPlus?.[i] || 0 : 0, [lo, hi] = canTrade(i) ? priceFrame(i, q, l) : [1, 0];
  if (slotsOf(s).length >= STALL_SLOTS || !sellable(s).includes(i) || !Number.isInteger(q) || q < 1 || q > (gear ? 1 : Math.min(STACK_MAX, s.loot![i])) || !(p >= lo && p <= hi)) return undefined;
  if (gear) {
    s.inventory = s.inventory.filter(x => x !== i);
    if (s.gearPlus) delete s.gearPlus[i];
    if (s.gearPity) delete s.gearPity[i];
  } else if (!(s.loot![i] -= q)) delete s.loot![i];
  const slot: Slot = { k, i, q, l, p, at: now };
  slotsOf(s).push(slot);
  return slot;
}
/** Goods arrive in the bag. A second copy of a piece keeps the better +. */
export function receive(s: Goods, i: string, q: number, l: number): void {
  if (!isGear(i)) { (s.loot ||= {})[i] = (s.loot[i] || 0) + q; return; }
  if (!s.inventory.includes(i)) s.inventory.push(i);
  if (l > (s.gearPlus?.[i] || 0)) (s.gearPlus ||= {})[i] = l;
}
const drop = (s: Goods, k: string): Slot | undefined => { const a = slotsOf(s), n = a.findIndex(x => x.k === k); return n < 0 ? undefined : a.splice(n, 1)[0]; };
export function takeBack(s: Goods, k: string): void { const t = drop(s, k); if (t) receive(s, t.i, t.q, t.l); }
export function cashIn(s: Goods, k: string): number { const t = drop(s, k), c = t ? payout(t.p) : 0; s.coins += c; return c; }
export function buyBlock(s: Goods, l: Listing, zoneOpen: (z: number) => boolean): string {
  if (isGear(l.i) && s.inventory.includes(l.i)) return 'You already have this piece.';
  if (isGear(l.i) && !zoneOpen(ITEMS[l.i].dropZone!)) return `Reach Zone ${ITEMS[l.i].dropZone} first to buy this.`;
  return s.coins < l.p ? 'Not enough coins.' : '';
}
/** Old or damaged saves: keep only places that hold something real. */
export function fixStall(v: unknown): StallSave | undefined {
  const o = v as StallSave | undefined;
  if (!o || typeof o !== 'object') return undefined;
  const slots = (Array.isArray(o.slots) ? o.slots : []).filter(x => x && typeof x.k === 'string' && canTrade(String(x.i)) && int(x.q) > 0 && int(x.p) > 0).slice(0, STALL_SLOTS);
  return { ...(typeof o.name === 'string' ? { name: o.name.slice(0, NAME_MAX) } : {}), slots };
}
