/** Ways over the farm (PATCH 289). `ground` holds the cost of every cell, 0 = no way through. Pure: tests/farmPath.test.ts. */

/** The cheapest way from cell to cell, both ends included; straight there when everything is shut. */
export function farmPath(ground: number[], cols: number, from: number, to: number): number[] {
  const cost = ground.map(() => Infinity), prev = ground.map(() => -1), open = new Set([from]);
  cost[from] = 0;
  while (open.size) {
    let i = -1;
    for (const k of open) if (i < 0 || cost[k] < cost[i]) i = k;
    if (i === to) break;
    open.delete(i);
    const x = i % cols;
    for (const [k, ok] of [[i - 1, x > 0], [i + 1, x < cols - 1], [i - cols, i >= cols], [i + cols, i + cols < ground.length]] as [number, boolean][]) {
      if (!ok || !ground[k] && k !== to) continue;
      const n = cost[i] + (ground[k] || 9);
      if (n < cost[k]) { cost[k] = n; prev[k] = i; open.add(k); }
    }
  }
  if (from !== to && prev[to] < 0) return [from, to];
  const way = [to];
  while (way[0] !== from) way.unshift(prev[way[0]]);
  return way;
}
/** On which side of a cell to stand: the one the hero comes from, unless something stands there or the land ends. */
export function sideOf(ground: number[], cols: number, i: number, want: 1 | -1): 1 | -1 {
  const ok = (s: number): boolean => (i % cols) + s >= 0 && (i % cols) + s < cols && ground[i + s] > 0;
  const free = (s: number): boolean => ok(s) && ground[i + s] < 5, other = -want as 1 | -1;
  return free(want) ? want : free(other) ? other : ok(want) ? want : ok(other) ? other : want;
}
