import { readFileSync } from 'node:fs';
import { cleanGift, day, parseNews, period, plain, running } from '../src/data/news';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };

const live = JSON.parse(readFileSync('public/news.json', 'utf8')), n = parseNews(live);
ok(n.banners.length === live.banners.length && n.mail.length === live.mail.length, 'every entry of news.json is valid');
const ids = [...n.banners, ...n.mail].map(x => x.id);
ok(new Set(ids).size === ids.length, 'ids are unique');
for (const [i, b] of n.banners.entries()) { ok(b.title && b.text && b.from < b.to, b.id); ok(b.art === live.banners[i].art && b.go === live.banners[i].go && b.tag === live.banners[i].tag, `${b.id}: unknown art, go or tag`); }
for (const [i, m] of n.mail.entries()) {
  ok(m.from < m.to, m.id);
  const g = live.mail[i].gift;
  if (g) ok(Object.keys(m.gift?.loot || {}).length === Object.keys(g.loot || {}).length && Object.keys(m.gift?.bag || {}).length === Object.keys(g.bag || {}).length && m.gift?.skin === g.skin, `${m.id}: unknown item`);
}
ok(plain('<img src=x onerror="a()">', 99).indexOf('<') < 0, 'text is escaped');
ok(cleanGift({ coins: -5, loot: { nope: 3, toString: 2, __proto__: 1 } }) === undefined, 'bad gifts are dropped');
ok(cleanGift({ coins: 1e9 })!.coins === 20000, 'gifts are capped');
ok(day('2026-12-25', true) - day('2026-12-25', false) === 86400000 - 1, 'a day lasts a day');
ok(running([{ from: 0, to: 5 }, { from: 9, to: 20 }], 10).length === 1, 'only what is running');
ok(period({ from: day('2026-12-24', false), to: day('2026-12-26', true) }) === '24 Dec - 26 Dec', 'period');
for (const junk of [null, 5, [], { banners: 'x', mail: [null, 3, {}] }]) ok(parseNews(junk).mail.length === 0, 'junk');
console.log('news ok');
