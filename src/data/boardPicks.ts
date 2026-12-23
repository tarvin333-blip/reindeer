/**
 * Which blocks the Striker cuts and the Cleric lights (PATCH 246). Pure rules, tests/boardPicks.test.ts.
 * The promise to the player: a skill never harms a group they are building. Only blocks WITHOUT a neighbour of their own
 * colour are touched, and a cut is only made when the blocks that slide down lose no neighbour of their own colour.
 */
export interface PickCell {
  /** Colour group of a unit block; '' for everything that never matches (junk, orbs, stars). */
  color: string;
  /** Junk a blade can get through, or a cursed block. */
  junk?: boolean;
  /** Deck slot of a unit block. */
  slot?: number;
}
export type PickGrid = readonly (readonly (PickCell | null)[])[];
export type Pos = [r: number, c: number];
const SIDES: readonly Pos[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Neighbouring pairs of one colour once everything has fallen, with the `gone` cells taken out. */
export function pairs(grid: PickGrid, gone: ReadonlySet<string>): number {
  const rows = grid.length, cols = grid[0]?.length ?? 0;
  const fall = Array.from({ length: cols }, (_, c) => {
    const col: string[] = [];
    for (let r = rows - 1; r >= 0; r--) { const k = grid[r][c]; if (k && !gone.has(`${r},${c}`)) col.push(k.color); }
    return col;
  });
  let n = 0;
  fall.forEach((col, c) => col.forEach((k, h) => { if (k) { if (col[h + 1] === k) n++; if (fall[c + 1]?.[h] === k) n++; } }));
  return n;
}
const alone = (grid: PickGrid, r: number, c: number): boolean => !SIDES.some(([a, b]) => grid[r + a]?.[c + b]?.color === grid[r][c]!.color);

/** Up to `n` blocks to cut, best first: junk, blocks that keep two of a colour apart, and the tallest columns. */
export function pickCuts(grid: PickGrid, n: number): Pos[] {
  const gone = new Set<string>(), out: Pos[] = [], rows = grid.length;
  const list: { r: number; c: number; junk: boolean }[] = [];
  grid.forEach((row, r) => row.forEach((k, c) => { if (k && (k.junk || (k.color && alone(grid, r, c)))) list.push({ r, c, junk: !!k.junk }); }));
  const tall = (c: number): number => grid.reduce((m, row) => m + (row[c] ? 1 : 0), 0) / rows;
  while (out.length < n) {
    const now = pairs(grid, gone);
    let best: { r: number; c: number; w: number } | null = null;
    for (const { r, c, junk } of list) {
      const key = `${r},${c}`;
      if (gone.has(key)) continue;
      const gain = pairs(grid, new Set([...gone, key])) - now;
      if (gain < (junk ? -1 : 0)) continue;
      const w = gain + (junk ? 1.5 : 0) + tall(c) * 0.5;
      if (!best || w > best.w) best = { r, c, w };
    }
    if (!best) break;
    gone.add(`${best.r},${best.c}`);
    out.push([best.r, best.c]);
  }
  return out;
}

/** The connected group of one colour at r / c. */
function group(grid: PickGrid, r: number, c: number): Pos[] {
  const color = grid[r]?.[c]?.color, seen = new Set([`${r},${c}`]), out: Pos[] = [[r, c]];
  if (!color) return [];
  for (let i = 0; i < out.length; i++) for (const [a, b] of SIDES) {
    const y = out[i][0] + a, x = out[i][1] + b, key = `${y},${x}`;
    if (!seen.has(key) && grid[y]?.[x]?.color === color) { seen.add(key); out.push([y, x]); }
  }
  return out;
}
export interface Lit { r: number; c: number; slot: number; size: number }
/** Up to `n` lone blocks and the deck slot each one becomes, so that the biggest groups beside them grow. */
export function pickLight(grid: PickGrid, n: number): Lit[] {
  const g = grid.map(row => [...row]), out: Lit[] = [];
  while (out.length < n) {
    let best: Lit | null = null, color = '';
    g.forEach((row, r) => row.forEach((k, c) => {
      if (!k?.color || !alone(g, r, c) || out.some(o => o.r === r && o.c === c)) return;
      for (const near of new Set(SIDES.map(([a, b]) => g[r + a]?.[c + b]?.color).filter((v): v is string => !!v))) {
        const cells = new Map<string, Pos>(); // every group of that colour which this block would join
        for (const [a, b] of SIDES) if (g[r + a]?.[c + b]?.color === near) for (const p of group(g, r + a, c + b)) cells.set(p.join(), p);
        if (best && cells.size <= best.size) continue;
        const slots = new Map<number, number>();
        for (const [y, x] of cells.values()) { const s = g[y][x]!.slot; if (s !== undefined) slots.set(s, (slots.get(s) ?? 0) + 1); }
        const slot = [...slots].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (slot !== undefined) { best = { r, c, slot, size: cells.size }; color = near; }
      }
    }));
    if (!best) break;
    const b: Lit = best;
    g[b.r][b.c] = { color, slot: b.slot };
    out.push(b);
  }
  return out;
}
