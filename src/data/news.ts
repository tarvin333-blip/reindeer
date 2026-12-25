/**
 * Official news and gift mail (PATCH 233). Everything comes from `public/news.json`: edit that file on `main` and the
 * live game shows it, no code change. Only people who can push to the repo can write it, so official gifts are safe.
 *  banners: { id, tag: NEW | EVENT | UPDATE | NOTICE, title, text, lines[], art: raid | news | xmas | cats, from, to, go? }
 *  mail:    { id, title, text, from, to, gift?: { coins, gems, loot: { enh_stone: 5 }, bag: { heal_soup: 1 }, skin: 'cats' } }
 * Dates: "2026-12-25" (from = start of that day, to = end of that day, player's own clock) or a full ISO time.
 * An id is claimed / seen once per hero, so a new gift needs a NEW id.
 */
import { LOOT_BY_ID } from './exploreData';
import { SHOP_CONSUMABLES } from './campFacilities';

export const TAGS = ['NEW', 'EVENT', 'UPDATE', 'NOTICE'] as const;
export const NEWS_ART = ['raid', 'news', 'xmas', 'cats'] as const;
export const NEWS_GO = ['raid', 'pvp', 'mail', 'wilds', 'quests', 'shop', 'farm'] as const;
/** Board skins that can arrive by mail (ids of graphics/boardSkins.ts). */
export const GIFT_SKINS: Record<string, string> = { cats: 'Kitten Christmas' };
export interface Gift { coins?: number; gems?: number; loot?: Record<string, number>; bag?: Record<string, number>; skin?: string }
export interface Banner { id: string; tag: string; title: string; text: string; lines: string[]; art: string; from: number; to: number; go?: string }
export interface OfficialMail { id: string; title: string; text: string; from: number; to: number; gift?: Gift }
export interface News { banners: Banner[]; mail: OfficialMail[] }

/** Plain text only: it ends up in HTML. */
export const plain = (v: unknown, max: number): string =>
  String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max)
    .replace(/[&<>"'`]/g, c => `&#${c.charCodeAt(0)};`);

export function day(v: unknown, end: boolean): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v ?? ''));
  if (m) return +new Date(+m[1], +m[2] - 1, +m[3] + (end ? 1 : 0)) - (end ? 1 : 0);
  const t = Date.parse(String(v ?? ''));
  return isFinite(t) ? t : end ? Infinity : 0;
}
const whole = (v: unknown, max: number): number => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
function counts(v: unknown, ok: (id: string) => boolean, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries((v as object) || {})) if (ok(id) && whole(n, max)) out[id] = whole(n, max);
  return out;
}
/** Unknown items and typos are dropped instead of breaking the game. */
export function cleanGift(raw: unknown): Gift | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const g = raw as Record<string, unknown>;
  const gift: Gift = {
    coins: whole(g.coins, 20000), gems: whole(g.gems, 200),
    loot: counts(g.loot, id => Object.prototype.hasOwnProperty.call(LOOT_BY_ID, id), 200),
    bag: counts(g.bag, id => SHOP_CONSUMABLES.some(s => s.id === id && (s.type === 'heal' || s.type === 'buff')), 9),
    ...(Object.prototype.hasOwnProperty.call(GIFT_SKINS, String(g.skin)) ? { skin: String(g.skin) } : {})
  };
  return gift.coins || gift.gems || Object.keys(gift.loot!).length || Object.keys(gift.bag!).length || gift.skin ? gift : undefined;
}
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && /^[\w.-]{1,40}$/.test(x.id)) : []);

export function parseNews(raw: unknown): News {
  const r = (raw || {}) as Record<string, unknown>;
  return {
    banners: list(r.banners).slice(0, 8).map(b => ({
      id: String(b.id), tag: (TAGS as readonly string[]).includes(String(b.tag)) ? String(b.tag) : 'NOTICE',
      title: plain(b.title, 40), text: plain(b.text, 200), lines: (Array.isArray(b.lines) ? b.lines : []).slice(0, 5).map(l => plain(l, 90)),
      art: (NEWS_ART as readonly string[]).includes(String(b.art)) ? String(b.art) : 'news',
      from: day(b.from, false), to: day(b.to, true), go: (NEWS_GO as readonly string[]).includes(String(b.go)) ? String(b.go) : undefined
    })),
    mail: list(r.mail).slice(0, 30).map(m => ({ id: String(m.id), title: plain(m.title, 48), text: plain(m.text, 500), from: day(m.from, false), to: day(m.to, true), gift: cleanGift(m.gift) }))
  };
}
export const running = <T extends { from: number; to: number }>(xs: T[], now = Date.now()): T[] => xs.filter(x => x.from <= now && now <= x.to);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (t: number) => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const period = (x: { from: number; to: number }): string => (isFinite(x.to) ? `${x.from ? short(x.from) + ' - ' : 'until '}${short(x.to)}` : '');
