/** Where the DEV auto player drops the piece (PATCH 300). Pure: the board is read as colour names. */
export type AutoCell = { kind: 'unit' | 'crash' | 'junk'; color?: string } | null;
export type AutoPart = { kind: 'unit' | 'crash' | 'star_bomb'; color?: string };

/** Unit blocks of one colour that hang together from (r, c). */
function cluster(g: AutoCell[][], r: number, c: number, color: string, seen: Set<number>): number {
  const x = g[r]?.[c];
  const key = r * 100 + c;
  if (!x || seen.has(key) || x.kind !== 'unit' || x.color !== color) return 0;
  seen.add(key);
  return 1 + cluster(g, r + 1, c, color, seen) + cluster(g, r - 1, c, color, seen) + cluster(g, r, c + 1, color, seen) + cluster(g, r, c - 1, color, seen);
}

/** Best column and order for the piece; null when nothing can be dropped. Row 0 is the line that loses the fight. */
export function autoPick(grid: AutoCell[][], parts: AutoPart[], locked: number[], mayswap = true): { col: number; swap: boolean } | null {
  const rows = grid.length, cols = grid[0].length;
  const top = (c: number): number => { for (let r = 0; r < rows; r++) if (grid[r][c]) return r; return rows; };
  let best: { col: number; swap: boolean } | null = null, bestScore = -Infinity;
  for (const swap of parts.length > 1 && mayswap ? [false, true] : [false]) {
    const order = swap ? [parts[1], parts[0]] : parts;
    for (let col = 0; col <= cols - order.length; col++) {
      let score = 0, ok = true;
      order.forEach((p, i) => {
        const c = col + i, r = top(c) - 1;
        if (r < 0 || locked[c] > 0) { ok = false; return; }
        score += r * 0.9 - (r === 0 ? 1000 : r === 1 ? 20 : 0);
        for (const [dr, dc] of [[1, 0], [0, 1], [0, -1]]) {
          const x = grid[r + dr]?.[c + dc];
          if (!x) continue;
          if (p.kind === 'star_bomb') { score += 2; continue; }
          if (x.color !== p.color) { if (p.kind === 'crash') score -= 2; continue; }
          if (x.kind === 'crash') score += 6;
          else if (x.kind === 'unit') {
            const n = cluster(grid, r + dr, c + dc, p.color!, new Set());
            score += p.kind === 'crash' ? n * 3 : 2 + n;
          }
        }
      });
      if (ok && score > bestScore) { bestScore = score; best = { col, swap }; }
    }
  }
  return best;
}

/** How often the helper doll's auto just throws the piece somewhere (PATCH 320). */
export const DUMB_SLIP = 0.25;
/**
 * The player's AUTO (PATCH 320, owner: "not very clever"): never swaps the pair, throws one drop in four anywhere,
 * but it never throws a random piece high up, and it gives the board back ('danger') before the pile can lose the fight.
 */
export function dumbPick(grid: AutoCell[][], parts: AutoPart[], locked: number[], rnd: () => number = Math.random): number | 'danger' | null {
  const rows = grid.length, cols = grid[0].length;
  const top = (c: number): number => { for (let r = 0; r < rows; r++) if (grid[r][c]) return r; return rows; };
  if (Array.from({ length: cols }, (_, c) => top(c)).some(r => r <= 2)) return 'danger';
  if (rnd() < DUMB_SLIP) {
    const low: number[] = [];
    for (let col = 0; col <= cols - parts.length; col++) if (parts.every((_, i) => !(locked[col + i] > 0) && top(col + i) > 3)) low.push(col);
    if (low.length) return low[Math.min(low.length - 1, Math.floor(rnd() * low.length))];
  }
  // the same eye as the DEV player, but it only ever sees the pair as it was dealt
  return autoPick(grid, parts, locked, false)?.col ?? null;
}
