import { farmPath, sideOf } from '../src/data/farmPath';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
// 5 x 4, a wall in the middle column with a gap at the bottom
const g = Array(20).fill(1); g[2] = g[7] = g[12] = 0;
const way = farmPath(g, 5, 0, 4);
ok(way[0] === 0 && way[way.length - 1] === 4, 'ends'); ok(way.every(i => g[i] > 0), 'never through a building'); ok(way.length === 11, 'shortest way round');
ok(way.every((k, n) => !n || [1, 5].includes(Math.abs(k - way[n - 1]))), 'step by step');
ok(farmPath(g, 5, 3, 3).join() === '3', 'already there');
g[17] = 0; ok(farmPath(g, 5, 0, 4).join() === '0,4', 'shut in: straight there');
// round trees rather than through them, but through them when they are all there is
const w = Array(15).fill(1); w[7] = 7; ok(!farmPath(w, 5, 5, 9).includes(7), 'round the tree'); w[2] = w[12] = 7; ok(farmPath(w, 5, 5, 9).length === 5, 'through the forest');
ok(sideOf(w, 5, 5, -1) === 1, 'not off the land'); ok(sideOf(w, 5, 6, 1) === -1, 'not into the tree'); ok(sideOf([0, 1, 1], 3, 1, -1) === 1, 'not into a building');
console.log('farmPath ok');
