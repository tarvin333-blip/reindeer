import { APART, AVATARS, BRAWL, brawlHurt, brawlTime, brawlWon, pickAvatars, placeAvatars, thanks } from '../src/data/avatarPicks';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const hero = (id: string, level: number) => ({ id, level }) as never as Parameters<typeof pickAvatars>[0][number];
const all = [...Array(20)].map((_, i) => hero('h' + i, i * 5 + 1)), mid = () => 0.5;
const got = pickAvatars(all, ['h2'], ['h19'], 11, ['h1'], mid).map(p => p.id);
ok(got.length === AVATARS && got[0] === 'h19', 'friends come first');
ok(!got.includes('h2') && !got.includes('h1'), 'never my own heroes, never a beaten one');
ok(got.slice(1, 4).join() === 'h3,h0,h4' || got.slice(1, 4).join() === 'h3,h4,h0', 'then the closest levels: ' + got);
ok(pickAvatars([], [], [], 1, [], mid).length === 0, 'nobody else: nobody walks');
const tiles = [...Array(5000)].map((_, i) => ({ x: (i % 64) * 16, y: ((i / 64) | 0) * 16, far: ((i / 64) | 0) + (i % 64) }));
for (let s = 0; s < 50; s++) {
  let n = s * 7 + 1; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, at = placeAvatars(tiles, AVATARS, rnd);
  ok(at.length === AVATARS && (at[0] as typeof tiles[0]).far < 24, 'the first one is near the village');
  at.forEach((a, i) => at.slice(i + 1).forEach(b => ok(Math.hypot(a.x - b.x, a.y - b.y)   >= APART, 'well apart')));
}
for (let i = 0; i < 200; i++) { const t = brawlTime(Math.random); ok(t >= BRAWL.min && t <= BRAWL.min + BRAWL.more, 'time to come and help'); ok(!brawlWon(true, Math.random), 'an elite needs the player'); }
ok(brawlHurt(false, 99) === 0.35 && brawlHurt(true, 99) === 0.2 && brawlHurt(false, 0) >= 0.1, 'help pays at once, and the fight is never won for the player');
ok(thanks(10, true) < 200, 'a thank-you, not a wage');
console.log('avatars ok');
