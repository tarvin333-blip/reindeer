import { claimDaily, DAILY_BONUS, DAILY_POOL, dailyCoins, dailyList, dailyReady, tasksOf } from '../src/data/daily';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const day = (n: number) => new Date(Date.UTC(2026, 11, 25) + n * 864e5).toISOString().slice(0, 10);
const seen = new Set<string>();
for (let n = 0; n < 60; n++) {
  const t = tasksOf(day(n)); ok(t.length === 3, 'three a day'); t.forEach(x => seen.add(x.key));
  ok(t.every((x, i) => x.key !== tasksOf(day(n + 1))[i].key), 'no task two days running: ' + day(n));
}
ok(seen.size === DAILY_POOL.flat().length, 'every task comes round: ' + seen.size);
const s = { level: 10, coins: 0, gems: 0, qc: {} as Record<string, number>, facilities: { shop: 1, tavern: 1 }, loot: {} as Record<string, number> } as Parameters<typeof dailyList>[0];
tasksOf(day(0)).forEach(t => { s.qc![t.key] = 100; });
ok(dailyReady(s, day(0)) === 0, 'old deeds do not count');
ok(!claimDaily(s, 0, day(0)), 'nothing to claim yet');
tasksOf(day(0)).forEach(t => { s.qc![t.key] += t.n; });
ok(dailyReady(s, day(0)) === 3, 'all three done');
const a = [0, 1, 2].map(i => claimDaily(s, i, day(0)));
ok(a.map(x => x?.bonus).join() === 'false,false,true' && s.coins === 3 * dailyCoins(10) && s.gems === DAILY_BONUS.gems && s.loot!.enh_stone === DAILY_BONUS.stones, 'pay and bonus');
ok(!claimDaily(s, 1, day(0)), 'only once');
ok(dailyReady(s, day(-1)) === 0, 'a clock turned back gives nothing');
ok(dailyList(s, day(1)).every(t => !t.got && t.have === 0), 'a new day starts fresh');
ok(dailyReady({ ...s, level: 1 } as typeof s, day(1)) === 0, 'not before level 3');
for (let n = 0; n < 20; n++) ok(dailyList({ ...s, daily: undefined, facilities: { shop: 0, tavern: 0 } } as unknown as typeof s, day(n))[2].key === 'bag', 'locked buildings are never asked for');
console.log('daily ok');
